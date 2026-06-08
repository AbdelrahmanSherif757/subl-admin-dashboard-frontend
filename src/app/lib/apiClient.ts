import { tokenStore } from "./tokenStore";
import type { ProblemDetails } from "./types";

const BASE_URL: string =
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") ??
  "http://localhost:5000";

/** Error thrown for any non-2xx response, carrying the parsed ProblemDetails. */
export class ApiError extends Error {
  public readonly status: number;
  public readonly problem?: ProblemDetails;

  constructor(status: number, message: string, problem?: ProblemDetails) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.problem = problem;
  }

  /** Flattened, user-friendly message (prefers field validation errors). */
  get displayMessage(): string {
    if (this.problem?.errors) {
      const messages = Object.values(this.problem.errors).flat();
      if (messages.length > 0) {
        return messages.join(" ");
      }
    }
    return this.problem?.detail ?? this.problem?.title ?? this.message;
  }
}

interface RequestOptions {
  /** Query string parameters; undefined/null values are skipped. */
  params?: Record<string, string | number | boolean | null | undefined>;
  signal?: AbortSignal;
}

function buildUrl(path: string, params?: RequestOptions["params"]): string {
  const url = new URL(`${BASE_URL}/${path.replace(/^\//, "")}`);
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  options?: RequestOptions,
): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };

  const token = tokenStore.getAccessToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(buildUrl(path, options?.params), {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal: options?.signal,
  });

  // Session expired / not authenticated — let the app react (e.g. logout).
  if (response.status === 401) {
    tokenStore.clear();
    window.dispatchEvent(new CustomEvent("auth:unauthorized"));
  }

  if (!response.ok) {
    let problem: ProblemDetails | undefined;
    try {
      problem = (await response.json()) as ProblemDetails;
    } catch {
      problem = undefined;
    }
    throw new ApiError(
      response.status,
      problem?.title ?? `Request failed with status ${response.status}`,
      problem,
    );
  }

  // 204 No Content
  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export const api = {
  get: <T>(path: string, options?: RequestOptions) =>
    request<T>("GET", path, undefined, options),
  post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>("POST", path, body, options),
  put: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>("PUT", path, body, options),
  del: <T>(path: string, options?: RequestOptions) =>
    request<T>("DELETE", path, undefined, options),

  /** Downloads a file (e.g. CSV export) as a Blob with the auth header. */
  async getBlob(path: string, options?: RequestOptions): Promise<Blob> {
    const token = tokenStore.getAccessToken();
    const response = await fetch(buildUrl(path, options?.params), {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      signal: options?.signal,
    });
    if (!response.ok) {
      throw new ApiError(response.status, `Download failed (${response.status})`);
    }
    return response.blob();
  },
};
