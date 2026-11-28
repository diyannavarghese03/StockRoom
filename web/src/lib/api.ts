// In development this is empty and Vite proxies /api to the API.
// In production set VITE_API_URL to the API's public address.
const API_BASE = (import.meta.env.VITE_API_URL ?? "").replace(/\/+$/, "");

export interface Health {
  status: "ok" | "degraded";
  database: "up" | "down";
  redis: "up" | "down";
  time: string;
}

export async function fetchHealth(signal?: AbortSignal): Promise<Health> {
  const res = await fetch(`${API_BASE}/api/v1/health`, { signal });
  // 503 still carries a useful body naming what is down.
  if (res.status !== 200 && res.status !== 503) {
    throw new Error(`Health check failed with HTTP ${res.status}`);
  }
  return (await res.json()) as Health;
}
