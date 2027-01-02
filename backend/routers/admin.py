from decimal import Decimal
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from models import PaymentSetting  # add to existing models import
from services.email_service import send_print_completed_email
from core.database import get_db
from services.email_service import send_print_completed_email, send_subscription_enabled_email
from core.security import require_admin
from models import (
    AuditLog,
    Document,
    LedgerEntry,
    Notification,
    PricingRule,
    PrintJob,
    PrintJobProgress,
    User,
)
from routers.print_jobs import get_unit_price, serialize_job
from schemas.admin_phase3 import (
    AdminAnalyticsResponse,
    AdminUserDetail,
    AdminUserSummary,
    AuditLogResponse,
    DailyStat,
    MonthlyStat,
    PricingUpdateRequest,
    UserUsageStat,
)
from schemas.document import DocumentResponse
from schemas.print_job import ConfirmPrintRequest, FailJobRequest, PricingRuleResponse, PrintJobResponse
from services.report_service import build_jobs_csv, build_summary_pdf

from models import UserSubscription  # add to existing models import
from schemas.subscription import (
    AdminUserSubscriptionRow,
    SubscriptionGrantRequest,
    SubscriptionStatusResponse,
)
from services.subscription_service import get_user_subscription_status

router = APIRouter(prefix="/api/admin", tags=["Admin"])


def _log_admin_action(
    db: AsyncSession,
    *,
    admin_id: int,
    action: str,
    entity_type: str,
    entity_id: int,
    previous_value: Optional[str],
    new_value: Optional[str],
    remarks: Optional[str] = None,
) -> None:
    db.add(
        AuditLog(
            administrator_id=admin_id,
            action=action,
            entity_type=entity_type,
            entity_id=entity_id,
            previous_value=previous_value,
            new_value=new_value,
            remarks=remarks,
        )
    )


# --- Print Queue & Job Lifecycle ---
@router.get("/queue", response_model=List[PrintJobResponse])
async def get_print_queue(
    status: str = Query(default="all"),
    search: Optional[str] = Query(default=None),
    admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    stmt = (
        select(PrintJob)
        .join(PrintJob.document)
        .join(PrintJob.user)
        .options(selectinload(PrintJob.document), selectinload(PrintJob.user))
    )
    if status != "all":
        stmt = stmt.where(PrintJob.status == status)
    if search and search.strip():
        term = f"%{search.strip()}%"
        stmt = stmt.where(
            Document.original_filename.ilike(term) | User.name.ilike(term) | User.email.ilike(term)
        )
    stmt = stmt.order_by(PrintJob.created_at.desc())
    res = await db.execute(stmt)
    return [serialize_job(j, j.document, j.user) for j in res.scalars().all()]


@router.get("/jobs/{job_id}", response_model=PrintJobResponse)
async def get_job_detail(job_id: int, admin: User = Depends(require_admin), db: AsyncSession = Depends(get_db)):
    res = await db.execute(
        select(PrintJob)
        .options(selectinload(PrintJob.document), selectinload(PrintJob.user))
        .where(PrintJob.id == job_id)
    )
    job = res.scalar_one_or_none()
    if not job:
        raise HTTPException(status_code=404, detail="Print job not found.")
    return serialize_job(job, job.document, job.user)


@router.post("/jobs/{job_id}/start-print", response_model=PrintJobResponse)
async def start_printing(job_id: int, admin: User = Depends(require_admin), db: AsyncSession = Depends(get_db)):
    res = await db.execute(
        select(PrintJob)
        .options(selectinload(PrintJob.document), selectinload(PrintJob.user))
        .where(PrintJob.id == job_id)
        .with_for_update()
    )
    job = res.scalar_one_or_none()
    if not job:
        raise HTTPException(status_code=404, detail="Print job not found.")
    if job.status not in ("queued", "partially_printed", "printing"):
        raise HTTPException(status_code=400, detail=f"Cannot start printing job with status '{job.status}'.")
    if job.remaining_impressions <= 0:
        raise HTTPException(status_code=400, detail="No remaining impressions to print.")

    prev_status = job.status
    job.status = "printing"

    if prev_status != "printing":
        _log_admin_action(
            db,
            admin_id=admin.id,
            action="STARTED_PRINTING",
            entity_type="print_job",
            entity_id=job.id,
            previous_value=prev_status,
            new_value="printing",
            remarks=f"Admin started printing Job #{job.id}.",
        )
        db.add(
            Notification(
                user_id=job.user_id,
                title="Printing Started",
                message=f"Your document '{job.document.original_filename}' (Job #{job.id}) is now printing.",
            )
        )

    await db.commit()
    await db.refresh(job)
    return serialize_job(job, job.document, job.user)


@router.post("/jobs/{job_id}/confirm-print", response_model=PrintJobResponse)
async def confirm_printing(
    job_id: int,
    data: ConfirmPrintRequest,
    admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(PrintJob)
        .options(selectinload(PrintJob.document), selectinload(PrintJob.user))
        .where(PrintJob.id == job_id)
        .with_for_update()
    )
    job = res.scalar_one_or_none()
    if not job:
        raise HTTPException(status_code=404, detail="Print job not found.")
    if job.status not in ("printing", "partially_printed", "queued"):
        raise HTTPException(status_code=400, detail=f"Job already finalized with status '{job.status}'.")
    if job.remaining_impressions <= 0:
        raise HTTPException(status_code=400, detail="All impressions are already printed.")

    if data.printed_quantity is None:
        newly_printed = job.remaining_impressions
    else:
        if data.printed_quantity > job.remaining_impressions:
            raise HTTPException(
                status_code=400,
                detail=f"Cannot record {data.printed_quantity}; only {job.remaining_impressions} remaining.",
            )
        newly_printed = data.printed_quantity

    prev_status = job.status
    unit_price = await get_unit_price(db, job.color_mode, job.duplex_mode)
    cost_delta = (unit_price * Decimal(newly_printed)).quantize(Decimal("0.01"))

    job.printed_impressions += newly_printed
    job.remaining_impressions -= newly_printed
    job.actual_cost = Decimal(job.actual_cost) + cost_delta
    job.status = "completed" if job.remaining_impressions == 0 else "partially_printed"

    db.add(
        PrintJobProgress(
            print_job_id=job.id,
            printed_impressions=newly_printed,
            administrator_id=admin.id,
            remarks=data.remarks,
        )
    )
    db.add(
        LedgerEntry(
            user_id=job.user_id,
            print_job_id=job.id,
            entry_type="printing_confirmed",
            impressions=newly_printed,
            amount=cost_delta,
            description=(
                f"Printed {newly_printed} impressions for Job #{job.id} "
                f"('{job.document.original_filename}', Actual Rs. {cost_delta})."
            ),
        )
    )
    _log_admin_action(
        db,
        admin_id=admin.id,
        action="COMPLETED_JOB" if job.status == "completed" else "RECORDED_PARTIAL_PRINT",
        entity_type="print_job",
        entity_id=job.id,
        previous_value=prev_status,
        new_value=job.status,
        remarks=f"Recorded {newly_printed} printed impressions (remaining {job.remaining_impressions}).",
    )
    db.add(
        Notification(
            user_id=job.user_id,
            title="Printing Completed" if job.status == "completed" else "Partially Printed",
            message=(
                f"Job #{job.id} ('{job.document.original_filename}'): "
                f"{newly_printed} impressions printed ({job.printed_impressions}/{job.requested_impressions} total)."
            ),
        )
    )

    await db.commit()
    await db.refresh(job)
    
    if job.status == "completed":
        await send_print_completed_email(
            to_email=job.user.email,
            user_name=job.user.name,
            filename=job.document.original_filename,
            job_id=job.id,
            printed_impressions=job.printed_impressions,
            actual_cost=str(job.actual_cost),
        )

    return serialize_job(job, job.document, job.user)
    


@router.post("/jobs/{job_id}/return-to-queue", response_model=PrintJobResponse)
async def return_job_to_queue(job_id: int, admin: User = Depends(require_admin), db: AsyncSession = Depends(get_db)):
    res = await db.execute(
        select(PrintJob)
        .options(selectinload(PrintJob.document), selectinload(PrintJob.user))
        .where(PrintJob.id == job_id)
        .with_for_update()
    )
    job = res.scalar_one_or_none()
    if not job:
        raise HTTPException(status_code=404, detail="Print job not found.")
    if job.status not in ("printing", "failed"):
        raise HTTPException(status_code=400, detail="Only printing or failed jobs can be returned to queue.")

    prev_status = job.status
    job.status = "partially_printed" if job.printed_impressions > 0 else "queued"
    _log_admin_action(
        db,
        admin_id=admin.id,
        action="RETURNED_TO_QUEUE",
        entity_type="print_job",
        entity_id=job.id,
        previous_value=prev_status,
        new_value=job.status,
        remarks=f"Returned Job #{job.id} to queue.",
    )
    await db.commit()
    await db.refresh(job)
    return serialize_job(job, job.document, job.user)


@router.post("/jobs/{job_id}/fail", response_model=PrintJobResponse)
async def fail_job(
    job_id: int,
    data: FailJobRequest,
    admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(PrintJob)
        .options(selectinload(PrintJob.document), selectinload(PrintJob.user))
        .where(PrintJob.id == job_id)
        .with_for_update()
    )
    job = res.scalar_one_or_none()
    if not job:
        raise HTTPException(status_code=404, detail="Print job not found.")
    if job.status in ("completed", "cancelled"):
        raise HTTPException(status_code=400, detail="Completed or cancelled jobs cannot be marked failed.")

    prev_status = job.status
    job.status = "failed"
    db.add(
        LedgerEntry(
            user_id=job.user_id,
            print_job_id=job.id,
            entry_type="job_failed",
            impressions=0,
            amount=Decimal("0.00"),
            description=f"Job #{job.id} marked failed: {data.reason}",
        )
    )
    _log_admin_action(
        db,
        admin_id=admin.id,
        action="MARKED_FAILED",
        entity_type="print_job",
        entity_id=job.id,
        previous_value=prev_status,
        new_value="failed",
        remarks=data.reason,
    )
    db.add(
        Notification(
            user_id=job.user_id,
            title="Printing Failed",
            message=f"Job #{job.id} ('{job.document.original_filename}') failed: {data.reason}",
        )
    )
    await db.commit()
    await db.refresh(job)
    return serialize_job(job, job.document, job.user)


# --- Pricing Management ---
@router.get("/pricing", response_model=List[PricingRuleResponse])
async def list_pricing_rules(admin: User = Depends(require_admin), db: AsyncSession = Depends(get_db)):
    res = await db.execute(select(PricingRule).order_by(PricingRule.id.asc()))
    return res.scalars().all()


@router.put("/pricing/{rule_id}", response_model=PricingRuleResponse)
async def update_pricing_rule(
    rule_id: int,
    data: PricingUpdateRequest,
    admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    rule = await db.get(PricingRule, rule_id)
    if not rule:
        raise HTTPException(status_code=404, detail="Pricing rule not found.")

    old_price = str(rule.price_per_impression)
    rule.price_per_impression = data.price_per_impression.quantize(Decimal("0.01"))
    _log_admin_action(
        db,
        admin_id=admin.id,
        action="UPDATED_PRICING",
        entity_type="pricing_rule",
        entity_id=rule.id,
        previous_value=old_price,
        new_value=str(rule.price_per_impression),
        remarks=f"{rule.color_mode.upper()} / {rule.duplex_mode}",
    )
    await db.commit()
    await db.refresh(rule)
    return rule


# --- User Management ---
async def _build_user_summary(db: AsyncSession, u: User) -> AdminUserSummary:
    docs_count = await db.scalar(select(func.count(Document.id)).where(Document.user_id == u.id)) or 0
    pages_sum = await db.scalar(select(func.coalesce(func.sum(Document.page_count), 0)).where(Document.user_id == u.id))
    req_sum = await db.scalar(select(func.coalesce(func.sum(PrintJob.requested_impressions), 0)).where(PrintJob.user_id == u.id))
    prt_sum = await db.scalar(select(func.coalesce(func.sum(PrintJob.printed_impressions), 0)).where(PrintJob.user_id == u.id))
    est_sum = await db.scalar(
        select(func.coalesce(func.sum(PrintJob.estimated_cost), Decimal("0.00"))).where(
            PrintJob.user_id == u.id, PrintJob.status != "cancelled"
        )
    )
    act_sum = await db.scalar(select(func.coalesce(func.sum(PrintJob.actual_cost), Decimal("0.00"))).where(PrintJob.user_id == u.id))

    return AdminUserSummary(
        id=u.id,
        name=u.name,
        email=u.email,
        role=u.role,
        created_at=u.created_at,
        total_documents=int(docs_count),
        total_uploaded_pages=int(pages_sum or 0),
        total_requested_impressions=int(req_sum or 0),
        total_printed_impressions=int(prt_sum or 0),
        estimated_total_cost=Decimal(est_sum or 0),
        actual_total_cost=Decimal(act_sum or 0),
    )


@router.get("/users", response_model=List[AdminUserSummary])
async def list_users(
    search: Optional[str] = Query(default=None),
    admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(User).order_by(User.created_at.desc())
    if search and search.strip():
        term = f"%{search.strip()}%"
        stmt = stmt.where(User.name.ilike(term) | User.email.ilike(term))
    users = (await db.execute(stmt)).scalars().all()
    return [await _build_user_summary(db, u) for u in users]


@router.get("/users/{user_id}", response_model=AdminUserDetail)
async def get_user_detail(user_id: int, admin: User = Depends(require_admin), db: AsyncSession = Depends(get_db)):
    u = await db.get(User, user_id)
    if not u:
        raise HTTPException(status_code=404, detail="User not found.")

    summary = await _build_user_summary(db, u)
    docs = (
        await db.execute(select(Document).where(Document.user_id == u.id).order_by(Document.created_at.desc()))
    ).scalars().all()
    jobs = (
        await db.execute(
            select(PrintJob)
            .options(selectinload(PrintJob.document), selectinload(PrintJob.user))
            .where(PrintJob.user_id == u.id)
            .order_by(PrintJob.created_at.desc())
        )
    ).scalars().all()

    return AdminUserDetail(
        user=summary,
        documents=[DocumentResponse.model_validate(d) for d in docs],
        print_jobs=[serialize_job(j, j.document, j.user) for j in jobs],
    )


# --- Audit Logs (Read-Only / Immutable) ---
@router.get("/audit-logs", response_model=List[AuditLogResponse])
async def list_audit_logs(admin: User = Depends(require_admin), db: AsyncSession = Depends(get_db)):
    res = await db.execute(
        select(AuditLog)
        .options(selectinload(AuditLog.administrator))
        .order_by(AuditLog.created_at.desc(), AuditLog.id.desc())
        .limit(200)
    )
    return [
        AuditLogResponse(
            id=log.id,
            administrator_id=log.administrator_id,
            admin_email=log.administrator.email,
            action=log.action,
            entity_type=log.entity_type,
            entity_id=log.entity_id,
            previous_value=log.previous_value,
            new_value=log.new_value,
            remarks=log.remarks,
            created_at=log.created_at,
        )
        for log in res.scalars().all()
    ]


# --- Analytics & CSV/PDF Reports ---
async def _compute_analytics(db: AsyncSession) -> AdminAnalyticsResponse:
    total_users = await db.scalar(select(func.count(User.id))) or 0
    total_docs = await db.scalar(select(func.count(Document.id))) or 0
    req_imp = await db.scalar(select(func.coalesce(func.sum(PrintJob.requested_impressions), 0))) or 0
    prt_imp = await db.scalar(select(func.coalesce(func.sum(PrintJob.printed_impressions), 0))) or 0
    pnd_imp = await db.scalar(
        select(func.coalesce(func.sum(PrintJob.remaining_impressions), 0)).where(
            PrintJob.status.in_(["queued", "printing", "partially_printed"])
        )
    ) or 0
    pending_jobs = await db.scalar(
        select(func.count(PrintJob.id)).where(PrintJob.status.in_(["queued", "printing", "partially_printed"]))
    ) or 0
    completed_jobs = await db.scalar(select(func.count(PrintJob.id)).where(PrintJob.status == "completed")) or 0
    est_cost = await db.scalar(
        select(func.coalesce(func.sum(PrintJob.estimated_cost), Decimal("0.00"))).where(PrintJob.status != "cancelled")
    ) or Decimal("0.00")
    act_cost = await db.scalar(select(func.coalesce(func.sum(PrintJob.actual_cost), Decimal("0.00")))) or Decimal("0.00")

    day_col = func.date(PrintJob.created_at).label("day")
    daily_rows = (
        await db.execute(
            select(
                day_col,
                func.count(PrintJob.id).label("jobs_count"),
                func.coalesce(func.sum(PrintJob.requested_impressions), 0).label("req"),
                func.coalesce(func.sum(PrintJob.printed_impressions), 0).label("prt"),
                func.coalesce(func.sum(PrintJob.actual_cost), Decimal("0.00")).label("cost"),
            )
            .group_by(day_col)
            .order_by(day_col.desc())
            .limit(14)
        )
    ).all()

    month_col = func.to_char(PrintJob.created_at, "YYYY-MM").label("month")
    monthly_rows = (
        await db.execute(
            select(
                month_col,
                func.count(PrintJob.id).label("jobs_count"),
                func.coalesce(func.sum(PrintJob.requested_impressions), 0).label("req"),
                func.coalesce(func.sum(PrintJob.printed_impressions), 0).label("prt"),
                func.coalesce(func.sum(PrintJob.actual_cost), Decimal("0.00")).label("cost"),
            )
            .group_by(month_col)
            .order_by(month_col.desc())
            .limit(12)
        )
    ).all()

    user_rows = (
        await db.execute(
            select(
                User.id,
                User.name,
                User.email,
                func.count(PrintJob.id).label("jobs_count"),
                func.coalesce(func.sum(PrintJob.requested_impressions), 0).label("req"),
                func.coalesce(func.sum(PrintJob.printed_impressions), 0).label("prt"),
                func.coalesce(func.sum(PrintJob.actual_cost), Decimal("0.00")).label("cost"),
            )
            .join(PrintJob, PrintJob.user_id == User.id)
            .group_by(User.id, User.name, User.email)
            .order_by(func.coalesce(func.sum(PrintJob.printed_impressions), 0).desc())
            .limit(20)
        )
    ).all()

    return AdminAnalyticsResponse(
        total_users=int(total_users),
        total_documents=int(total_docs),
        total_requested_impressions=int(req_imp),
        total_printed_impressions=int(prt_imp),
        total_pending_impressions=int(pnd_imp),
        pending_jobs_count=int(pending_jobs),
        completed_jobs_count=int(completed_jobs),
        total_estimated_cost=Decimal(est_cost),
        total_actual_cost=Decimal(act_cost),
        daily_stats=[
            DailyStat(
                day=str(r.day),
                jobs_count=int(r.jobs_count),
                requested_impressions=int(r.req),
                printed_impressions=int(r.prt),
                actual_cost=Decimal(r.cost),
            )
            for r in daily_rows
        ],
        monthly_stats=[
            MonthlyStat(
                month=str(r.month),
                jobs_count=int(r.jobs_count),
                requested_impressions=int(r.req),
                printed_impressions=int(r.prt),
                actual_cost=Decimal(r.cost),
            )
            for r in monthly_rows
        ],
        top_users=[
            UserUsageStat(
                user_id=r.id,
                name=r.name,
                email=r.email,
                jobs_count=int(r.jobs_count),
                requested_impressions=int(r.req),
                printed_impressions=int(r.prt),
                actual_cost=Decimal(r.cost),
            )
            for r in user_rows
        ],
    )


@router.get("/analytics", response_model=AdminAnalyticsResponse)
async def get_analytics(admin: User = Depends(require_admin), db: AsyncSession = Depends(get_db)):
    return await _compute_analytics(db)


async def _fetch_report_rows(db: AsyncSession) -> list[dict]:
    res = await db.execute(
        select(PrintJob)
        .options(selectinload(PrintJob.document), selectinload(PrintJob.user))
        .order_by(PrintJob.created_at.desc())
    )
    return [
        {
            "id": j.id,
            "username": j.user.name,
            "user_email": j.user.email,
            "filename": j.document.original_filename,
            "copies": j.copies,
            "color_mode": j.color_mode,
            "duplex_mode": j.duplex_mode,
            "selected_pages": j.selected_pages,
            "requested_impressions": j.requested_impressions,
            "printed_impressions": j.printed_impressions,
            "remaining_impressions": j.remaining_impressions,
            "estimated_cost": str(j.estimated_cost),
            "actual_cost": str(j.actual_cost),
            "status": j.status,
            "created_at": j.created_at.isoformat(),
        }
        for j in res.scalars().all()
    ]


@router.get("/reports/csv")
async def export_csv_report(admin: User = Depends(require_admin), db: AsyncSession = Depends(get_db)):
    rows = await _fetch_report_rows(db)
    csv_text = build_jobs_csv(rows)
    return Response(
        content=csv_text,
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="printledger_report.csv"'},
    )


@router.get("/reports/pdf")
async def export_pdf_report(admin: User = Depends(require_admin), db: AsyncSession = Depends(get_db)):
    analytics = (await _compute_analytics(db)).model_dump()
    rows = await _fetch_report_rows(db)
    pdf_bytes = build_summary_pdf(analytics, rows)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": 'attachment; filename="printledger_report.pdf"'},
    )

# --- Subscription Management ---
@router.get("/subscriptions", response_model=List[AdminUserSubscriptionRow])
async def list_user_subscriptions(
    search: Optional[str] = Query(default=None),
    admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(User).where(User.role == "user").order_by(User.created_at.desc())
    if search and search.strip():
        term = f"%{search.strip()}%"
        stmt = stmt.where(User.name.ilike(term) | User.email.ilike(term))

    users = (await db.execute(stmt)).scalars().all()
    rows: List[AdminUserSubscriptionRow] = []
    for u in users:
        sub = await get_user_subscription_status(db, u.id)
        if not sub.has_subscription:
            sub_status = "no_subscription"
        elif sub.is_blocked:
            sub_status = "limit_reached"
        else:
            sub_status = "active"

        rows.append(
            AdminUserSubscriptionRow(
                user_id=u.id,
                name=u.name,
                email=u.email,
                role=u.role,
                total_subscribed_pages=sub.total_subscribed_pages,
                pages_used=sub.pages_used,
                remaining_pages=sub.remaining_pages,
                status=sub_status,
            )
        )
    return rows


@router.get("/subscriptions/{user_id}", response_model=SubscriptionStatusResponse)
async def get_user_subscription_detail(
    user_id: int,
    admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    target = await db.get(User, user_id)
    if not target:
        raise HTTPException(status_code=404, detail="User not found.")
    return await get_user_subscription_status(db, user_id, include_history=True)


@router.post("/subscriptions/{user_id}/grant", response_model=SubscriptionStatusResponse)
async def grant_user_subscription(
    user_id: int,
    data: SubscriptionGrantRequest,
    admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    target = await db.get(User, user_id)
    if not target:
        raise HTTPException(status_code=404, detail="User not found.")

    prev = await get_user_subscription_status(db, user_id)

    db.add(
        UserSubscription(
            user_id=user_id,
            pages_allocated=data.pages_allocated,
            granted_by_admin_id=admin.id,
            remarks=data.remarks,
        )
    )
    _log_admin_action(
        db,
        admin_id=admin.id,
        action="GRANTED_SUBSCRIPTION",
        entity_type="user",
        entity_id=user_id,
        previous_value=f"{prev.total_subscribed_pages} pages",
        new_value=f"{prev.total_subscribed_pages + data.pages_allocated} pages (+{data.pages_allocated})",
        remarks=data.remarks,
    )
    db.add(
        Notification(
            user_id=user_id,
            title="Subscription Updated",
            message=f"Administrator added {data.pages_allocated} pages to your subscription plan.",
        )
    )
    await db.commit()
    updated = await get_user_subscription_status(db, user_id, include_history=True)

    await send_subscription_enabled_email(
        to_email=target.email,
        user_name=target.name,
        pages_added=data.pages_allocated,
        remaining_pages=updated.remaining_pages,
        is_first_activation=not prev.has_subscription,
        remarks=data.remarks,
    )

    return updated
    #return await get_user_subscription_status(db, user_id, include_history=True)

@router.get("/payment-settings")
async def get_payment_settings(
    admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    row = (await db.execute(select(PaymentSetting).limit(1))).scalar_one_or_none()
    return {
        "has_qr": bool(row and row.qr_image),
        "payment_note": row.payment_note
        if row
        else "Scan this QR to pay, include your registered Gmail in remarks, then wait for admin activation.",
    }


@router.post("/payment-settings")
async def update_payment_settings(
    payment_note: str = Form(...),
    file: Optional[UploadFile] = File(default=None),
    admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    row = (await db.execute(select(PaymentSetting).limit(1))).scalar_one_or_none()
    if not row:
        row = PaymentSetting(payment_note=payment_note.strip())
        db.add(row)
    else:
        row.payment_note = payment_note.strip()

    if file is not None and file.filename:
        if file.content_type not in ("image/jpeg", "image/png", "image/webp"):
            raise HTTPException(status_code=400, detail="Only JPG, PNG, or WEBP QR images are allowed.")
        content = await file.read()
        if not content or len(content) > 2 * 1024 * 1024:
            raise HTTPException(status_code=400, detail="QR image must be under 2 MB.")
        row.qr_image = content
        row.qr_mime_type = file.content_type

    _log_admin_action(
        db,
        admin_id=admin.id,
        action="UPDATED_PAYMENT_SETTINGS",
        entity_type="payment_settings",
        entity_id=1,
        previous_value=None,
        new_value="QR updated" if (file and file.filename) else "Note updated",
        remarks=payment_note.strip()[:200],
    )
    await db.commit()
    return {"has_qr": bool(row.qr_image), "payment_note": row.payment_note}