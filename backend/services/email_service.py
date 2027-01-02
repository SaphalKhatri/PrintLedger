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
        "subject": f"PrintGAR: '{filename}' (Job #{job_id}) has been printed!",
        "html": (
            f"<h2>Your document has been printed!</h2>"
            f"<p>Hi {user_name},</p>"
            f"<p>Your print request <strong>#{job_id}</strong> for "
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