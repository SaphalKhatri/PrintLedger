import { useEffect, useState } from "react";
import { api } from "../api";
import type { AuditLogItem } from "../types";

export function AdminAuditLogs() {
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    api<AuditLogItem[]>("/admin/audit-logs")
      .then(setLogs)
      .catch((e) => setError(e.message));
  }, []);

  if (error) return <div className="alert alert-error">{error}</div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Immutable Audit Logs</h1>
          <p className="page-subtitle">Permanent history of administrative actions</p>
        </div>
      </div>

      <div className="table-card">
        <table>
          <thead>
            <tr>
              <th>Time</th>
              <th>Admin</th>
              <th>Action</th>
              <th>Target</th>
              <th>Transition</th>
              <th>Remarks</th>
            </tr>
          </thead>
          <tbody>
            {logs.length === 0 ? (
              <tr><td colSpan={6} className="empty-cell">No audit logs recorded yet.</td></tr>
            ) : (
              logs.map((l) => (
                <tr key={l.id}>
                  <td style={{ fontSize: "0.78rem" }}>{new Date(l.created_at).toLocaleString()}</td>
                  <td>{l.admin_email}</td>
                  <td><strong>{l.action}</strong></td>
                  <td>{l.entity_type} #{l.entity_id}</td>
                  <td>{l.previous_value || "-"} → {l.new_value || "-"}</td>
                  <td>{l.remarks || "-"}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}