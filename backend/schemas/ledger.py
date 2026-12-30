from datetime import datetime
from decimal import Decimal
from typing import Optional
from pydantic import BaseModel, ConfigDict


class LedgerEntryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    print_job_id: Optional[int]
    entry_type: str
    impressions: int
    amount: Decimal
    description: str
    created_at: datetime