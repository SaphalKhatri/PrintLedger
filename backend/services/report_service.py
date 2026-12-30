import csv
import io
from datetime import datetime, timezone
import fitz  # PyMuPDF


def build_jobs_csv(rows: list[dict]) -> str:
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "Job ID",
        "User Name",
        "User Email",
        "Document",
        "Copies",
        "Color Mode",
        "Duplex Mode",
        "Selected Pages",
        "Requested Impressions",
        "Printed Impressions",
        "Remaining Impressions",
        "Estimated Cost (Rs.)",
        "Actual Cost (Rs.)",
        "Status",
        "Submitted At",
    ])
    for r in rows:
        writer.writerow([
            r["id"],
            r["username"],
            r["user_email"],
            r["filename"],
            r["copies"],
            r["color_mode"],
            r["duplex_mode"],
            r["selected_pages"],
            r["requested_impressions"],
            r["printed_impressions"],
            r["remaining_impressions"],
            r["estimated_cost"],
            r["actual_cost"],
            r["status"],
            r["created_at"],
        ])
    return output.getvalue()


def build_summary_pdf(analytics: dict, rows: list[dict]) -> bytes:
    doc = fitz.open()
    try:
        page = doc.new_page(width=595, height=842)  # A4 Portrait
        y = 48

        def new_page_if_needed(step: int = 16):
            nonlocal page, y
            if y > 785:
                page = doc.new_page(width=595, height=842)
                y = 48
            y += step

        page.insert_text((42, y), "PrintLedger - Printing Analytics & Cost Report", fontsize=16, fontname="helv")
        new_page_if_needed(20)
        generated = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
        page.insert_text((42, y), f"Generated: {generated}", fontsize=9, fontname="helv")
        new_page_if_needed(22)

        summary_lines = [
            f"Total Users: {analytics['total_users']}   |   Total Documents: {analytics['total_documents']}",
            f"Requested Impressions: {analytics['total_requested_impressions']}   |   Printed: {analytics['total_printed_impressions']}   |   Pending: {analytics['total_pending_impressions']}",
            f"Pending Jobs: {analytics['pending_jobs_count']}   |   Completed Jobs: {analytics['completed_jobs_count']}",
            f"Total Estimated Cost: Rs. {analytics['total_estimated_cost']}   |   Total Actual Cost: Rs. {analytics['total_actual_cost']}",
        ]
        for line in summary_lines:
            page.insert_text((42, y), line, fontsize=10, fontname="helv")
            new_page_if_needed(16)

        new_page_if_needed(12)
        page.insert_text((42, y), "Recent Print Jobs", fontsize=12, fontname="helv")
        new_page_if_needed(16)
        page.insert_text((42, y), "ID    User                 Document                  Prt/Req   Actual(Rs) Status", fontsize=8, fontname="cour")
        new_page_if_needed(12)

        for r in rows[:100]:
            user_short = (r["username"] or "")[:19].ljust(20)
            doc_short = (r["filename"] or "")[:24].ljust(25)
            imp = f"{r['printed_impressions']}/{r['requested_impressions']}".ljust(9)
            cost = str(r["actual_cost"]).ljust(10)
            status = str(r["status"])[:14]
            line = f"#{str(r['id']).ljust(4)} {user_short} {doc_short} {imp} {cost} {status}"
            page.insert_text((42, y), line, fontsize=8, fontname="cour")
            new_page_if_needed(13)

        return doc.tobytes()
    finally:
        doc.close()