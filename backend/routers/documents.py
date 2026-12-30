import asyncio
from decimal import Decimal
import os
from typing import List
import uuid
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from core.config import get_settings
from core.database import get_db
from core.security import get_current_user
from models import Document, LedgerEntry, User,Notification
from schemas.document import DocumentResponse
from services.pdf_service import scan_and_validate_pdf
from services.subscription_service import get_user_subscription_status

router = APIRouter(prefix="/api/documents", tags=["Documents"])


def _write_file(path: str, content: bytes) -> None:
    with open(path, "wb") as f:
        f.write(content)


@router.post("/upload", response_model=DocumentResponse, status_code=status.HTTP_201_CREATED)
async def upload_pdf(
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are allowed.")

    content = await file.read()
    scan = await asyncio.to_thread(scan_and_validate_pdf, content)

    #for subscription model
    if user.role != "admin":
        sub = await get_user_subscription_status(db, user.id)
        if sub.is_blocked:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your subscription is inactive or finished. Please buy a new subscription from the administrator.",
            )
        if sub.pages_used + scan.page_count > sub.total_subscribed_pages:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=(
                    f"This PDF has {scan.page_count} pages, but you only have "
                    f"{sub.remaining_pages} subscription pages remaining."
                ),
            )

    dup_res = await db.execute(
        select(Document.id).where(Document.user_id == user.id, Document.file_hash == scan.file_hash)
    )
    is_duplicate = dup_res.scalar_one_or_none() is not None

    settings = get_settings()
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    storage_path = os.path.join(settings.UPLOAD_DIR, f"{uuid.uuid4().hex}.pdf")
    await asyncio.to_thread(_write_file, storage_path, content)

    doc = Document(
        user_id=user.id,
        original_filename=file.filename,
        storage_path=storage_path,
        file_size=len(content),
        page_count=scan.page_count,
        paper_size=scan.paper_size,
        orientation=scan.orientation,
        file_hash=scan.file_hash,
    )
    db.add(doc)
    await db.flush()

    db.add(
        LedgerEntry(
            user_id=user.id,
            entry_type="pdf_uploaded",
            impressions=scan.page_count,
            amount=Decimal("0.00"),
            description=f"Uploaded '{file.filename}' ({scan.page_count} A4 pages, {scan.orientation})",
        )
    )
    db.add(
    Notification(
        user_id=user.id,
        title="PDF Uploaded",
        message=f"'{file.filename}' ({scan.page_count} A4 pages) passed validation.",
    )
)
    await db.commit()
    await db.refresh(doc)

    res = DocumentResponse.model_validate(doc)
    res.is_duplicate = is_duplicate
    return res


@router.get("", response_model=List[DocumentResponse])
async def list_my_documents(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    res = await db.execute(
        select(Document).where(Document.user_id == user.id).order_by(Document.created_at.desc())
    )
    return res.scalars().all()


@router.get("/{doc_id}/download")
async def download_pdf(doc_id: int, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    doc = await db.get(Document, doc_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")
    if doc.user_id != user.id and user.role != "admin":
        raise HTTPException(status_code=403, detail="Access denied.")
    if not os.path.exists(doc.storage_path):
        raise HTTPException(status_code=404, detail="PDF file missing on disk.")
    return FileResponse(doc.storage_path, media_type="application/pdf", filename=doc.original_filename)