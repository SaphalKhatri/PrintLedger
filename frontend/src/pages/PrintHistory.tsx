import { useEffect, useState } from "react";
import { api } from "../api";
import { PdfViewerModal } from "../components/PdfViewerModal";
import type { PrintJob } from "../types";

export function PrintHistory() {
  const [jobs, setJobs] = useState<PrintJob[]>([]);
  const [viewDoc, setViewDoc] = useState<{ id: number; name: string } | null>(null);
  const [error, setError] = useState("");

  const loadJobs = () => {
    api<PrintJob[]>("/print-jobs")
      .then(setJobs)
      .catch((e) => setError(e.message));
  };

  useEffect(() => {
    loadJobs();
  }, []);

  const handleCancel = async (jobId: number) => {
    if (!window.confirm(`Cancel queued Job #${jobId}?`)) return;
    try {
      await api(`/print-jobs/${jobId}/cancel`, { method: "POST" });
      loadJobs();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to cancel job");
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Print History</h1>
          <p className="page-subtitle">Track printing progress, actual costs, and cancel queued jobs</p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="table-card">
        <table>
          <thead>
            <tr>
              <th>Job</th>
              <th>Document</th>
              <th>Settings</th>
              <th>Printed / Requested</th>
              <th>Est. / Actual Cost</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {jobs.length === 0 ? (
              <tr>
                <td colSpan={7} className="empty-cell">No print history yet.</td>
              </tr>
            ) : (
              jobs.map((j) => (
                <tr key={j.id}>
                  <td>#{j.id}</td>
                  <td>{j.filename}</td>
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
                        View PDF
                      </button>
                      {j.status === "queued" && (
                        <button className="btn btn-danger-outline" onClick={() => handleCancel(j.id)}>
                          Cancel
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