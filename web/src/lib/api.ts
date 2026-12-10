const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000/api/v1';
let accessToken: string | null = null;
export function setAccessToken(value: string | null) { accessToken = value; }
export function getAccessToken() { return accessToken; }
export async function api<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
  const response = await fetch(`${API}${path}`, { ...options, headers, cache: 'no-store' });
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.error?.message ?? data?.message ?? `HTTP ${response.status}`);
  return data as T;
}
export function apiBase() { return API; }
