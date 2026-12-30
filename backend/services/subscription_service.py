from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from core.config import get_settings
from models import Document, PaymentSetting, UserSubscription
from schemas.subscription import SubscriptionHistoryItem, SubscriptionStatusResponse


async def get_user_subscription_status(
    db: AsyncSession,
    user_id: int,
    *,
    include_history: bool = False,
) -> SubscriptionStatusResponse:
    settings = get_settings()

    total_subscribed = int(
        await db.scalar(
            select(func.coalesce(func.sum(UserSubscription.pages_allocated), 0)).where(
                UserSubscription.user_id == user_id
            )
        )
        or 0
    )

    sub_count = int(
        await db.scalar(
            select(func.count(UserSubscription.id)).where(UserSubscription.user_id == user_id)
        )
        or 0
    )

    pages_used = int(
        await db.scalar(
            select(func.coalesce(func.sum(Document.page_count), 0)).where(
                Document.user_id == user_id
            )
        )
        or 0
    )

    has_subscription = sub_count > 0 and total_subscribed > 0
    remaining_pages = max(0, total_subscribed - pages_used)
    is_blocked = (not has_subscription) or (pages_used >= total_subscribed)

    if not has_subscription:
        block_reason = "no_subscription"
    elif pages_used >= total_subscribed:
        block_reason = "limit_reached"
    else:
        block_reason = None

    pay_setting = (await db.execute(select(PaymentSetting).limit(1))).scalar_one_or_none()
    has_qr = bool(pay_setting and pay_setting.qr_image)
    note = pay_setting.payment_note if pay_setting else settings.PAYMENT_NOTE

    history: list[SubscriptionHistoryItem] = []
    if include_history:
        res = await db.execute(
            select(UserSubscription)
            .where(UserSubscription.user_id == user_id)
            .order_by(UserSubscription.created_at.desc(), UserSubscription.id.desc())
        )
        history = [SubscriptionHistoryItem.model_validate(item) for item in res.scalars().all()]

    return SubscriptionStatusResponse(
        has_subscription=has_subscription,
        total_subscribed_pages=total_subscribed,
        pages_used=pages_used,
        remaining_pages=remaining_pages,
        is_blocked=is_blocked,
        block_reason=block_reason,
        has_payment_qr=has_qr,
        payment_note=note,
        history=history,
    )