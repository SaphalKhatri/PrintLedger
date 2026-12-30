import { useEffect, useState } from "react";
import { api } from "../api";
import type { PricingRule } from "../types";

export function AdminPricing() {
  const [rules, setRules] = useState<PricingRule[]>([]);
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  const loadRules = () => {
    api<PricingRule[]>("/admin/pricing")
      .then((list) => {
        setRules(list);
        const map: Record<number, string> = {};
        list.forEach((r) => (map[r.id] = String(r.price_per_impression)));
        setDrafts(map);
      })
      .catch((e) => setError(e.message));
  };

  useEffect(() => {
    loadRules();
  }, []);

  const saveRule = async (id: number) => {
    setMsg("");
    setError("");
    try {
      await api(`/admin/pricing/${id}`, {
        method: "PUT",
        body: JSON.stringify({ price_per_impression: drafts[id] }),
      });
      setMsg("Pricing updated and recorded in Audit Logs.");
      loadRules();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update price");
    }
  };

  return (
    <div style={{ maxWidth: 680 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Pricing Management</h1>
          <p className="page-subtitle">Configure rate per impression (Rs.)</p>
        </div>
      </div>

      {msg && <div className="alert alert-success">{msg}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      <div className="table-card">
        <table>
          <thead>
            <tr>
              <th>Color Mode</th>
              <th>Duplex Mode</th>
              <th>Price / Impression (Rs.)</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {rules.map((r) => (
              <tr key={r.id}>
                <td><strong>{r.color_mode === "bw" ? "Black & White" : "Color"}</strong></td>
                <td style={{ textTransform: "capitalize" }}>{r.duplex_mode}-sided</td>
                <td>
                  <input
                    className="input"
                    style={{ width: 120 }}
                    type="number"
                    step="0.50"
                    min="0"
                    value={drafts[r.id] ?? ""}
                    onChange={(e) => setDrafts({ ...drafts, [r.id]: e.target.value })}
                  />
                </td>
                <td>
                  <button className="btn btn-primary btn-sm" onClick={() => saveRule(r.id)}>
                    Save
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}