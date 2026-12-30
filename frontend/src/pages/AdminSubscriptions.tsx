import React, { useEffect, useState } from "react";
import { API_URL, api } from "../api";
import type { AdminUserSubscriptionRow, SubscriptionStatus } from "../types";

export function AdminSubscriptions() {
  const [rows, setRows] = useState<AdminUserSubscriptionRow[]>([]);
  const [search, setSearch] = useState("");
  const [grantTarget, setGrantTarget] = useState<AdminUserSubscriptionRow | null>(null);
  const [pagesInput, setPagesInput] = useState("250");
  const [remarks, setRemarks] = useState("");
  const [historyUser, setHistoryUser] = useState<{ name: string; data: SubscriptionStatus } | null>(null);

  // Payment QR Settings
  const [hasQr, setHasQr] = useState(false);
  const [qrPreviewUrl, setQrPreviewUrl] = useState<string | null>(null);
  const [paymentNote, setPaymentNote] = useState("");
  const [qrFile, setQrFile] = useState<File | null>(null);
  const [savingQr, setSavingQr] = useState(false);

  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const loadRows = () => {
    const qs = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : "";
    api<AdminUserSubscriptionRow[]>(`/admin/subscriptions${qs}`)
      .then(setRows)
      .catch((e) => setError(e.message));
  };

  const loadPaymentSettings = () => {
    api<{ has_qr: boolean; payment_note: string }>("/admin/payment-settings")
      .then((res) => {
        setHasQr(res.has_qr);
        setPaymentNote(res.payment_note);
        if (res.has_qr) {
          fetch(`${API_URL}/api/subscriptions/payment-qr`, { credentials: "include" })
            .then((r) => (r.ok ? r.blob() : null))
            .then((blob) => {
              if (blob) setQrPreviewUrl(URL.createObjectURL(blob));
            })
            .catch(() => {});
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadRows();
    loadPaymentSettings();
  }, []);

  const handleSaveQr = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    setError("");
    setSavingQr(true);
    try {
      const form = new FormData();
      form.append("payment_note", paymentNote);
      if (qrFile) form.append("file", qrFile);

      const res = await api<{ has_qr: boolean; payment_note: string }>("/admin/payment-settings", {
        method: "POST",
        body: form,
      });
      setHasQr(res.has_qr);
      setQrFile(null);
      setMsg("Payment QR & note saved to PostgreSQL!");
      loadPaymentSettings();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save payment QR");
    } finally {
      setSavingQr(false);
    }
  };

  const handleGrant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!grantTarget) return;
    setMsg("");
    setError("");
    setSaving(true);
    try {
      const updated = await api<SubscriptionStatus>(
        `/admin/subscriptions/${grantTarget.user_id}/grant`,
        {
          method: "POST",
          body: JSON.stringify({
            pages_allocated: Number(pagesInput),
            remarks: remarks.trim() || null,
          }),
        }
      );
      setMsg(
        `Added ${pagesInput} pages for ${grantTarget.name}. New remaining balance: ${updated.remaining_pages} pages.`
      );
      setGrantTarget(null);
      setRemarks("");
      loadRows();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to grant subscription");
    } finally {
      setSaving(false);
    }
  };

  const openHistory = async (row: AdminUserSubscriptionRow) => {
    try {
      const data = await api<SubscriptionStatus>(`/admin/subscriptions/${row.user_id}`);
      setHistoryUser({ name: `${row.name} (${row.email})`, data });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load history");
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Subscription Management</h1>
          <p className="page-subtitle">Manage user page plans and payment QR stored in PostgreSQL</p>
        </div>
        <div className="actions-row">
          <input
            className="input"
            style={{ width: 240 }}
            placeholder="Search name or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && loadRows()}
          />
          <button className="btn btn-secondary" onClick={loadRows}>Search</button>
        </div>
      </div>

      {msg && <div className="alert alert-success">{msg}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      {/* Payment QR Upload Card */}
      <form className="card" style={{ marginBottom: 22 }} onSubmit={handleSaveQr}>
        <h3 style={{ marginBottom: 10 }}>Payment QR Settings (Stored in PostgreSQL)</h3>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 20, alignItems: "flex-start" }}>
          {hasQr && qrPreviewUrl && (
            <img src={qrPreviewUrl} alt="Current Payment QR" className="qr-image" style={{ width: 130, margin: 0 }} />
          )}
          <div style={{ flex: 1, minWidth: 260 }}>
            <div className="form-group">
              <label>{hasQr ? "Replace Payment QR Image (.jpg / .png)" : "Upload Payment QR Image (.jpg / .png)"}</label>
              <input
                className="input"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => setQrFile(e.target.files?.[0] || null)}
              />
            </div>
            <div className="form-group">
              <label>Payment Instructions Shown Below QR</label>
              <input
                className="input"
                type="text"
                required
                value={paymentNote}
                onChange={(e) => setPaymentNote(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary btn-sm" disabled={savingQr}>
              {savingQr ? "Saving..." : "Save Payment QR & Note"}
            </button>
          </div>
        </div>
      </form>

      <div className="table-card">
        <table>
          <thead>
            <tr>
              <th>User</th>
              <th>Subscribed Pages</th>
              <th>Used (PDF Pages)</th>
              <th>Remaining</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr><td colSpan={6} className="empty-cell">No users found.</td></tr>
            ) : (
              rows.map((r) => (
                <tr key={r.user_id}>
                  <td>
                    <div><strong>{r.name}</strong></div>
                    <div style={{ fontSize: "0.78rem", color: "#64748b" }}>{r.email}</div>
                  </td>
                  <td>{r.total_subscribed_pages}</td>
                  <td>{r.pages_used}</td>
                  <td><strong>{r.remaining_pages}</strong></td>
                  <td><span className={`badge ${r.status}`}>{r.status.replace("_", " ")}</span></td>
                  <td>
                    <div className="actions-row">
                      <button
                        className="btn btn-primary btn-sm"
                        onClick={() => {
                          setGrantTarget(r);
                          setPagesInput("250");
                          setRemarks("");
                        }}
                      >
                        Add Pages
                      </button>
                      <button className="btn btn-secondary btn-sm" onClick={() => openHistory(r)}>
                        History
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {grantTarget && (
        <div className="modal-backdrop">
          <form className="modal-box" onSubmit={handleGrant}>
            <h2 style={{ marginBottom: 4 }}>Add Subscription Pages</h2>
            <p className="page-subtitle" style={{ marginBottom: 14 }}>
              {grantTarget.name} ({grantTarget.email}) • Current remaining: {grantTarget.remaining_pages} pages
            </p>

            <div className="form-group">
              <label>Pages to Add</label>
              <input
                className="input"
                type="number"
                min={1}
                max={100000}
                required
                value={pagesInput}
                onChange={(e) => setPagesInput(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>Remarks (Optional)</label>
              <input
                className="input"
                type="text"
                placeholder="e.g., 250-page plan purchased"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
              />
            </div>

            <div className="actions-row" style={{ justifyContent: "flex-end" }}>
              <button type="button" className="btn btn-secondary" onClick={() => setGrantTarget(null)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? "Saving..." : "Save Subscription"}
              </button>
            </div>
          </form>
        </div>
      )}

      {historyUser && (
        <div className="modal-backdrop">
          <div className="modal-box" style={{ maxWidth: 560 }}>
            <div className="page-header" style={{ marginBottom: 12 }}>
              <div>
                <h3>Subscription History</h3>
                <p className="page-subtitle">{historyUser.name}</p>
              </div>
              <button className="btn btn-secondary btn-sm" onClick={() => setHistoryUser(null)}>Close</button>
            </div>
            <table>
              <thead>
                <tr><th>Date</th><th>Pages Added</th><th>Remarks</th></tr>
              </thead>
              <tbody>
                {historyUser.data.history.length === 0 ? (
                  <tr><td colSpan={3} className="empty-cell">No subscription records yet.</td></tr>
                ) : (
                  historyUser.data.history.map((h) => (
                    <tr key={h.id}>
                      <td style={{ fontSize: "0.8rem" }}>{new Date(h.created_at).toLocaleString()}</td>
                      <td><strong>+{h.pages_allocated}</strong></td>
                      <td>{h.remarks || "-"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}