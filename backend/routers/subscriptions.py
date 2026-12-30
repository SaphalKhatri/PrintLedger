from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from core.database import get_db
from core.security import get_current_user
from models import PaymentSetting, User
from schemas.subscription import SubscriptionStatusResponse
from services.subscription_service import get_user_subscription_status

router = APIRouter(prefix="/api/subscriptions", tags=["Subscriptions"])


@router.get("/me", response_model=SubscriptionStatusResponse)
async def get_my_subscription(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await get_user_subscription_status(db, user.id, include_history=True)


@router.get("/payment-qr")
async def get_payment_qr(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    row = (await db.execute(select(PaymentSetting).limit(1))).scalar_one_or_none()
    if not row or not row.qr_image:
        raise HTTPException(status_code=404, detail="Payment QR code has not been uploaded by admin yet.")

    return Response(content=row.qr_image, media_type=row.qr_mime_type)