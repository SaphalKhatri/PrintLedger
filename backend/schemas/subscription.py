from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, ConfigDict, Field


class SubscriptionHistoryItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    pages_allocated: int
    remarks: Optional[str]
    created_at: datetime


class SubscriptionStatusResponse(BaseModel):
    has_subscription: bool
    total_subscribed_pages: int
    pages_used: int
    remaining_pages: int
    is_blocked: bool
    block_reason: Optional[str] = None  # "no_subscription" | "limit_reached" | None
    history: List[SubscriptionHistoryItem] = []
    has_payment_qr: bool = False
    payment_note: str = ""
   


class SubscriptionGrantRequest(BaseModel):
    pages_allocated: int = Field(..., ge=1, le=100000)
    remarks: Optional[str] = Field(default=None, max_length=500)


class AdminUserSubscriptionRow(BaseModel):
    user_id: int
    name: str
    email: str
    role: str
    total_subscribed_pages: int
    pages_used: int
    remaining_pages: int
    status: str  # "no_subscription" | "active" | "limit_reached"