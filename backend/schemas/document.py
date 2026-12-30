from datetime import datetime
from pydantic import BaseModel, ConfigDict


class DocumentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    original_filename: str
    file_size: int
    page_count: int
    paper_size: str
    orientation: str
    file_hash: str
    created_at: datetime
    is_duplicate: bool = False