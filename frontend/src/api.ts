export const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  // /auth/* routes are mounted at /auth, all others at /api/*
  const url = path.startsWith("/auth") ? `${API_URL}${path}` : `${API_URL}/api${path}`;

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: "include",
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data.detail === "string" ? data.detail : "Request failed");
  }
  return data as T;
}

export async function downloadPdf(docId: number, filename: string): Promise<void> {
  const res = await fetch(`${API_URL}/api/documents/${docId}/download`, {
    credentials: "include",
  });
  if (!res.ok) {
    throw new Error("Failed to download PDF");
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export async function downloadReport(endpoint: string, filename: string): Promise<void> {
  const res = await fetch(`${API_URL}/api${endpoint}`, {
    credentials: "include",
  });
  if (!res.ok) throw new Error("Failed to export report");
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}