
import { useSearchParams } from "react-router-dom";
import { API_URL } from "../api";

export function Login() {
  const [searchParams] = useSearchParams();
  const errorParam = searchParams.get("error");

  const errorMessages: Record<string, string> = {
    oauth_cancelled: "Google sign-in was cancelled or denied.",
    invalid_state: "Your session could not be verified. Please try again.",
  };

  const handleGoogleLogin = () => {
    window.location.href = `${API_URL}/auth/google/login`;
  };

  return (
    <main className="login-page">

      {/* Navigation */}
     {/* Navigation */}
      <header className="login-header">
        <a href="/" className="login-brand">
          <div className="brand-icon">
            <svg viewBox="0 0 24 24" fill="none"
              stroke="currentColor" strokeWidth="1.7">
              <path d="M6 9V3h12v6" />
              <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
              <path d="M6 14h12v8H6z" />
            </svg>
          </div>

          <span>PrintGAR</span>
        </a>

        <img
          src="/printgar_Logo.png"
          alt="PrintGAR Logo"
          className="header-logo-right"
        />
      </header>

      {/* Hero Section */}
      <section className="login-hero">

        {/* Left content */}
        <div className="hero-content">

          
          

          <h1>
            Upload A4 PDFs.
            <br />
            Track Every Page.
            <br />
            Print Smarter.
          </h1>

          <p className="hero-description">
            Automatic page counting, instant cost estimation,
            subscription tracking, and a streamlined print
            queue in one workspace.
          </p>

          <div className="login-action" id="signin">
            <h3>Welcome to PrintGAR</h3>

            <p>
              Sign in with your Google account to access your workspace.
            </p>

            {errorParam && (
              <div className="login-error">
                {errorMessages[errorParam] ||
                  "Something went wrong. Please try again."}
              </div>
            )}

            <button
              type="button"
              className="google-oauth-btn"
              onClick={handleGoogleLogin}
            >
              <svg width="20" height="20"
                viewBox="0 0 48 48" aria-hidden="true">
                <path fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
                <path fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
                <path fill="#FBBC05"
                  d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
                <path fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
              </svg>

              Continue with Google
            </button>

            
          </div>
        </div>

        {/* Right illustration */}
        <div className="hero-visual">

          <div className="paper paper-back"></div>
          <div className="paper paper-middle"></div>

          <div className="document-card">
            <div className="document-top">
              <span>annual_report_2026.pdf</span>
              <span className="verified-tag">A4 · 24 Pages · Verified</span>
            </div>

            <div className="document-content">
              <div className="document-line short"></div>
              <div className="document-image"></div>

              <div className="document-text">
                <div></div>
                <div></div>
                <div></div>
              </div>
            </div>

            <div className="document-bottom">
              <div></div>
              <div></div>
              <div></div>
            </div>

            <div className="document-corner">✳</div>
          </div>

          {/* Verification card */}
          <div className="floating-card verification-card">
            <div className="verification-icon">✓</div>

            <div>
              <strong>A4 Verification Certificate</strong>
              <p>SHA-256 Checksum Verified · 210 × 297 mm</p>
            </div>
          </div>

          {/* Page usage card */}
          <div className="floating-card pages-card">
            <p>342 of 500 pages remaining</p>

            <div className="progress-track">
              <div className="progress-fill"></div>
            </div>
          </div>

          {/* Live ledger */}
          <div className="floating-card ledger-card">
            <strong>Live Ledger</strong>
            <p>24 Impressions · Cost: Rs. 48.00</p>
          </div>

          <div className="queue-tag">
            <span>▣</span> Print Queue Active
          </div>

        </div>
      </section>

      {/* Bottom feature strip */}
      <footer className="login-features" id="features">

        <div className="feature-item">
          <span className="feature-icon">▤</span>
          <span>Automatic A4 PDF validation & exact page counting</span>
        </div>

        <div className="feature-item">
          <span className="feature-icon">▧</span>
          <span>Built-in PDF preview, print queue & live cost breakdown</span>
        </div>

        <div className="feature-item">
          <span className="feature-icon">♧</span>
          <span>Real-time notifications & page subscription tracking</span>
        </div>

      </footer>

    </main>
  );
}
