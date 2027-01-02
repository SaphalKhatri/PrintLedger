# PrintGAR — Smart PDF Print Management, Page Accounting & Subscription System

PrintGAR is a full-stack, authenticated PDF print queue, page accounting, and subscription management platform. Users sign in with Google, upload validated A4 PDF documents, configure print preferences with live cost estimation, and track their page ledger and printing status. Administrators manage the centralized print queue using a dedicated browser print workflow (`window.print()` + explicit `afterprint` confirmation), monitor analytics, manage subscriptions and payment QR settings, send automatic completion emails via **Resend**, and export CSV/PDF reports.
---

## Features

### Authentication & Security
- **Server-side Google OAuth 2.0 (Authorization Code Flow):** Initiated via `GET /auth/google/login` with CSRF `state` validation and backend Google ID token verification.
- **HTTP-Only Session Cookies:** JWT sessions stored strictly in `HttpOnly` cookies (`credentials: "include"`), with zero tokens in `localStorage`.
- **Role-Based Access Control:** Backend-enforced `user` and `admin` roles (`ADMIN_EMAIL` designated administrator).

### PDF Upload & Authoritative Validation
- Drag-and-drop or file picker upload.
- **Strict Backend Validation (PyMuPDF):**
  - PDF-only, max **50 MB**, max **5,000 pages**.
  - Rejects corrupted, empty, or password-protected/encrypted PDFs.
  - Enforces **A4-only** paper dimensions (detecting `portrait`, `landscape`, or `mixed` orientation without modifying the original PDF).
  - Computes **SHA-256** file hashes for duplicate detection.
- **Secure Storage:** Stores PDFs in a **Private Supabase Storage Bucket** served via short-lived (2-minute) signed URLs, with backward-compatible database/local fallback.

### Built-in PDF Viewer & Print Workflow
- **PDF.js Viewer:** Built-in modal with page thumbnails, zoom controls, page navigation, and original PDF download.
- **Print Preferences & Cost Breakdown:** Copies, Color / Black & White, Single / Double-sided, page selection (`all`, `odd`, `even`, or custom ranges like `1-5, 8`), optional instructions, and live cost calculation from PostgreSQL pricing rules.
- **Duplicate Request Protection:** Automatically disables `Print Request` for documents that are already queued, printing, or completed (while still allowing retries for `failed` or `cancelled` jobs).
- **Admin Print Lifecycle (`window.print()` + `afterprint`):**
  - Opens a dedicated print view (`/print-view/:jobId`) rendering only the selected pages via PDF.js.
  - Triggers the browser's native print dialog and listens for `afterprint`.
  - **Never** auto-completes solely on `afterprint` — requires explicit administrator confirmation (*All Printed*, *Partial Print*, *Return to Queue*, or *Mark Failed*).
  - Uses PostgreSQL `SELECT ... FOR UPDATE` row locking to prevent duplicate confirmations or double-counted impressions.

### Accounting, Subscriptions & Notifications
- **Cumulative Page Ledger:** Transactional `ledger_entries` tracking uploads, job submissions, confirmed printing, cancellations, and failures.
- **Page Subscriptions:** Admin allocates page quotas per user (e.g., 250 pages), tracks usage against total PDF pages submitted, and blocks unsubscribed/exhausted users with a non-dismissible **Subscription Gate** modal featuring a **Pay via QR** view (QR image stored securely in PostgreSQL `payment_settings`).
- **In-App & Email Notifications:** Real-time unread notification badge for upload, submission, printing, partial print, completion, failure, and cancellation — plus automatic completion emails via **Resend**.

### Admin Suite
- **Print Queue:** Searchable and status-filterable table across all users with View, PDF download, Print, and Re-queue actions.
- **Subscription Management:** Allocate pages, inspect user subscription history, and upload/update the payment QR image and instructions.
- **User Management:** Search users and inspect individual documents, print jobs, and cumulative costs.
- **Analytics & Reports:** Daily/monthly statistics, top active users, and one-click **CSV** and **A4 PDF** report exports.
- **Pricing Management & Immutable Audit Logs:** Live rate updates and permanent logging of administrative actions.

---

## Tech Stack

- **Frontend:** React, TypeScript, Vite, React Router, PDF.js (`pdfjs-dist`), Plain CSS (`index.css`, `login.css`)
- **Backend:** Python, FastAPI (Async), SQLAlchemy 2.0 (`AsyncSession` + `asyncpg`), Pydantic Settings, PyMuPDF (`pymupdf`), Google Auth, PyJWT, Resend
- **Database & Storage:** PostgreSQL (Supabase Session Pooler), Supabase Private Storage Bucket
- **Deployment:** Vercel (Frontend & Serverless Backend) + Cloudflare DNS

---

## Project Structure

```text
printledger/
├── backend/
│   ├── .env
│   ├── requirements.txt
│   ├── main.py
│   ├── models.py
│   ├── core/
│   │   ├── config.py
│   │   ├── database.py
│   │   └── security.py
│   ├── schemas/
│   │   ├── auth.py
│   │   ├── document.py
│   │   ├── print_job.py
│   │   ├── ledger.py
│   │   ├── notification.py
│   │   ├── subscription.py
│   │   └── admin_phase3.py
│   ├── services/
│   │   ├── pdf_service.py
│   │   ├── storage_service.py
│   │   ├── subscription_service.py
│   │   ├── report_service.py
│   │   └── email_service.py
│   └── routers/
│       ├── auth.py
│       ├── documents.py
│       ├── print_jobs.py
│       ├── ledger.py
│       ├── notifications.py
│       ├── subscriptions.py
│       └── admin.py
└── frontend/
    ├── .env
    ├── vercel.json
    ├── index.html
    ├── package.json
    ├── public/
    │   └── printgar-logo.png
    └── src/
        ├── main.tsx
        ├── App.tsx
        ├── api.ts
        ├── types.ts
        ├── index.css
        ├── login.css
        ├── components/
        │   ├── PdfViewerModal.tsx
        │   └── SubscriptionGateModal.tsx
        └── pages/
            ├── Login.tsx
            ├── Dashboard.tsx
            ├── UploadPdf.tsx
            ├── Documents.tsx
            ├── PrintHistory.tsx
            ├── Ledger.tsx
            ├── Notifications.tsx
            ├── AccountSettings.tsx
            ├── AdminQueue.tsx
            ├── PrintView.tsx
            ├── AdminSubscriptions.tsx
            ├── AdminAnalytics.tsx
            ├── AdminUsers.tsx
            ├── AdminPricing.tsx
            └── AdminAuditLogs.tsx