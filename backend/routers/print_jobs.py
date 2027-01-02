from decimal import Decimal
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from core.config import get_settings
from core.database import get_db
from core.security import get_current_user
from models import Document, LedgerEntry, Notification, PricingRule, PrintJob, User
from schemas.print_job import (
    DashboardResponse,
    PricingRuleResponse,
    PrintJobCreate,
    PrintJobResponse,
    RecentJobSummary,
)
from services.pdf_service import count_selected_pages

router = APIRouter(prefix="/api", tags=["Print Jobs & Dashboard"])


async def get_unit_price(db: AsyncSession, color_mode: str, duplex_mode: str) -> Decimal:
    res = await db.execute(
        select(PricingRule.price_per_impression)
        .where(
            PricingRule.color_mode == color_mode,
            PricingRule.duplex_mode == duplex_mode,
            PricingRule.is_active.is_(True),
        )
        .order_by(PricingRule.id.desc())
        .limit(1)
    )
    price = res.scalar_one_or_none()
    if price is not None:
        return Decimal(price)
    settings = get_settings()
    return settings.BW_PRICE if color_mode == "bw" else settings.COLOR_PRICE


def serialize_job(j: PrintJob, doc: Document, user: User) -> PrintJobResponse:
    return PrintJobResponse(
        id=j.id,
        document_id=j.document_id,
        filename=doc.original_filename,
        page_count=doc.page_count,
        username=user.name,
        user_email=user.email,
        copies=j.copies,
        color_mode=j.color_mode,
        duplex_mode=j.duplex_mode,
        selected_pages=j.selected_pages,
        requested_impressions=j.requested_impressions,
        printed_impressions=j.printed_impressions,
        remaining_impressions=j.remaining_impressions,
        estimated_cost=j.estimated_cost,
        actual_cost=j.actual_cost,
        status=j.status,
        print_instructions=j.print_instructions,
        created_at=j.created_at,
    )


@router.get("/pricing", response_model=List[PricingRuleResponse])
async def get_pricing_rules(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    res = await db.execute(select(PricingRule).where(PricingRule.is_active.is_(True)))
    return res.scalars().all()


@router.post("/print-jobs", response_model=PrintJobResponse, status_code=status.HTTP_201_CREATED)
async def create_print_job(
    data: PrintJobCreate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    doc = await db.get(Document, data.document_id)
    if not doc or doc.user_id != user.id:
        raise HTTPException(status_code=404, detail="Document not found.")

    existing_job_id = await db.scalar(
        select(PrintJob.id)
        .where(
            PrintJob.document_id == doc.id,
            PrintJob.status.in_(["queued", "printing", "partially_printed", "completed"]),
        )
        .limit(1)
    )
    if existing_job_id is not None:
        raise HTTPException(
            status_code=400,
            detail="This document is already queued or printed. Upload a new copy to print again.",
        )


    selected_count = count_selected_pages(data.selected_pages, doc.page_count)
    requested_impressions = selected_count * data.copies
    rate = await get_unit_price(db, data.color_mode, data.duplex_mode)
    estimated_cost = (rate * Decimal(requested_impressions)).quantize(Decimal("0.01"))

    job = PrintJob(
        user_id=user.id,
        document_id=doc.id,
        copies=data.copies,
        color_mode=data.color_mode,
        duplex_mode=data.duplex_mode,
        selected_pages=data.selected_pages or "all",
        selected_page_count=selected_count,
        requested_impressions=requested_impressions,
        printed_impressions=0,
        remaining_impressions=requested_impressions,
        estimated_cost=estimated_cost,
        actual_cost=Decimal("0.00"),
        status="queued",
        print_instructions=data.print_instructions,
    )
    db.add(job)
    await db.flush()

    db.add(
        LedgerEntry(
            user_id=user.id,
            print_job_id=job.id,
            entry_type="job_submitted",
            impressions=requested_impressions,
            amount=estimated_cost,
            description=(
                f"Job #{job.id}: '{doc.original_filename}' "
                f"({selected_count}p x {data.copies} = {requested_impressions} impressions, Est. Rs. {estimated_cost})"
            ),
        )
    )
    db.add(
        Notification(
            user_id=user.id,
            title="Print Request Submitted",
            message=f"Job #{job.id} ('{doc.original_filename}', {requested_impressions} impressions) is queued.",
        )
    )
    await db.commit()
    await db.refresh(job)
    return serialize_job(job, doc, user)


@router.get("/print-jobs", response_model=List[PrintJobResponse])
async def list_my_print_jobs(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    res = await db.execute(
        select(PrintJob)
        .options(selectinload(PrintJob.document), selectinload(PrintJob.user))
        .where(PrintJob.user_id == user.id)
        .order_by(PrintJob.created_at.desc())
    )
    return [serialize_job(j, j.document, j.user) for j in res.scalars().all()]


@router.post("/print-jobs/{job_id}/cancel", response_model=PrintJobResponse)
async def cancel_my_print_job(
    job_id: int,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(PrintJob)
        .options(selectinload(PrintJob.document), selectinload(PrintJob.user))
        .where(PrintJob.id == job_id)
        .with_for_update()
    )
    job = res.scalar_one_or_none()
    if not job or job.user_id != user.id:
        raise HTTPException(status_code=404, detail="Print job not found.")
    if job.status != "queued":
        raise HTTPException(status_code=400, detail="Only queued jobs can be cancelled.")

    job.status = "cancelled"
    db.add(
        LedgerEntry(
            user_id=user.id,
            print_job_id=job.id,
            entry_type="job_cancelled",
            impressions=0,
            amount=Decimal("0.00"),
            description=f"User cancelled queued Job #{job.id} ('{job.document.original_filename}').",
        )
    )
    db.add(
        Notification(
            user_id=user.id,
            title="Print Request Cancelled",
            message=f"Job #{job.id} ('{job.document.original_filename}') was cancelled.",
        )
    )
    await db.commit()
    await db.refresh(job)
    return serialize_job(job, job.document, job.user)


@router.get("/dashboard", response_model=DashboardResponse)
async def get_user_dashboard(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    total_docs = await db.scalar(select(func.count(Document.id)).where(Document.user_id == user.id)) or 0
    total_pages = await db.scalar(select(func.coalesce(func.sum(Document.page_count), 0)).where(Document.user_id == user.id))
    req_imp = await db.scalar(select(func.coalesce(func.sum(PrintJob.requested_impressions), 0)).where(PrintJob.user_id == user.id))
    printed_imp = await db.scalar(select(func.coalesce(func.sum(PrintJob.printed_impressions), 0)).where(PrintJob.user_id == user.id))
    queued_imp = await db.scalar(
        select(func.coalesce(func.sum(PrintJob.remaining_impressions), 0)).where(
            PrintJob.user_id == user.id,
            PrintJob.status.in_(["queued", "printing", "partially_printed"]),
        )
    )
    est_cost = await db.scalar(
        select(func.coalesce(func.sum(PrintJob.estimated_cost), Decimal("0.00"))).where(
            PrintJob.user_id == user.id,
            PrintJob.status != "cancelled",
        )
    )
    actual_cost = await db.scalar(
        select(func.coalesce(func.sum(PrintJob.actual_cost), Decimal("0.00"))).where(PrintJob.user_id == user.id)
    )

    recent_res = await db.execute(
        select(PrintJob)
        .options(selectinload(PrintJob.document))
        .where(PrintJob.user_id == user.id)
        .order_by(PrintJob.created_at.desc())
        .limit(10)
    )
    recent = recent_res.scalars().all()

    return DashboardResponse(
        total_documents=int(total_docs),
        total_pdf_pages=int(total_pages or 0),
        total_requested_impressions=int(req_imp or 0),
        total_queued_impressions=int(queued_imp or 0),
        total_printed_impressions=int(printed_imp or 0),
        estimated_total_cost=Decimal(est_cost or 0),
        actual_total_cost=Decimal(actual_cost or 0),
        recent_jobs=[
            RecentJobSummary(
                id=j.id,
                filename=j.document.original_filename,
                requested_impressions=j.requested_impressions,
                printed_impressions=j.printed_impressions,
                estimated_cost=j.estimated_cost,
                actual_cost=j.actual_cost,
                status=j.status,
                created_at=j.created_at,
            )
            for j in recent
        ],
    )