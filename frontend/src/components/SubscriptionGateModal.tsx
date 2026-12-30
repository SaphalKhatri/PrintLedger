import { useEffect, useState } from "react";
import { API_URL } from "../api";
import type { SubscriptionStatus } from "../types";

export function SubscriptionGateModal({
  subscription,
  checking,
  onRefresh,
  onLogout,
}: {
  subscription: SubscriptionStatus;
  checking: boolean;
  onRefresh: () => void;
  onLogout: () => void;
}) {
  const [showQr, setShowQr] = useState(false);
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [qrError, setQrError] = useState("");
  const [loadingQr, setLoadingQr] = useState(false);

  useEffect(() => {
    if (!showQr) return;
    let active = true;
    let createdUrl: string | null = null;

    setLoadingQr(true);
    setQrError("");
    fetch(`${API_URL}/api/subscriptions/payment-qr`, { credentials: "include" })
      .then(async (res) => {
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.detail || "Unable to load payment QR code.");
        }
        return res.blob();
      })
      .then((blob) => {
        if (!active) return;
        createdUrl = URL.createObjectURL(blob);
        setQrUrl(createdUrl);
      })
      .catch((err) => {
        if (active) setQrError(err instanceof Error ? err.message : "Failed to load QR.");
      })
      .finally(() => {
        if (active) setLoadingQr(false);
      });

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [showQr]);

  if (!subscription.is_blocked) return null;

  const isNoSub = subscription.block_reason === "no_subscription";

  return (
    <div className="gate-backdrop">
      <div className="gate-box">
        <h2 style={{ color: "#991b1b", marginBottom: 8 }}>
          {isNoSub ? "Subscription Required" : "Subscription Finished"}
        </h2>

        <p style={{ fontSize: "0.95rem", color: "#334155", marginBottom: 16 }}>
          {isNoSub ? (
            <>
              Your account does not have an active page subscription yet. Please subscribe or
              contact the administrator to purchase a page plan.
            </>
          ) : (
            <>
              Your subscription limit is reached (
              <strong>
                {subscription.pages_used} / {subscription.total_subscribed_pages}
              </strong>{" "}
              pages used). Please buy a new subscription to continue.
            </>
          )}
        </p>

        {!showQr ? (
          <div className="cost-box" style={{ textAlign: "left", marginBottom: 18 }}>
            <div><strong>Subscribed Pages:</strong> {subscription.total_subscribed_pages}</div>
            <div><strong>Total PDF Pages Submitted:</strong> {subscription.pages_used}</div>
            <div><strong>Remaining Pages:</strong> {subscription.remaining_pages}</div>
          </div>
        ) : (
          <div className="qr-box">
            {loadingQr && <p style={{ fontSize: "0.88rem" }}>Loading QR code...</p>}
            {qrError && <div className="alert alert-error" style={{ marginBottom: 0 }}>{qrError}</div>}
            {qrUrl && (
              <>
                <img src={qrUrl} alt="Payment QR Code" className="qr-image" />
                <p style={{ fontSize: "0.84rem", color: "#334155" }}>
                  {subscription.payment_note ||
                    "Scan this QR to pay and include your registered Gmail in remarks."}
                </p>
              </>
            )}
          </div>
        )}

        <div className="actions-row" style={{ justifyContent: "center" }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setShowQr((prev) => !prev)}
          >
            {showQr ? "Back" : "Subscribe"}
          </button>

          <button
            type="button"
            className="btn btn-secondary"
            disabled={checking}
            onClick={onRefresh}
          >
            {checking ? "Checking..." : "Check Subscription Status"}
          </button>

          <button type="button" className="btn btn-secondary" onClick={onLogout}>
            Logout
          </button>
        </div>
      </div>
    </div>
  );
}