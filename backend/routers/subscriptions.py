from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from core.database import get_db
from core.security import get_current_user
from models import User
from schemas.subscription import SubscriptionStatusResponse
from services.subscription_service import get_user_subscription_status

router = APIRouter(prefix="/api/subscriptions", tags=["Subscriptions"])


@router.get("/me", response_model=SubscriptionStatusResponse)
async def get_my_subscription(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await get_user_subscription_status(db, user.id, include_history=True)