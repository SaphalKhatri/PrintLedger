import { useEffect, useState } from "react";
import { api } from "../api";
import type { NotificationList } from "../types";

export function Notifications({ onChanged }: { onChanged?: () => void }) {
  const [data, setData] = useState<NotificationList | null>(null);
  const [error, setError] = useState("");

  const load = () => {
    api<NotificationList>("/notifications")
      .then((res) => {
        setData(res);
        onChanged?.();
      })
      .catch((e) => setError(e.message));
  };

  useEffect(() => {
    load();
  }, []);

  const markRead = async (id: number) => {
    await api(`/notifications/${id}/read`, { method: "POST" });
    load();
  };

  const markAllRead = async () => {
    await api("/notifications/read-all", { method: "POST" });
    load();
  };

  if (error) return <div className="alert alert-error">{error}</div>;
  if (!data) return <p>Loading notifications...</p>;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Notifications</h1>
          <p className="page-subtitle">Unread: {data.unread_count}</p>
        </div>
        {data.unread_count > 0 && (
          <button className="btn btn-secondary" onClick={markAllRead}>
            Mark All as Read
          </button>
        )}
      </div>

      <div className="table-card">
        {data.items.length === 0 ? (
          <p className="empty-cell">No notifications yet.</p>
        ) : (
          data.items.map((n) => (
            <div key={n.id} className={`notif-item ${!n.is_read ? "unread" : ""}`}>
              <div>
                <strong>{n.title}</strong>
                <p style={{ fontSize: "0.9rem", marginTop: 2 }}>{n.message}</p>
                <span style={{ fontSize: "0.75rem", color: "#64748b" }}>
                  {new Date(n.created_at).toLocaleString()}
                </span>
              </div>
              {!n.is_read && (
                <button className="btn btn-secondary btn-sm" onClick={() => markRead(n.id)}>
                  Mark Read
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}