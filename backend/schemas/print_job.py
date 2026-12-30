from datetime import datetime
from decimal import Decimal
from typing import List, Literal, Optional
from pydantic import BaseModel, ConfigDict, Field


class PrintJobCreate(BaseModel):
    document_id: int
    copies: int = Field(default=1, ge=1, le=500)
    color_mode: Literal["bw", "color"] = "bw"
    duplex_mode: Literal["single", "double"] = "single"
    selected_pages: str = "all"
    print_instructions: Optional[str] = None


class PrintJobResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    document_id: int
    filename: str
    page_count: int
    username: str
    user_email: str
    copies: int
    color_mode: str
    duplex_mode: str
    selected_pages: str
    requested_impressions: int
    printed_impressions: int
    remaining_impressions: int
    estimated_cost: Decimal
    actual_cost: Decimal
    status: str
    print_instructions: Optional[str] = None
    created_at: datetime


class RecentJobSummary(BaseModel):
    id: int
    filename: str
    requested_impressions: int
    printed_impressions: int
    estimated_cost: Decimal
    actual_cost: Decimal
    status: str
    created_at: datetime


class DashboardResponse(BaseModel):
    total_documents: int
    total_pdf_pages: int
    total_requested_impressions: int
    total_queued_impressions: int
    total_printed_impressions: int
    estimated_total_cost: Decimal
    actual_total_cost: Decimal
    recent_jobs: List[RecentJobSummary]


class ConfirmPrintRequest(BaseModel):
    printed_quantity: Optional[int] = Field(default=None, ge=1)
    remarks: Optional[str] = None


class FailJobRequest(BaseModel):
    reason: str = Field(..., min_length=3, max_length=500)


class PricingRuleResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    color_mode: str
    duplex_mode: str
    price_per_impression: Decimal