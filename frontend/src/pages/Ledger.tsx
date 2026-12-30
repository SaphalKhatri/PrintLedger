import { useEffect, useState } from "react";
import { api } from "../api";
import type { LedgerEntry } from "../types";

export function Ledger() {
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    api<LedgerEntry[]>("/ledger")
      .then(setEntries)
      .catch((e) => setError(e.message));
  }, []);

  if (error) return <div className="alert alert-error">{error}</div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">My Cumulative Page Ledger</h1>
          <p className="page-subtitle">Historical accounting entries recorded by the database</p>
        </div>
      </div>

      <div className="table-card">
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Entry Type</th>
              <th>Impressions</th>
              <th>Amount</th>
              <th>Description</th>
            </tr>
          </thead>
          <tbody>
            {entries.length === 0 ? (
              <tr>
                <td colSpan={5} className="empty-cell">
                  No ledger entries yet.
                </td>
              </tr>
            ) : (
              entries.map((entry) => (
                <tr key={entry.id}>
                  <td>{new Date(entry.created_at).toLocaleString()}</td>
                  <td><strong>{entry.entry_type}</strong></td>
                  <td>{entry.impressions}</td>
                  <td>Rs. {entry.amount}</td>
                  <td>{entry.description}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}