import asyncio
import logging
import resend

from core.config import get_settings

logger = logging.getLogger(__name__)


async def send_print_completed_email(
    *,
    to_email: str,
    user_name: str,
    filename: str,
    job_id: int,
    printed_impressions: int,
    actual_cost: str,
) -> None:
    settings = get_settings()
    if not settings.RESEND_API_KEY or not settings.EMAIL_FROM:
        return

    resend.api_key = settings.RESEND_API_KEY

    params: resend.Emails.SendParams = {
        "from": settings.EMAIL_FROM,
        "to": [to_email],
        "subject": f"PrintGAR: '{filename}'  has been printed!",
        "html": (
            f"<h2>Your document has been printed!</h2>"
            f"<p>Hi {user_name},</p>"
            f"<p>Your print request for "
            f"<strong>{filename}</strong> is now complete.</p>"
            f"<ul>"
            f"<li><strong>Printed Impressions:</strong> {printed_impressions}</li>"
            f"<li><strong>Confirmed Cost:</strong> Rs. {actual_cost}</li>"
            f"</ul>"
            f"<p>Thank you for using PrintGAR.</p>"
        ),
    }

    try:
        await asyncio.to_thread(resend.Emails.send, params)
    except Exception:
        logger.exception("Failed to send completion email for Job #%s", job_id)

async def send_subscription_enabled_email(
    *,
    to_email: str,
    user_name: str,
    pages_added: int,
    remaining_pages: int,
    is_first_activation: bool,
    remarks: str | None = None,
) -> None:
    settings = get_settings()
    if not settings.RESEND_API_KEY or not settings.EMAIL_FROM:
        return

    resend.api_key = settings.RESEND_API_KEY
    app_url = settings.FRONTEND_URL.rstrip("/")

    subject = (
        "PrintGAR: Your subscription is now enabled!"
        if is_first_activation
        else f"PrintGAR: {pages_added} pages added to your subscription"
    )
    heading = (
        "Your PrintGAR subscription is now active!"
        if is_first_activation
        else "Your PrintGAR subscription has been updated!"
    )
    remarks_html = f"<li><strong>Note:</strong> {remarks}</li>" if remarks else ""

    params: resend.Emails.SendParams = {
        "from": settings.EMAIL_FROM,
        "to": [to_email],
        "subject": subject,
        "html": (
            f"<h2>{heading}</h2>"
            f"<p>Hi {user_name},</p>"
            f"<p>Your payment has been verified and your page quota is ready to use.</p>"
            f"<ul>"
            f"<li><strong>Pages Added:</strong> {pages_added}</li>"
            f"<li><strong>Remaining Pages Available:</strong> {remaining_pages}</li>"
            f"{remarks_html}"
            f"</ul>"
            f"<p><a href=\"{app_url}\" "
            f"style=\"display:inline-block;padding:10px 18px;background:#4f46e5;color:#ffffff;"
            f"text-decoration:none;border-radius:6px;font-weight:600;\">Open PrintGAR</a></p>"
            f"<p>Thank you for using PrintGAR.</p>"
        ),
    }

    try:
        await asyncio.to_thread(resend.Emails.send, params)
    except Exception:
        logger.exception("Failed to send subscription email to %s", to_email)