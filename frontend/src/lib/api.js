/**
 * Klien API FlickFind IR.
 * Base URL dapat diubah lewat environment variable VITE_API_BASE_URL.
 */

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8000"
).replace(/\/+$/, "");

const REQUEST_TIMEOUT_MS = 12000;

export class ApiError extends Error {
  constructor(message, { status = 0, isNetworkError = false, isTimeout = false } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.isNetworkError = isNetworkError;
    this.isTimeout = isTimeout;
  }
}

function extractDetail(payload, fallback) {
  if (!payload) return fallback;
  const { detail } = payload;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((item) => (typeof item === "string" ? item : item?.msg || ""))
      .filter(Boolean)
      .join("; ");
  }
  return fallback;
}

async function request(path, { signal } = {}) {
  const controller = new AbortController();
  let timedOut = false;

  const timeoutId = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, REQUEST_TIMEOUT_MS);

  const handleExternalAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener("abort", handleExternalAbort, { once: true });
  }

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });

    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    if (!response.ok) {
      const message = extractDetail(
        payload,
        `Permintaan gagal dengan kode ${response.status}.`
      );
      throw new ApiError(message, { status: response.status });
    }

    if (payload === null) {
      throw new ApiError("Respons dari server tidak dapat dibaca.", {
        status: response.status,
      });
    }

    return payload;
  } catch (error) {
    if (error instanceof ApiError) throw error;

    // Dibatalkan oleh pemanggil (mis. kueri baru saat permintaan lama berjalan).
    if (signal?.aborted) {
      const abortError = new Error("Permintaan dibatalkan.");
      abortError.name = "AbortError";
      throw abortError;
    }

    if (timedOut) {
      throw new ApiError(
        "Waktu permintaan habis. Server backend tidak merespons tepat waktu.",
        { isNetworkError: true, isTimeout: true }
      );
    }

    // fetch melempar TypeError ketika backend mati / tidak dapat dijangkau.
    throw new ApiError(
      `Tidak dapat terhubung ke backend di ${API_BASE_URL}. Pastikan server FastAPI sudah berjalan.`,
      { isNetworkError: true }
    );
  } finally {
    window.clearTimeout(timeoutId);
    if (signal) signal.removeEventListener("abort", handleExternalAbort);
  }
}

export async function searchMovies({
  query,
  model = "bm25",
  page = 1,
  topK = 10,
  category = "",
  signal,
}) {
  const params = new URLSearchParams({
    q: query,
    model,
    top_k: String(topK),
    page: String(page),
  });
  const filter = String(category || "").trim().toLowerCase();
  if (filter && filter !== "all") params.set("category", filter);
  return request(`/api/search?${params.toString()}`, { signal });
}

export async function fetchDocument(id, { signal } = {}) {
  return request(`/api/document/${encodeURIComponent(id)}`, { signal });
}

export async function compareModels({ query, topK = 10, signal }) {
  const params = new URLSearchParams({
    q: query,
    top_k: String(topK),
  });
  return request(`/api/compare?${params.toString()}`, { signal });
}

export async function fetchEvaluation({ signal } = {}) {
  return request("/api/evaluation", { signal });
}

export async function fetchHealth({ signal } = {}) {
  return request("/api/health", { signal });
}
