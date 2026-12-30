from contextlib import asynccontextmanager
import logging
import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from core.config import get_settings
from core.database import Base, engine, test_connection
import models  # noqa: F401 - registers all tables in Base.metadata
from routers import admin, auth, documents, ledger, print_jobs
from decimal import Decimal
from sqlalchemy import select,text
from core.database import AsyncSessionLocal
from models import PricingRule
from routers import admin, auth, documents, ledger, notifications, print_jobs,subscriptions


logging.basicConfig(level=logging.INFO)
settings = get_settings()




@asynccontextmanager
async def lifespan(app: FastAPI):
    await test_connection()
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        await conn.execute(text("ALTER TABLE documents ADD COLUMN IF NOT EXISTS file_data BYTEA"))

    async with AsyncSessionLocal() as db:
        existing = await db.scalar(select(PricingRule.id).limit(1))
        if not existing:
            db.add_all([
                PricingRule(color_mode="bw", duplex_mode="single", price_per_impression=settings.BW_PRICE, is_active=True),
                PricingRule(color_mode="bw", duplex_mode="double", price_per_impression=settings.BW_PRICE, is_active=True),
                PricingRule(color_mode="color", duplex_mode="single", price_per_impression=settings.COLOR_PRICE, is_active=True),
                PricingRule(color_mode="color", duplex_mode="double", price_per_impression=settings.COLOR_PRICE, is_active=True),
            ])
            await db.commit()

    yield
    await engine.dispose()


app = FastAPI(title="PrintLedger API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.FRONTEND_URL.rstrip("/")],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(documents.router)
app.include_router(print_jobs.router)
app.include_router(ledger.router)
app.include_router(admin.router)
app.include_router(notifications.router)
app.include_router(subscriptions.router)


@app.get("/api/health")
async def health_check():
    return {"status": "ok"}