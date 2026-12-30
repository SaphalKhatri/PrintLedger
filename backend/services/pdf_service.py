from dataclasses import dataclass
import hashlib
import fitz  # PyMuPDF
from fastapi import HTTPException, status

from core.config import get_settings

A4_W = 595.28
A4_H = 841.89
TOLERANCE = 10.0


@dataclass
class PdfScanResult:
    page_count: int
    paper_size: str
    orientation: str
    file_hash: str


def _is_a4(w: float, h: float) -> tuple[bool, bool]:
    portrait = abs(w - A4_W) <= TOLERANCE and abs(h - A4_H) <= TOLERANCE
    landscape = abs(w - A4_H) <= TOLERANCE and abs(h - A4_W) <= TOLERANCE
    return portrait, landscape


def scan_and_validate_pdf(content: bytes) -> PdfScanResult:
    settings = get_settings()

    if not content:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(content) > settings.MAX_FILE_BYTES:
        raise HTTPException(status_code=400, detail="File exceeds 50 MB maximum limit.")
    if not content.lstrip().startswith(b"%PDF-"):
        raise HTTPException(status_code=400, detail="Invalid PDF file format.")

    try:
        pdf = fitz.open(stream=content, filetype="pdf")
    except Exception:
        raise HTTPException(status_code=400, detail="Corrupted or unreadable PDF.")

    try:
        if pdf.is_encrypted or pdf.needs_pass:
            raise HTTPException(status_code=400, detail="Password-protected PDFs are not allowed.")
        if pdf.page_count == 0 or pdf.page_count > settings.MAX_PAGES:
            raise HTTPException(
                status_code=400,
                detail=f"PDF must have between 1 and {settings.MAX_PAGES} pages.",
            )

        orientations = set()
        for i in range(pdf.page_count):
            rect = pdf.load_page(i).rect
            portrait, landscape = _is_a4(rect.width, rect.height)
            if not (portrait or landscape):
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail=f"Page {i + 1} is not A4 ({round(rect.width)}x{round(rect.height)} pt). Only A4 PDFs are accepted.",
                )
            orientations.add("portrait" if portrait else "landscape")

        orientation = next(iter(orientations)) if len(orientations) == 1 else "mixed"
        file_hash = hashlib.sha256(content).hexdigest()

        return PdfScanResult(
            page_count=pdf.page_count,
            paper_size="A4",
            orientation=orientation,
            file_hash=file_hash,
        )
    finally:
        pdf.close()


def count_selected_pages(spec: str, total_pages: int) -> int:
    s = (spec or "all").strip().lower()
    if s in ("", "all"):
        return total_pages
    if s == "odd":
        return len([p for p in range(1, total_pages + 1) if p % 2 == 1])
    if s == "even":
        count = len([p for p in range(1, total_pages + 1) if p % 2 == 0])
        if count == 0:
            raise HTTPException(status_code=400, detail="No even pages exist in this PDF.")
        return count

    pages = set()
    for part in s.split(","):
        token = part.strip()
        if not token:
            continue
        if "-" in token:
            bounds = token.split("-", 1)
            if not bounds[0].isdigit() or not bounds[1].isdigit():
                raise HTTPException(status_code=400, detail=f"Invalid page range: '{token}'.")
            start, end = int(bounds[0]), int(bounds[1])
            if start < 1 or end > total_pages or start > end:
                raise HTTPException(status_code=400, detail=f"Range '{token}' out of bounds (1-{total_pages}).")
            pages.update(range(start, end + 1))
        else:
            if not token.isdigit():
                raise HTTPException(status_code=400, detail=f"Invalid page number: '{token}'.")
            p = int(token)
            if p < 1 or p > total_pages:
                raise HTTPException(status_code=400, detail=f"Page {p} out of bounds (1-{total_pages}).")
            pages.add(p)

    if not pages:
        raise HTTPException(status_code=400, detail="Select at least 1 page.")
    return len(pages)

def get_selected_page_numbers(spec: str, total_pages: int) -> list[int]:
    s = (spec or "all").strip().lower()
    if s in ("", "all"):
        return list(range(1, total_pages + 1))
    if s == "odd":
        return [p for p in range(1, total_pages + 1) if p % 2 == 1]
    if s == "even":
        pages = [p for p in range(1, total_pages + 1) if p % 2 == 0]
        if not pages:
            raise HTTPException(status_code=400, detail="No even pages exist in this PDF.")
        return pages

    pages = set()
    for part in s.split(","):
        token = part.strip()
        if not token:
            continue
        if "-" in token:
            bounds = token.split("-", 1)
            if not bounds[0].isdigit() or not bounds[1].isdigit():
                raise HTTPException(status_code=400, detail=f"Invalid page range: '{token}'.")
            start, end = int(bounds[0]), int(bounds[1])
            if start < 1 or end > total_pages or start > end:
                raise HTTPException(status_code=400, detail=f"Range '{token}' out of bounds (1-{total_pages}).")
            pages.update(range(start, end + 1))
        else:
            if not token.isdigit():
                raise HTTPException(status_code=400, detail=f"Invalid page number: '{token}'.")
            p = int(token)
            if p < 1 or p > total_pages:
                raise HTTPException(status_code=400, detail=f"Page {p} out of bounds (1-{total_pages}).")
            pages.add(p)

    if not pages:
        raise HTTPException(status_code=400, detail="Select at least 1 page.")
    return sorted(pages)


def count_selected_pages(spec: str, total_pages: int) -> int:
    return len(get_selected_page_numbers(spec, total_pages))