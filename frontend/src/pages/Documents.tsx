import React, { useEffect, useState } from "react";
import { api, downloadPdf } from "../api";
import { PdfViewerModal } from "../components/PdfViewerModal";
import type { DocumentItem, PricingRule, PrintJob } from "../types";

function previewSelectedCount(spec: string, totalPages: number): number | string {
  const s = spec.trim().toLowerCase();
  if (!s || s === "all") return totalPages;
  if (s === "odd") return Math.ceil(totalPages / 2);
  if (s === "even") return Math.floor(totalPages / 2) || "Invalid (no even pages)";

  const pages = new Set<number>();
  for (const part of s.split(",")) {
    const token = part.trim();
    if (!token) continue;
    if (token.includes("-")) {
      const [a, b] = token.split("-");
      const start = Number(a);
      const end = Number(b);
      if (!Number.isInteger(start) || !Number.isInteger(end) || start < 1 || end > totalPages || start > end) {
        return "Invalid page range";
      }
      for (let i = start; i <= end; i++) pages.add(i);
    } else {
      const p = Number(token);
      if (!Number.isInteger(p) || p < 1 || p > totalPages) {
        return "Invalid page number";
      }
      pages.add(p);
    }
  }
  return pages.size > 0 ? pages.size : "Select at least 1 page";
}

function getDocumentActionState(docId: number, jobs: PrintJob[]): { disabled: boolean; label: string } {
  const docJobs = jobs.filter((j) => j.document_id === docId);
  if (docJobs.some((j) => j.status === "completed")) {
    return { disabled: true, label: "Already Printed" };
  }
  if (docJobs.some((j) => j.status === "printing")) {
    return { disabled: true, label: "Printing..." };
  }
  if (docJobs.some((j) => j.status === "partially_printed")) {
    return { disabled: true, label: "Partially Printed" };
  }
  if (docJobs.some((j) => j.status === "queued")) {
    return { disabled: true, label: "In Queue" };
  }
  return { disabled: false, label: "Print Request" };
}

export function Documents() {
  const [docs, setDocs] = useState<DocumentItem[]>([]);
  const [pricing, setPricing] = useState<PricingRule[]>([]);
  const [jobs, setJobs] = useState<PrintJob[]>([]);
  const [viewDoc, setViewDoc] = useState<{ id: number; name: string } | null>(null);
  const [selectedDoc, setSelectedDoc] = useState<DocumentItem | null>(null);
  const [copies, setCopies] = useState(1);
  const [colorMode, setColorMode] = useState<"bw" | "color">("bw");
  const [duplexMode, setDuplexMode] = useState<"single" | "double">("single");
  const [selectedPages, setSelectedPages] = useState("all");
  const [instructions, setInstructions] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    Promise.all([
      api<DocumentItem[]>("/documents"),
      api<PricingRule[]>("/pricing"),
      api<PrintJob[]>("/print-jobs"),
    ])
      .then(([d, p, j]) => {
        setDocs(d);
        setPricing(p);
        setJobs(j);
      })
      .catch((e) => setErr(e.message));
  }, []);

  const pagePreview = selectedDoc ? previewSelectedCount(selectedPages, selectedDoc.page_count) : 0;
  const matchedRule = pricing.find((r) => r.color_mode === colorMode && r.duplex_mode === duplexMode);
  const rate = matchedRule ? Number(matchedRule.price_per_impression) : colorMode === "bw" ? 5 : 15;
  const estimatedImpressions = typeof pagePreview === "number" ? pagePreview * copies : 0;
  const estimatedCost = (estimatedImpressions * rate).toFixed(2);

  const submitJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDoc) return;
    setMsg("");
    setErr("");
    setSubmitting(true);
    try {
      const job = await api<PrintJob>("/print-jobs", {
        method: "POST",
        body: JSON.stringify({
          document_id: selectedDoc.id,
          copies,
          color_mode: colorMode,
          duplex_mode: duplexMode,
          selected_pages: selectedPages,
          print_instructions: instructions || null,
        }),
      });
      setJobs((prev) => [job, ...prev]);
      setMsg(
        `Print Job #${job.id} queued! (${job.requested_impressions} impressions, Estimated Cost: Rs. ${job.estimated_cost})`
      );
      setSelectedDoc(null);
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Failed to submit job");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">My Documents</h1>
          <p className="page-subtitle">Preview your uploaded A4 PDFs and submit print requests</p>
        </div>
      </div>

      {msg && <div className="alert alert-success">{msg}</div>}
      {err && <div className="alert alert-error">{err}</div>}

      <div className="table-card">
        <table>
          <thead>
            <tr>
              <th>Filename</th>
              <th>Pages</th>
              <th>Paper</th>
              <th>Orientation</th>
              <th>Size</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {docs.length === 0 ? (
              <tr>
                <td colSpan={6} className="empty-cell">No documents uploaded yet.</td>
              </tr>
            ) : (
              docs.map((d) => {
                const action = getDocumentActionState(d.id, jobs);
                return (
                  <tr key={d.id}>
                    <td><strong>{d.original_filename}</strong></td>
                    <td>{d.page_count}</td>
                    <td>{d.paper_size}</td>
                    <td style={{ textTransform: "capitalize" }}>{d.orientation}</td>
                    <td>{(d.file_size / (1024 * 1024)).toFixed(2)} MB</td>
                    <td>
                      <div className="actions-row">
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => setViewDoc({ id: d.id, name: d.original_filename })}
                        >
                          View
                        </button>
                        <button
                          className={`btn btn-sm ${action.disabled ? "btn-disabled" : "btn-primary"}`}
                          disabled={action.disabled}
                          onClick={() => {
                            setSelectedDoc(d);
                            setCopies(1);
                            setColorMode("bw");
                            setDuplexMode("single");
                            setSelectedPages("all");
                            setInstructions("");
                          }}
                        >
                          {action.label}
                        </button>
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => downloadPdf(d.id, d.original_filename).catch((e) => setErr(e.message))}
                        >
                          Download
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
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

      {selectedDoc && (
        <div className="modal-backdrop">
          <form className="modal-box" onSubmit={submitJob}>
            <h2 style={{ marginBottom: 4 }}>Configure Print Request</h2>
            <p className="page-subtitle" style={{ marginBottom: 16 }}>
              {selectedDoc.original_filename} ({selectedDoc.page_count} A4 pages)
            </p>

            <div className="form-grid">
              <div className="form-group">
                <label>Copies</label>
                <input
                  className="input"
                  type="number"
                  min={1}
                  max={500}
                  value={copies}
                  onChange={(e) => setCopies(Math.max(1, Number(e.target.value)))}
                />
              </div>

              <div className="form-group">
                <label>Pages (all, odd, even, 1-5, 8)</label>
                <input
                  className="input"
                  type="text"
                  value={selectedPages}
                  onChange={(e) => setSelectedPages(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label>Color Mode</label>
                <select
                  className="select"
                  value={colorMode}
                  onChange={(e) => setColorMode(e.target.value as "bw" | "color")}
                >
                  <option value="bw">Black &amp; White</option>
                  <option value="color">Color</option>
                </select>
              </div>

              <div className="form-group">
                <label>Printing Sides</label>
                <select
                  className="select"
                  value={duplexMode}
                  onChange={(e) => setDuplexMode(e.target.value as "single" | "double")}
                >
                  <option value="single">Single-sided</option>
                  <option value="double">Double-sided</option>
                </select>
              </div>
            </div>

            <div className="form-group">
              <label>Optional Print Instructions</label>
              <input
                className="input"
                type="text"
                placeholder="e.g., Staple top-left, spiral binding"
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
              />
            </div>

            <div className="cost-box">
              {typeof pagePreview === "number" ? (
                <>
                  <div>
                    <strong>Cost Breakdown:</strong> {pagePreview} selected pages × {copies} copies ={" "}
                    <strong>{estimatedImpressions} impressions</strong>
                  </div>
                  <div>
                    Estimated Cost: {estimatedImpressions} × Rs. {rate.toFixed(2)} = <strong>Rs. {estimatedCost}</strong>
                  </div>
                </>
              ) : (
                <span style={{ color: "#991b1b" }}>{pagePreview}</span>
              )}
            </div>

            <div className="actions-row" style={{ justifyContent: "flex-end" }}>
              <button type="button" className="btn btn-secondary" onClick={() => setSelectedDoc(null)}>
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={submitting || typeof pagePreview !== "number"}
              >
                {submitting ? "Submitting..." : "Submit Print Request"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}