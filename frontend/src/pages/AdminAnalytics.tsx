import { useEffect, useState } from "react";
import { api, downloadReport } from "../api";
import type { AdminAnalytics as AnalyticsType } from "../types";

export function AdminAnalytics() {
  const [data, setData] = useState<AnalyticsType | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<AnalyticsType>("/admin/analytics")
      .then(setData)
      .catch((e) => setError(e.message));
  }, []);

  if (error) return <div className="alert alert-error">{error}</div>;
  if (!data) return <p>Loading analytics...</p>;

  const maxDaily = Math.max(1, ...data.daily_stats.map((d) => d.requested_impressions));

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Admin Analytics &amp; Reports</h1>
          <p className="page-subtitle">Daily &amp; monthly printing statistics and user-wise usage</p>
        </div>
        <div className="actions-row">
          <button
            className="btn btn-secondary"
            onClick={() => downloadReport("/admin/reports/csv", "printledger_report.csv").catch((e) => setError(e.message))}
          >
            Export CSV
          </button>
          <button
            className="btn btn-primary"
            onClick={() => downloadReport("/admin/reports/pdf", "printledger_report.pdf").catch((e) => setError(e.message))}
          >
            Export PDF
          </button>
        </div>
      </div>

      <div className="stats-grid">
        <div className="card"><div className="stat-label">Registered Users</div><div className="stat-value">{data.total_users}</div></div>
        <div className="card"><div className="stat-label">Submitted Documents</div><div className="stat-value">{data.total_documents}</div></div>
        <div className="card"><div className="stat-label">Printed / Requested</div><div className="stat-value">{data.total_printed_impressions} / {data.total_requested_impressions}</div></div>
        <div className="card"><div className="stat-label">Pending / Completed Jobs</div><div className="stat-value">{data.pending_jobs_count} / {data.completed_jobs_count}</div></div>
        <div className="card"><div className="stat-label">Estimated Revenue</div><div className="stat-value">Rs. {data.total_estimated_cost}</div></div>
        <div className="card"><div className="stat-label">Actual Revenue</div><div className="stat-value">Rs. {data.total_actual_cost}</div></div>
      </div>

      <div className="two-col-grid">
        <div className="card">
          <h3 style={{ marginBottom: 12 }}>Daily Impressions (Last 14 Active Days)</h3>
          {data.daily_stats.length === 0 ? (
            <p className="page-subtitle">No daily activity yet.</p>
          ) : (
            data.daily_stats.map((d) => (
              <div key={d.day} style={{ marginBottom: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.84rem" }}>
                  <span><strong>{d.day}</strong> ({d.jobs_count} jobs)</span>
                  <span>{d.printed_impressions} / {d.requested_impressions} imp • Rs. {d.actual_cost}</span>
                </div>
                <div className="bar-track">
                  <div className="bar-fill" style={{ width: `${Math.round((d.requested_impressions / maxDaily) * 100)}%` }} />
                </div>
              </div>
            ))
          )}
        </div>

        <div className="table-card">
          <div className="table-header">Monthly Summary</div>
          <table>
            <thead>
              <tr><th>Month</th><th>Jobs</th><th>Printed / Req</th><th>Actual Cost</th></tr>
            </thead>
            <tbody>
              {data.monthly_stats.length === 0 ? (
                <tr><td colSpan={4} className="empty-cell">No monthly data yet.</td></tr>
              ) : (
                data.monthly_stats.map((m) => (
                  <tr key={m.month}>
                    <td><strong>{m.month}</strong></td>
                    <td>{m.jobs_count}</td>
                    <td>{m.printed_impressions} / {m.requested_impressions}</td>
                    <td>Rs. {m.actual_cost}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="table-card">
        <div className="table-header">Most Active Users</div>
        <table>
          <thead>
            <tr><th>User</th><th>Email</th><th>Jobs</th><th>Printed / Requested</th><th>Actual Cost</th></tr>
          </thead>
          <tbody>
            {data.top_users.length === 0 ? (
              <tr><td colSpan={5} className="empty-cell">No user activity yet.</td></tr>
            ) : (
              data.top_users.map((u) => (
                <tr key={u.user_id}>
                  <td><strong>{u.name}</strong></td>
                  <td>{u.email}</td>
                  <td>{u.jobs_count}</td>
                  <td>{u.printed_impressions} / {u.requested_impressions}</td>
                  <td>Rs. {u.actual_cost}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}