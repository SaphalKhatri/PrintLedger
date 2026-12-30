import { useEffect, useRef, useState } from "react";
import * as pdfjsLib from "pdfjs-dist";
import workerSrc from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { API_URL, downloadPdf } from "../api";

pdfjsLib.GlobalWorkerOptions.workerSrc = workerSrc;

export function PdfViewerModal({
  documentId,
  filename,
  onClose,
}: {
  documentId: number;
  filename: string;
  onClose: () => void;
}) {
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [numPages, setNumPages] = useState(0);
  const [scale, setScale] = useState(1.15);
  const [error, setError] = useState("");
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let active = true;
    fetch(`${API_URL}/api/documents/${documentId}/download`, { credentials: "include" })
      .then((res) => {
        if (!res.ok) throw new Error("Unable to load PDF");
        return res.arrayBuffer();
      })
      .then((buf) => pdfjsLib.getDocument({ data: buf }).promise)
      .then((doc) => {
        if (!active) return;
        setPdfDoc(doc);
        setNumPages(doc.numPages);
        setPageNum(1);
      })
      .catch((e) => active && setError(e.message));

    return () => {
      active = false;
    };
  }, [documentId]);

  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;
    let cancelled = false;

    pdfDoc.getPage(pageNum).then((page) => {
      if (cancelled || !canvasRef.current) return;
      const viewport = page.getViewport({ scale });
      const canvas = canvasRef.current;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      page.render({ canvas, canvasContext: ctx, viewport }).promise.catch(() => {});
    });

    return () => {
      cancelled = true;
    };
  }, [pdfDoc, pageNum, scale]);

  return (
    <div className="modal-backdrop no-print">
      <div className="pdf-viewer-shell">
        <div className="pdf-toolbar">
          <strong>{filename}</strong>
          <div className="actions-row" style={{ alignItems: "center" }}>
            <button className="btn btn-secondary btn-sm" onClick={() => setPageNum((p) => Math.max(1, p - 1))} disabled={pageNum <= 1}>
              Prev
            </button>
            <span style={{ fontSize: "0.85rem" }}>
              Page {pageNum} / {numPages || "-"}
            </span>
            <button className="btn btn-secondary btn-sm" onClick={() => setPageNum((p) => Math.min(numPages, p + 1))} disabled={pageNum >= numPages}>
              Next
            </button>
            <button className="btn btn-secondary btn-sm" onClick={() => setScale((s) => Math.max(0.6, +(s - 0.15).toFixed(2)))}>
              - Zoom
            </button>
            <button className="btn btn-secondary btn-sm" onClick={() => setScale((s) => Math.min(2.2, +(s + 0.15).toFixed(2)))}>
              + Zoom
            </button>
            <button className="btn btn-primary btn-sm" onClick={() => downloadPdf(documentId, filename)}>
              Download
            </button>
            <button className="btn btn-danger-outline" onClick={onClose}>
              Close
            </button>
          </div>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <div className="pdf-body">
          <div className="pdf-thumbs">
            {Array.from({ length: numPages }, (_, i) => i + 1).map((p) => (
              <button
                key={p}
                className={`pdf-thumb-btn ${p === pageNum ? "active" : ""}`}
                onClick={() => setPageNum(p)}
              >
                Page {p}
              </button>
            ))}
          </div>
          <div className="pdf-canvas-wrap">
            <canvas ref={canvasRef} />
          </div>
        </div>
      </div>
    </div>
  );
}