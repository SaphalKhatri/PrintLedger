import React, { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import type { DocumentItem } from "../types";

const MAX_BYTES = 50 * 1024 * 1024;

export function UploadPdf({ onUploaded }: { onUploaded?: () => void }) {
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<DocumentItem | null>(null);

  const handleFile = async (file: File) => {
    setError("");
    setResult(null);

    if (!file.name.toLowerCase().endsWith(".pdf")) {
      setError("Only PDF files (.pdf) are accepted.");
      return;
    }
    if (file.size === 0 || file.size > MAX_BYTES) {
      setError("File must be between 1 byte and 50 MB.");
      return;
    }

    const formData = new FormData();
    formData.append("file", file);

    setLoading(true);
    try {
      const doc = await api<DocumentItem>("/documents/upload", {
        method: "POST",
        body: formData,
      });
      setResult(doc);
      onUploaded?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setLoading(false);
    }
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  return (
    <div style={{ maxWidth: 680 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Upload PDF</h1>
          <p className="page-subtitle">A4 paper only • Max 50 MB • Max 5,000 pages • Unlocked PDFs</p>
        </div>
      </div>

      <label
        className={`dropzone ${dragging ? "dragging" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        <input
          type="file"
          accept=".pdf,application/pdf"
          disabled={loading}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFile(file);
            e.target.value = "";
          }}
        />
        <p className="dropzone-title">
          {loading ? "Scanning & validating PDF on server..." : "Drag & drop your PDF here, or click to select"}
        </p>
        <p className="dropzone-hint">The backend verifies A4 paper dimensions and exact page count</p>
      </label>

      {error && <div className="alert alert-error">{error}</div>}

      {result && (
        <div className="alert alert-success">
          <p><strong>PDF Validated &amp; Uploaded!</strong></p>
          <p>Filename: {result.original_filename}</p>
          <p>Exact Pages: {result.page_count} ({result.paper_size}, {result.orientation})</p>
          <p>Size: {(result.file_size / (1024 * 1024)).toFixed(2)} MB</p>
          {result.is_duplicate && (
            <div className="alert alert-warn" style={{ marginTop: 10, marginBottom: 10 }}>
              Note: You previously uploaded a file with this exact SHA-256 hash.
            </div>
          )}
          <div style={{ marginTop: 12 }}>
            <Link to="/documents" className="btn btn-primary btn-sm">
              Go to My Documents &amp; Submit Print Request
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}