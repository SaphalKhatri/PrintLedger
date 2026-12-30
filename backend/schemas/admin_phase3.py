from datetime import datetime
from decimal import Decimal
from typing import List, Optional
from pydantic import BaseModel, ConfigDict, Field

from schemas.document import DocumentResponse
from schemas.print_job import PrintJobResponse


class PricingUpdateRequest(BaseModel):
    price_per_impression: Decimal = Field(..., ge=Decimal("0.00"), le=Decimal("10000.00"))


class AuditLogResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    administrator_id: int
    admin_email: str
    action: str
    entity_type: str
    entity_id: int
    previous_value: Optional[str]
    new_value: Optional[str]
    remarks: Optional[str]
    created_at: datetime


class AdminUserSummary(BaseModel):
    id: int
    name: str
    email: str
    role: str
    created_at: datetime
    total_documents: int
    total_uploaded_pages: int
    total_requested_impressions: int
    total_printed_impressions: int
    estimated_total_cost: Decimal
    actual_total_cost: Decimal


class AdminUserDetail(BaseModel):
    user: AdminUserSummary
    documents: List[DocumentResponse]
    print_jobs: List[PrintJobResponse]


class DailyStat(BaseModel):
    day: str
    jobs_count: int
    requested_impressions: int
    printed_impressions: int
    actual_cost: Decimal


class MonthlyStat(BaseModel):
    month: str
    jobs_count: int
    requested_impressions: int
    printed_impressions: int
    actual_cost: Decimal


class UserUsageStat(BaseModel):
    user_id: int
    name: str
    email: str
    jobs_count: int
    requested_impressions: int
    printed_impressions: int
    actual_cost: Decimal


class AdminAnalyticsResponse(BaseModel):
    total_users: int
    total_documents: int
    total_requested_impressions: int
    total_printed_impressions: int
    total_pending_impressions: int
    pending_jobs_count: int
    completed_jobs_count: int
    total_estimated_cost: Decimal
    total_actual_cost: Decimal
    daily_stats: List[DailyStat]
    monthly_stats: List[MonthlyStat]
    top_users: List[UserUsageStat]