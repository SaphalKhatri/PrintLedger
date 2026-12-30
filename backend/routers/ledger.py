from typing import List
from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from core.database import get_db
from core.security import get_current_user
from models import LedgerEntry, User
from schemas.ledger import LedgerEntryResponse

router = APIRouter(prefix="/api/ledger", tags=["Ledger"])


@router.get("", response_model=List[LedgerEntryResponse])
async def get_my_ledger(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    res = await db.execute(
        select(LedgerEntry)
        .where(LedgerEntry.user_id == user.id)
        .order_by(LedgerEntry.created_at.desc())
    )
    return res.scalars().all()