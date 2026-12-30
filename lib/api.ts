import type { Page, Room } from "./types";
export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); this.name = "ApiError"; }
}
export function apiBase() {
  const url = process.env.API_BASE_URL || (process.env.VERCEL ? "" : "http://127.0.0.1:4000/api/v1");
  if (!url) throw new Error("API_BASE_URL is not configured.");
  return url.replace(/\/$/, "");
}
type ApiOptions = RequestInit & { next?: { revalidate?: number }; token?: string; correlationId?: string };
export async function upstream<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const { token, correlationId, headers, ...init } = options;
  const response = await fetch(apiBase() + path, { ...init, headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}), ...(correlationId ? { "x-correlation-id": correlationId } : {}), ...headers } });
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(response.status, body?.message || "The booking service could not complete this request.");
  return body as T;
}
export function rooms(page = 1, q = "", limit = 6) {
  return upstream<Page<Room>>("/resources?" + new URLSearchParams({ page: String(page), limit: String(limit), q }), { cache: "no-store" });
}
export function room(id: string) {
  return upstream<Room>("/resources/" + encodeURIComponent(id), { next: { revalidate: 60 } });
}
export async function clientApi<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(path, { ...init, headers: { "Content-Type": "application/json", ...init?.headers } });
  const b = await r.json().catch(() => null);
  if (!r.ok) throw new ApiError(r.status, b?.message || "Something went wrong. Please try again.");
  return b as T;
}
export const formatDate = (value: string) => new Intl.DateTimeFormat("en-PK", { timeZone: "Asia/Karachi", dateStyle: "medium" }).format(new Date(value));
export const formatTime = (value: string) => new Intl.DateTimeFormat("en-PK", { timeZone: "Asia/Karachi", hour: "numeric", minute: "2-digit" }).format(new Date(value));
