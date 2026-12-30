import { useSearchParams } from "react-router-dom";
import { API_URL } from "../api";

export function Login() {
  const [searchParams] = useSearchParams();
  const errorParam = searchParams.get("error");

  const errorMessages: Record<string, string> = {
    oauth_cancelled: "Google sign-in was cancelled or denied.",
    invalid_state: "Invalid OAuth state. Please try signing in again.",
  };

  const handleGoogleLogin = () => {
    window.location.href = `${API_URL}/auth/google/login`;
  };

  return (
    <div className="login-page">
      {/* Left Decorative Showcase */}
      <div className="login-hero">
        <div className="login-hero-inner">
          <div className="hero-pill">PrintLedger • Smart Print Accounting</div>
          <h1 className="hero-heading">
            Upload A4 PDFs. Track Every Page. Print Smarter.
          </h1>
          <p className="hero-subtext">
            Automatic page counting, instant cost estimation, subscription tracking, and a
            streamlined print queue in one workspace.
          </p>

          {/* Decorative Illustration / Preview Graphic */}
          <div className="hero-visual">
            <svg
              viewBox="0 0 420 230"
              className="hero-svg"
              role="img"
              aria-label="PrintLedger PDF and Printer Preview"
            >
              <defs>
                <linearGradient id="cardGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#1e293b" />
                  <stop offset="100%" stopColor="#0f172a" />
                </linearGradient>
                <linearGradient id="accentGrad" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#6366f1" />
                  <stop offset="100%" stopColor="#38bdf8" />
                </linearGradient>
              </defs>

              {/* Background Dashboard Card */}
              <rect x="10" y="14" width="400" height="202" rx="16" fill="url(#cardGrad)" stroke="#334155" />

              {/* Left A4 PDF Sheet */}
              <rect x="34" y="38" width="118" height="154" rx="10" fill="#ffffff" />
              <rect x="48" y="54" width="42" height="16" rx="4" fill="#ef4444" />
              <text x="56" y="66" fontSize="9" fontWeight="700" fill="#ffffff">PDF A4</text>
              <rect x="48" y="82" width="90" height="8" rx="4" fill="#cbd5e1" />
              <rect x="48" y="98" width="76" height="8" rx="4" fill="#e2e8f0" />
              <rect x="48" y="114" width="86" height="8" rx="4" fill="#e2e8f0" />
              <rect x="48" y="130" width="64" height="8" rx="4" fill="#e2e8f0" />
              <rect x="48" y="154" width="90" height="22" rx="6" fill="#eef2ff" />
              <text x="56" y="168" fontSize="9" fontWeight="700" fill="#4f46e5">24 Pages Ready</text>

              {/* Right Mini Stat Cards */}
              <rect x="174" y="38" width="212" height="44" rx="10" fill="#0f172a" stroke="#334155" />
              <circle cx="198" cy="60" r="11" fill="#4f46e5" />
              <path d="M193 60 l3 3 l7 -7" stroke="#ffffff" strokeWidth="2.2" fill="none" strokeLinecap="round" />
              <text x="218" y="57" fontSize="10" fontWeight="700" fill="#f8fafc">A4 Dimensions Verified</text>
              <text x="218" y="71" fontSize="8.5" fill="#94a3b8">SHA-256 &amp; Page Scan Complete</text>

              <rect x="174" y="94" width="212" height="44" rx="10" fill="#0f172a" stroke="#334155" />
              <rect x="188" y="106" width="22" height="20" rx="5" fill="#0284c7" />
              <text x="193" y="120" fontSize="10" fontWeight="700" fill="#ffffff">Rs</text>
              <text x="218" y="113" fontSize="10" fontWeight="700" fill="#f8fafc">Accurate Page Ledger</text>
              <text x="218" y="127" fontSize="8.5" fill="#94a3b8">Impressions &amp; Costs Tracked</text>

              <rect x="174" y="150" width="212" height="42" rx="10" fill="url(#accentGrad)" />
              <text x="192" y="169" fontSize="10.5" fontWeight="700" fill="#ffffff">Subscription Quota Active</text>
              <text x="192" y="182" fontSize="8.5" fill="#e0f2fe">Real-time remaining page balance</text>
            </svg>
          </div>

          <div className="hero-features">
            <div className="hero-feature-item">
              <span className="hero-dot" />
              <span>Automatic A4 PDF validation &amp; exact page counting</span>
            </div>
            <div className="hero-feature-item">
              <span className="hero-dot" />
              <span>Built-in PDF preview, print queue &amp; live cost breakdown</span>
            </div>
            <div className="hero-feature-item">
              <span className="hero-dot" />
              <span>Real-time notifications &amp; page subscription tracking</span>
            </div>
          </div>
        </div>
      </div>

      {/* Right Sign-In Panel */}
      <div className="login-panel">
        <div className="login-card">
          <div className="login-logo-badge" aria-hidden="true">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#4f46e5" strokeWidth="2">
              <path d="M6 9V2h12v7" />
              <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
              <rect x="6" y="14" width="12" height="8" />
            </svg>
          </div>

          <h2 className="login-title">Welcome to PrintLedger</h2>
          <p className="login-desc">Sign in with your Google account to access your workspace</p>

          {errorParam && (
            <div className="alert alert-error" style={{ marginTop: 16, textAlign: "left" }}>
              {errorMessages[errorParam] || "Authentication failed. Please try again."}
            </div>
          )}

          <button type="button" className="google-oauth-btn" onClick={handleGoogleLogin}>
            <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
              />
              <path
                fill="#4285F4"
                d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
              />
              <path
                fill="#FBBC05"
                d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
              />
              <path
                fill="#34A853"
                d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
              />
            </svg>
            <span>Continue with Google</span>
          </button>

          <p className="login-footer-note">
            Secured with Google OAuth 2.0 &amp; HTTP-only session cookies
          </p>
        </div>
      </div>
    </div>
  );
}