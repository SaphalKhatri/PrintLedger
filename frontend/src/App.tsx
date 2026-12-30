import { useEffect, useState } from "react";
import { BrowserRouter, NavLink, Navigate, Route, Routes } from "react-router-dom";
import { api } from "./api";
import { SubscriptionGateModal } from "./components/SubscriptionGateModal";
import type { NotificationList, SubscriptionStatus, User } from "./types";
import { AccountSettings } from "./pages/AccountSettings";
import { AdminAnalytics } from "./pages/AdminAnalytics";
import { AdminAuditLogs } from "./pages/AdminAuditLogs";
import { AdminPricing } from "./pages/AdminPricing";
import { AdminQueue } from "./pages/AdminQueue";
import { AdminSubscriptions } from "./pages/AdminSubscriptions";
import { AdminUsers } from "./pages/AdminUsers";
import { Dashboard } from "./pages/Dashboard";
import { Documents } from "./pages/Documents";
import { Ledger } from "./pages/Ledger";
import { Login } from "./pages/Login";
import { Notifications } from "./pages/Notifications";
import { PrintHistory } from "./pages/PrintHistory";
import { PrintView } from "./pages/PrintView";
import { UploadPdf } from "./pages/UploadPdf";

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);
  const [subscription, setSubscription] = useState<SubscriptionStatus | null>(null);
  const [checkingSub, setCheckingSub] = useState(false);

  const refreshUnread = () => {
    api<NotificationList>("/notifications")
      .then((res) => setUnreadCount(res.unread_count))
      .catch(() => {});
  };

  const refreshSubscription = () => {
    setCheckingSub(true);
    api<SubscriptionStatus>("/subscriptions/me")
      .then(setSubscription)
      .catch(() => {})
      .finally(() => setCheckingSub(false));
  };

  useEffect(() => {
    api<User>("/auth/me")
      .then((u) => {
        setUser(u);
        refreshUnread();
        if (u.role !== "admin") {
          refreshSubscription();
        }
      })
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  const handleLogout = async () => {
    try {
      await api("/auth/logout", { method: "POST" });
    } finally {
      setUser(null);
      setUnreadCount(0);
      setSubscription(null);
    }
  };

  if (loading) return <div className="container">Checking session...</div>;

  return (
    <BrowserRouter>
      {!user ? (
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      ) : (
        <>
          <nav className="navbar no-print">
            <div className="nav-links">
              <span className="brand">PrintLedger</span>

              {user.role === "admin" ? (
                <>
                  <NavLink to="/admin" end className="nav-link admin-link">Print Queue</NavLink>
                  <NavLink to="/admin/subscriptions" className="nav-link">Subscriptions</NavLink>
                  <NavLink to="/admin/analytics" className="nav-link">Analytics</NavLink>
                  <NavLink to="/admin/users" className="nav-link">Users</NavLink>
                  <NavLink to="/admin/pricing" className="nav-link">Pricing</NavLink>
                  <NavLink to="/admin/audit-logs" className="nav-link">Audit Logs</NavLink>
                </>
              ) : (
                <>
                  <NavLink to="/dashboard" className="nav-link">Dashboard</NavLink>
                  <NavLink to="/upload" className="nav-link">Upload PDF</NavLink>
                  <NavLink to="/documents" className="nav-link">My Documents</NavLink>
                  <NavLink to="/history" className="nav-link">Print History</NavLink>
                  <NavLink to="/ledger" className="nav-link">My Ledger</NavLink>
                  <NavLink to="/notifications" className="nav-link">
                    Notifications
                    {unreadCount > 0 && <span className="notif-badge">{unreadCount}</span>}
                  </NavLink>
                  <NavLink to="/settings" className="nav-link">Settings</NavLink>
                </>
              )}
            </div>

            <div className="nav-user">
              <span>{user.email} ({user.role})</span>
              <button onClick={handleLogout} className="btn btn-danger-outline">Logout</button>
            </div>
          </nav>

          <main className="container">
            <Routes>
              {user.role === "admin" ? (
                <>
                  <Route path="/admin" element={<AdminQueue />} />
                  <Route path="/admin/subscriptions" element={<AdminSubscriptions />} />
                  <Route path="/admin/analytics" element={<AdminAnalytics />} />
                  <Route path="/admin/users" element={<AdminUsers />} />
                  <Route path="/admin/pricing" element={<AdminPricing />} />
                  <Route path="/admin/audit-logs" element={<AdminAuditLogs />} />
                  <Route path="/print-view/:jobId" element={<PrintView />} />
                  <Route path="*" element={<Navigate to="/admin" replace />} />
                </>
              ) : (
                <>
                  <Route path="/dashboard" element={<Dashboard subscription={subscription} />} />
                  <Route path="/upload" element={<UploadPdf onUploaded={refreshSubscription} />} />
                  <Route path="/documents" element={<Documents />} />
                  <Route path="/history" element={<PrintHistory />} />
                  <Route path="/ledger" element={<Ledger />} />
                  <Route path="/notifications" element={<Notifications onChanged={refreshUnread} />} />
                  <Route path="/settings" element={<AccountSettings user={user} />} />
                  <Route path="*" element={<Navigate to="/dashboard" replace />} />
                </>
              )}
            </Routes>
          </main>

          {user.role !== "admin" && subscription && (
            <SubscriptionGateModal
              subscription={subscription}
              checking={checkingSub}
              onRefresh={refreshSubscription}
              onLogout={handleLogout}
            />
          )}
        </>
      )}
    </BrowserRouter>
  );
}