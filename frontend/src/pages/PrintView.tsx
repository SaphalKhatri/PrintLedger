import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import * as pdfjsLib from "pdfjs-dist";
import workerSrc from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { API_URL, api } from "../api";
import type { PrintJob } from "../types";

pdfjsLib.GlobalWorkerOptions.workerSrc = workerSrc;

function resolvePageList(spec: string, total: number): number[] {
  const s = (spec || "all").trim().toLowerCase();
  if (!s || s === "all") return Array.from({ length: total }, (_, i) => i + 1);
  if (s === "odd") return Array.from({ length: total }, (_, i) => i + 1).filter((p) => p % 2 === 1);
  if (s === "even") return Array.from({ length: total }, (_, i) => i + 1).filter((p) => p % 2 === 0);

  const set = new Set<number>();
  for (const part of s.split(",")) {
    const t = part.trim();
    if (!t) continue;
    if (t.includes("-")) {
      const [a, b] = t.split("-").map(Number);
      for (let p = a; p <= b; p++) if (p >= 1 && p <= total) set.add(p);
    } else {
      const p = Number(t);
      if (p >= 1 && p <= total) set.add(p);
    }
  }
  return Array.from(set).sort((a, b) => a - b);
}

export function PrintView() {
  const { jobId } = useParams();
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement>(null);

  const [job, setJob] = useState<PrintJob | null>(null);
  const [ready, setReady] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [partialQty, setPartialQty] = useState("");
  const [failReason, setFailReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const j = await api<PrintJob>(`/admin/jobs/${jobId}`);
        if (cancelled) return;
        setJob(j);

        const res = await fetch(`${API_URL}/api/documents/${j.document_id}/download`, {
          credentials: "include",
        });
        if (!res.ok) throw new Error("Failed to fetch PDF");
        const buf = await res.arrayBuffer();
        const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
        const pagesToRender = resolvePageList(j.selected_pages, pdf.numPages);

        if (!containerRef.current || cancelled) return;
        containerRef.current.innerHTML = "";

        for (const pageNo of pagesToRender) {
          const page = await pdf.getPage(pageNo);
          const viewport = page.getViewport({ scale: 1.5 });
          const canvas = document.createElement("canvas");
          canvas.className = "print-page-canvas";
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          const ctx = canvas.getContext("2d");
          if (ctx) {
            await page.render({ canvas, canvasContext: ctx, viewport }).promise;
          }
          containerRef.current.appendChild(canvas);
        }
        if (!cancelled) setReady(true);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to prepare print view");
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [jobId]);

  const triggerPrintDialog = () => {
    window.addEventListener(
      "afterprint",
      () => {
        // Never auto-complete on afterprint: always ask administrator explicitly
        setShowConfirm(true);
      },
      { once: true }
    );
    window.print();
  };

  const confirmAllRemaining = async () => {
    if (!job) return;
    setBusy(true);
    try {
      await api(`/admin/jobs/${job.id}/confirm-print`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      navigate("/admin");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Confirmation failed");
    } finally {
      setBusy(false);
    }
  };

  const confirmPartial = async () => {
    if (!job) return;
    const qty = Number(partialQty);
    if (!Number.isInteger(qty) || qty < 1 || qty > job.remaining_impressions) {
      setError(`Enter a valid quantity between 1 and ${job.remaining_impressions}.`);
      return;
    }
    setBusy(true);
    try {
      await api(`/admin/jobs/${job.id}/confirm-print`, {
        method: "POST",
        body: JSON.stringify({ printed_quantity: qty, remarks: "Partial print recorded by admin" }),
      });
      navigate("/admin");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Partial confirmation failed");
    } finally {
      setBusy(false);
    }
  };

  const returnToQueue = async () => {
    if (!job) return;
    setBusy(true);
    try {
      await api(`/admin/jobs/${job.id}/return-to-queue`, { method: "POST" });
      navigate("/admin");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action failed");
    } finally {
      setBusy(false);
    }
  };

  const markFailed = async () => {
    if (!job || failReason.trim().length < 3) {
      setError("Please enter a brief failure reason.");
      return;
    }
    setBusy(true);
    try {
      await api(`/admin/jobs/${job.id}/fail`, {
        method: "POST",
        body: JSON.stringify({ reason: failReason.trim() }),
      });
      navigate("/admin");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to mark job");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="card no-print" style={{ marginBottom: 18 }}>
        <div className="page-header" style={{ marginBottom: 8 }}>
          <div>
            <h1 className="page-title">Print View — Job #{jobId}</h1>
            {job && (
              <p className="page-subtitle">
                {job.filename} • <strong>{job.copies} copies</strong> • {job.color_mode.toUpperCase()} •{" "}
                {job.duplex_mode}-sided • Remaining: <strong>{job.remaining_impressions}</strong> impressions
                {job.print_instructions ? ` • Note: ${job.print_instructions}` : ""}
              </p>
            )}
          </div>
          <div className="actions-row">
            <button className="btn btn-primary" disabled={!ready} onClick={triggerPrintDialog}>
              {ready ? "Print Document (window.print)" : "Rendering PDF pages..."}
            </button>
            <button className="btn btn-secondary" onClick={() => setShowConfirm(true)}>
              Record Print Result
            </button>
            <button className="btn btn-secondary" onClick={() => navigate("/admin")}>
              Back to Queue
            </button>
          </div>
        </div>
        {error && <div className="alert alert-error" style={{ marginBottom: 0 }}>{error}</div>}
      </div>

      <div ref={containerRef} className="print-sheet-list" />

      {showConfirm && job && (
        <div className="modal-backdrop no-print">
          <div className="modal-box">
            <h2 style={{ marginBottom: 6 }}>Was the document printed successfully?</h2>
            <p className="page-subtitle" style={{ marginBottom: 16 }}>
              Job #{job.id} • Remaining impressions: <strong>{job.remaining_impressions}</strong>
            </p>

            <div className="actions-row" style={{ marginBottom: 16 }}>
              <button className="btn btn-primary" disabled={busy} onClick={confirmAllRemaining}>
                Yes, All {job.remaining_impressions} Printed
              </button>
              <button className="btn btn-secondary" disabled={busy} onClick={returnToQueue}>
                Not Printed (Return to Queue)
              </button>
            </div>

            <div className="cost-box">
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>Or Record Partial Printing (1–{job.remaining_impressions} impressions)</label>
                <div className="actions-row">
                  <input
                    className="input"
                    style={{ maxWidth: 160 }}
                    type="number"
                    min={1}
                    max={job.remaining_impressions}
                    placeholder="e.g. 20"
                    value={partialQty}
                    onChange={(e) => setPartialQty(e.target.value)}
                  />
                  <button className="btn btn-secondary" disabled={busy} onClick={confirmPartial}>
                    Save Partial
                  </button>
                </div>
              </div>
            </div>

            <div className="form-group">
              <label>Or Mark Failed with Reason</label>
              <div className="actions-row">
                <input
                  className="input"
                  type="text"
                  placeholder="e.g. Printer paper jam / out of toner"
                  value={failReason}
                  onChange={(e) => setFailReason(e.target.value)}
                />
                <button className="btn btn-danger-outline" disabled={busy} onClick={markFailed}>
                  Mark Failed
                </button>
              </div>
            </div>

            <div style={{ textAlign: "right", marginTop: 10 }}>
              <button className="btn btn-secondary btn-sm" onClick={() => setShowConfirm(false)}>
                Close Dialog
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}