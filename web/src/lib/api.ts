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

/** Error from the API with its HTTP status and the API's error code (e.g. invalid_credentials). */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

async function readError(res: Response): Promise<ApiError> {
  let code = "http_error";
  let message = `Request failed with HTTP ${res.status}`;
  try {
    const body = (await res.json()) as { error?: string; message?: string };
    if (body.error) code = body.error;
    if (body.message) message = body.message;
  } catch {
    // Not JSON (for example a proxy error page); keep the generic message.
  }
  return new ApiError(res.status, code, message);
}

export type UserRole =
  | "ADMINISTRATOR"
  | "YARD_SUPERVISOR"
  | "PURCHASE"
  | "SHOWROOM_MANAGER"
  | "SHOWROOM_STAFF"
  | "VIEWER";

export interface SessionUser {
  id: string;
  companyId: string;
  name: string;
  login: string;
  role: UserRole;
  siteIds: string[];
}

export interface Session {
  token: string;
  user: SessionUser;
}

export async function login(loginName: string, password: string, signal?: AbortSignal): Promise<Session> {
  const res = await fetch(`${API_BASE}/api/v1/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ login: loginName, password }),
    signal,
  });
  if (!res.ok) throw await readError(res);
  const body = (await res.json()) as { token: string; user: SessionUser };
  return { token: body.token, user: body.user };
}

export interface ItemSummary {
  id: string;
  code: string;
  name: string;
  category: string;
  brand: string;
  sizeGrade: string | null;
  baseUnit: string;
  active: boolean;
}

export interface ItemPage {
  items: ItemSummary[];
  total: number;
  limit: number;
  offset: number;
}

export interface ItemQuery {
  search?: string;
  limit?: number;
  offset?: number;
}

export async function fetchItems(token: string, query: ItemQuery = {}, signal?: AbortSignal): Promise<ItemPage> {
  const params = new URLSearchParams();
  if (query.search) params.set("search", query.search);
  if (query.limit !== undefined) params.set("limit", String(query.limit));
  if (query.offset !== undefined) params.set("offset", String(query.offset));
  const qs = params.toString();
  const res = await fetch(`${API_BASE}/api/v1/items${qs ? `?${qs}` : ""}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal,
  });
  if (!res.ok) throw await readError(res);
  return (await res.json()) as ItemPage;
}

export interface LoadSummary {
  rows: number;
  loaded: number;
  corrected: number;
  skipped: number;
  items: number;
  quantitiesLoaded: number;
  quantitiesHeld: number;
}

export interface SavedItems {
  itemsCreated: number;
  itemsAlreadyThere: number;
  categoriesCreated: number;
  brandsCreated: number;
  suppliersCreated: number;
  unitsCreated: number;
  conversionsSaved: number;
  conversionsSkipped: string[];
  openingStock: "held";
}

export interface ItemFileLoadResult {
  fileSha256: string;
  summary: LoadSummary;
  saved: SavedItems;
  /** API path of the row report (CSV). Needs the token to download. */
  report: string;
}

/** Sends the client's item file (.xlsx) to be loaded. Administrators only. Waits until the load is done. */
export async function uploadItemFile(token: string, file: Blob, signal?: AbortSignal): Promise<ItemFileLoadResult> {
  const res = await fetch(`${API_BASE}/api/v1/imports/item-file`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/octet-stream" },
    body: file,
    signal,
  });
  if (!res.ok) throw await readError(res);
  return (await res.json()) as ItemFileLoadResult;
}

/** Downloads a load's row report. `reportPath` is the `report` field of the load result. */
export async function fetchReport(token: string, reportPath: string, signal?: AbortSignal): Promise<Blob> {
  if (!/^\/api\/v1\/imports\/item-file\/[a-f0-9]{64}\/report$/.test(reportPath)) throw new Error("Not a report address");
  const res = await fetch(`${API_BASE}${reportPath}`, { headers: { Authorization: `Bearer ${token}` }, signal });
  if (!res.ok) throw await readError(res);
  return res.blob();
}
