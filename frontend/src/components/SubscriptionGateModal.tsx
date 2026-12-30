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
              Your account does not have an active page subscription yet. Please contact the
              administrator to purchase a page plan.
            </>
          ) : (
            <>
              Your subscription limit is reached (
              <strong>
                {subscription.pages_used} / {subscription.total_subscribed_pages}
              </strong>{" "}
              pages used). Please buy a new subscription from the administrator to continue.
            </>
          )}
        </p>

        <div className="cost-box" style={{ textAlign: "left", marginBottom: 18 }}>
          <div><strong>Subscribed Pages:</strong> {subscription.total_subscribed_pages}</div>
          <div><strong>Total PDF Pages Submitted:</strong> {subscription.pages_used}</div>
          <div><strong>Remaining Pages:</strong> {subscription.remaining_pages}</div>
        </div>

        <div className="actions-row" style={{ justifyContent: "center" }}>
          <button className="btn btn-primary" disabled={checking} onClick={onRefresh}>
            {checking ? "Checking..." : "Check Subscription Status"}
          </button>
          <button className="btn btn-secondary" onClick={onLogout}>
            Logout
          </button>
        </div>
      </div>
    </div>
  );
}