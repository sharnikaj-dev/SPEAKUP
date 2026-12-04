// Auth token kept strictly in JS memory (never localStorage or sessionStorage).
let inMemoryAuthToken: string | null = null;

export function setAuthToken(token: string | null) {
  inMemoryAuthToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryAuthToken;
}

export async function apiFetch<T>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }
  headers.set("X-Requested-With", "fetch");
  if (inMemoryAuthToken) {
    headers.set("Authorization", `Bearer ${inMemoryAuthToken}`);
  }

  const response = await fetch(url, {
    ...options,
    headers,
    credentials: "same-origin",
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const errMsg =
      (data as { error?: string }).error ||
      `Request failed with status ${response.status}`;
    throw new Error(errMsg);
  }
  return data as T;
}

export function buildWebSocketUrl(
  path: string,
  params: Record<string, string | number> = {}
): string {
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  const url = new URL(`${protocol}//${window.location.host}${path}`);
  if (inMemoryAuthToken) {
    url.searchParams.set("token", inMemoryAuthToken);
  }
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, String(v));
  }
  return url.toString();
}
