import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, downloadPdf } from "../api";
import { PdfViewerModal } from "../components/PdfViewerModal";
import type { PrintJob } from "../types";

export function AdminQueue() {
  const navigate = useNavigate();
  const [jobs, setJobs] = useState<PrintJob[]>([]);
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [viewDoc, setViewDoc] = useState<{ id: number; name: string } | null>(null);
  const [error, setError] = useState("");

  const loadQueue = () => {
    const params = new URLSearchParams({ status });
    if (search.trim()) params.set("search", search.trim());
    api<PrintJob[]>(`/admin/queue?${params.toString()}`)
      .then(setJobs)
      .catch((e) => setError(e.message));
  };

  useEffect(() => {
    loadQueue();
  }, [status]);

  const handleStartPrint = async (jobId: number) => {
    try {
      await api(`/admin/jobs/${jobId}/start-print`, { method: "POST" });
      navigate(`/print-view/${jobId}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start printing");
    }
  };

  const handleReturnToQueue = async (jobId: number) => {
    try {
      await api(`/admin/jobs/${jobId}/return-to-queue`, { method: "POST" });
      loadQueue();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not return job to queue");
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Admin Print Queue</h1>
          <p className="page-subtitle">Review, preview, print, and confirm all user print jobs</p>
        </div>

        <div className="actions-row">
          <input
            className="input"
            style={{ width: 230 }}
            type="text"
            placeholder="Search file, name, or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && loadQueue()}
          />
          <select className="select" style={{ width: 180 }} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">All Statuses</option>
            <option value="queued">Queued</option>
            <option value="printing">Printing</option>
            <option value="partially_printed">Partially Printed</option>
            <option value="completed">Completed</option>
            <option value="failed">Failed</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <button className="btn btn-secondary" onClick={loadQueue}>Search</button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="table-card">
        <table>
          <thead>
            <tr>
              <th>Job</th>
              <th>User</th>
              <th>Document</th>
              <th>Settings</th>
              <th>Printed / Req</th>
              <th>Est. / Actual</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {jobs.length === 0 ? (
              <tr>
                <td colSpan={8} className="empty-cell">No print jobs found.</td>
              </tr>
            ) : (
              jobs.map((j) => (
                <tr key={j.id}>
                  <td>#{j.id}</td>
                  <td>
                    <div><strong>{j.username}</strong></div>
                    <div style={{ fontSize: "0.78rem", color: "#64748b" }}>{j.user_email}</div>
                  </td>
                  <td>
                    <div>{j.filename}</div>
                    {j.print_instructions && (
                      <div style={{ fontSize: "0.76rem", color: "#64748b" }}>Note: {j.print_instructions}</div>
                    )}
                  </td>
                  <td style={{ fontSize: "0.82rem" }}>
                    {j.copies}x • {j.color_mode.toUpperCase()} • {j.duplex_mode} • Pages: {j.selected_pages}
                  </td>
                  <td>{j.printed_impressions} / {j.requested_impressions}</td>
                  <td>Rs. {j.estimated_cost} / Rs. {j.actual_cost}</td>
                  <td><span className={`badge ${j.status}`}>{j.status.replace("_", " ")}</span></td>
                  <td>
                    <div className="actions-row">
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => setViewDoc({ id: j.document_id, name: j.filename })}
                      >
                        View
                      </button>
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => downloadPdf(j.document_id, j.filename).catch((e) => setError(e.message))}
                      >
                        PDF
                      </button>
                      {["queued", "partially_printed", "printing"].includes(j.status) && (
                        <button className="btn btn-primary btn-sm" onClick={() => handleStartPrint(j.id)}>
                          Print
                        </button>
                      )}
                      {["printing", "failed"].includes(j.status) && (
                        <button className="btn btn-secondary btn-sm" onClick={() => handleReturnToQueue(j.id)}>
                          Re-queue
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {viewDoc && (
        <PdfViewerModal
          documentId={viewDoc.id}
          filename={viewDoc.name}
          onClose={() => setViewDoc(null)}
        />
      )}
    </div>
  );
}