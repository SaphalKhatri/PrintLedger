import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import type { DashboardData, SubscriptionStatus } from "../types";

export function Dashboard({ subscription }: { subscription?: SubscriptionStatus | null }) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<DashboardData>("/dashboard")
      .then(setData)
      .catch((err) => setError(err.message));
  }, []);

  if (error) return <div className="alert alert-error">{error}</div>;
  if (!data) return <p>Loading dashboard...</p>;

  const cards = [
    { label: "Total Documents Submitted", value: data.total_documents },
    { label: "Total PDF Pages Submitted", value: data.total_pdf_pages },
    { label: "Impressions Requested", value: data.total_requested_impressions },
    { label: "Pages Currently Queued", value: data.total_queued_impressions },
    { label: "Impressions Printed", value: data.total_printed_impressions },
    { label: "Estimated Total Cost", value: `Rs. ${data.estimated_total_cost}` },
    { label: "Actual Total Cost", value: `Rs. ${data.actual_total_cost}` },
    {
      label: "Subscription Remaining",
      value: subscription
        ? `${subscription.remaining_pages} / ${subscription.total_subscribed_pages}`
        : "-",
    },
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">Your cumulative page usage and recent print requests</p>
        </div>
        <Link to="/upload" className="btn btn-primary">
          Upload PDF
        </Link>
      </div>

      <div className="stats-grid">
        {cards.map((c) => (
          <div key={c.label} className="card">
            <div className="stat-label">{c.label}</div>
            <div className="stat-value">{c.value}</div>
          </div>
        ))}
      </div>

      <div className="table-card">
        <div className="table-header">
          <span>Recent Print Requests</span>
          <Link to="/documents" className="btn btn-secondary btn-sm">
            New Request
          </Link>
        </div>
        <table>
          <thead>
            <tr>
              <th>Job ID</th>
              <th>Document</th>
              <th>Printed / Requested</th>
              <th>Estimated Cost</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {data.recent_jobs.length === 0 ? (
              <tr>
                <td colSpan={5} className="empty-cell">
                  No print requests submitted yet.
                </td>
              </tr>
            ) : (
              data.recent_jobs.map((job) => (
                <tr key={job.id}>
                  <td>#{job.id}</td>
                  <td>{job.filename}</td>
                  <td>
                    {job.printed_impressions} / {job.requested_impressions}
                  </td>
                  <td>Rs. {job.estimated_cost}</td>
                  <td>
                    <span className={`badge ${job.status}`}>{job.status.replace("_", " ")}</span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}