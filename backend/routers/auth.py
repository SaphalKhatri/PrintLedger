import hmac
import secrets
from typing import Optional
from urllib.parse import urlencode

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from fastapi.responses import RedirectResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from core.config import get_settings
from core.database import get_db
from core.security import (
    create_session_token,
    exchange_code_for_google_tokens,
    get_current_user,
    verify_google_id_token,
)
from models import User
from schemas.auth import UserResponse

router = APIRouter(prefix="/auth", tags=["Auth"])

STATE_COOKIE_NAME = "oauth_state"


@router.get("/google/login")
async def google_login():
    settings = get_settings()
    state = secrets.token_urlsafe(32)

    params = urlencode(
        {
            "client_id": settings.GOOGLE_CLIENT_ID,
            "redirect_uri": settings.GOOGLE_REDIRECT_URI,
            "response_type": "code",
            "scope": "openid email profile",
            "state": state,
            "access_type": "online",
            "prompt": "select_account",
        }
    )
    google_auth_url = f"https://accounts.google.com/o/oauth2/v2/auth?{params}"

    response = RedirectResponse(url=google_auth_url, status_code=302)
    response.set_cookie(
        key=STATE_COOKIE_NAME,
        value=state,
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite=settings.COOKIE_SAMESITE,
        max_age=600,
        path="/",
    )
    return response


@router.get("/google/callback")
async def google_callback(
    request: Request,
    code: Optional[str] = None,
    state: Optional[str] = None,
    error: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
):
    settings = get_settings()
    frontend_url = settings.FRONTEND_URL.rstrip("/")

    if error or not code or not state:
        resp = RedirectResponse(url=f"{frontend_url}/login?error=oauth_cancelled", status_code=302)
        resp.delete_cookie(
            key=STATE_COOKIE_NAME,
            path="/",
            samesite=settings.COOKIE_SAMESITE,
            secure=settings.COOKIE_SECURE,
        )
        return resp

    cookie_state = request.cookies.get(STATE_COOKIE_NAME)
    if not cookie_state or not hmac.compare_digest(cookie_state, state):
        resp = RedirectResponse(url=f"{frontend_url}/login?error=invalid_state", status_code=302)
        resp.delete_cookie(
            key=STATE_COOKIE_NAME,
            path="/",
            samesite=settings.COOKIE_SAMESITE,
            secure=settings.COOKIE_SECURE,
        )
        return resp

    try:
        token_data = await exchange_code_for_google_tokens(code)
        info = await verify_google_id_token(token_data["id_token"])
    except HTTPException:
        resp = RedirectResponse(url=f"{frontend_url}/login?error=oauth_failed", status_code=302)
        resp.delete_cookie(
            key=STATE_COOKIE_NAME,
            path="/",
            samesite=settings.COOKIE_SAMESITE,
            secure=settings.COOKIE_SECURE,
        )
        return resp

    email = info["email"].lower()
    google_id = info["sub"]
    name = info.get("name") or email.split("@")[0]
    role = "admin" if email == settings.ADMIN_EMAIL.lower() else "user"

    res = await db.execute(select(User).where(User.email == email))
    user = res.scalar_one_or_none()
    if not user:
        user = User(google_id=google_id, name=name, email=email, role=role)
        db.add(user)
    else:
        user.google_id = google_id
        user.name = name
        user.role = role

    await db.commit()
    await db.refresh(user)

    session_token = create_session_token(user)
    target = "/admin" if user.role == "admin" else "/dashboard"

    response = RedirectResponse(url=f"{frontend_url}{target}", status_code=302)
    response.delete_cookie(
        key=STATE_COOKIE_NAME,
        path="/",
        samesite=settings.COOKIE_SAMESITE,
        secure=settings.COOKIE_SECURE,
    )
    response.set_cookie(
        key=settings.COOKIE_NAME,
        value=session_token,
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite=settings.COOKIE_SAMESITE,
        max_age=settings.JWT_EXPIRE_HOURS * 3600,
        path="/",
    )
    return response


@router.get("/me", response_model=UserResponse)
async def get_me(user: User = Depends(get_current_user)):
    return user


@router.post("/logout")
async def logout(response: Response):
    settings = get_settings()
    response.delete_cookie(
        key=settings.COOKIE_NAME,
        path="/",
        samesite=settings.COOKIE_SAMESITE,
        secure=settings.COOKIE_SECURE,
    )
    return {"message": "Logged out"}