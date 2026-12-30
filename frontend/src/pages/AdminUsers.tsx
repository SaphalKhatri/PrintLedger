import { useEffect, useState } from "react";
import { api } from "../api";
import type { AdminUserDetail, AdminUserSummary } from "../types";

export function AdminUsers() {
  const [users, setUsers] = useState<AdminUserSummary[]>([]);
  const [search, setSearch] = useState("");
  const [detail, setDetail] = useState<AdminUserDetail | null>(null);
  const [error, setError] = useState("");

  const loadUsers = () => {
    const qs = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : "";
    api<AdminUserSummary[]>(`/admin/users${qs}`)
      .then(setUsers)
      .catch((e) => setError(e.message));
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const openDetail = (id: number) => {
    api<AdminUserDetail>(`/admin/users/${id}`)
      .then(setDetail)
      .catch((e) => setError(e.message));
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">User Management</h1>
          <p className="page-subtitle">Inspect registered users, page usage, and cumulative costs</p>
        </div>
        <div className="actions-row">
          <input
            className="input"
            style={{ width: 240 }}
            placeholder="Search name or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && loadUsers()}
          />
          <button className="btn btn-secondary" onClick={loadUsers}>Search</button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="table-card">
        <table>
          <thead>
            <tr>
              <th>User</th>
              <th>Role</th>
              <th>Docs / Pages</th>
              <th>Printed / Req</th>
              <th>Est. / Actual Cost</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>
                  <div><strong>{u.name}</strong></div>
                  <div style={{ fontSize: "0.78rem", color: "#64748b" }}>{u.email}</div>
                </td>
                <td><span className="badge">{u.role}</span></td>
                <td>{u.total_documents} / {u.total_uploaded_pages}p</td>
                <td>{u.total_printed_impressions} / {u.total_requested_impressions}</td>
                <td>Rs. {u.estimated_total_cost} / Rs. {u.actual_total_cost}</td>
                <td>
                  <button className="btn btn-secondary btn-sm" onClick={() => openDetail(u.id)}>
                    Inspect
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {detail && (
        <div className="modal-backdrop">
          <div className="modal-box" style={{ maxWidth: 720, maxHeight: "88vh", overflowY: "auto" }}>
            <div className="page-header" style={{ marginBottom: 12 }}>
              <div>
                <h2>{detail.user.name}</h2>
                <p className="page-subtitle">{detail.user.email}</p>
              </div>
              <button className="btn btn-secondary btn-sm" onClick={() => setDetail(null)}>Close</button>
            </div>

            <h3 style={{ marginBottom: 8 }}>Uploaded Documents ({detail.documents.length})</h3>
            <ul style={{ marginBottom: 16, paddingLeft: 18, fontSize: "0.88rem" }}>
              {detail.documents.map((d) => (
                <li key={d.id}>{d.original_filename} — {d.page_count}p ({d.orientation})</li>
              ))}
              {detail.documents.length === 0 && <li>None</li>}
            </ul>

            <h3 style={{ marginBottom: 8 }}>Print Jobs ({detail.print_jobs.length})</h3>
            <table>
              <thead>
                <tr><th>Job</th><th>Document</th><th>Prt/Req</th><th>Actual</th><th>Status</th></tr>
              </thead>
              <tbody>
                {detail.print_jobs.map((j) => (
                  <tr key={j.id}>
                    <td>#{j.id}</td>
                    <td>{j.filename}</td>
                    <td>{j.printed_impressions}/{j.requested_impressions}</td>
                    <td>Rs. {j.actual_cost}</td>
                    <td>{j.status}</td>
                  </tr>
                ))}
                {detail.print_jobs.length === 0 && (
                  <tr><td colSpan={5} className="empty-cell">No print jobs.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}