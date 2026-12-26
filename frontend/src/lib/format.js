export const MODEL_LABELS = {
  bm25: "BM25",
  tfidf: "TF-IDF",
};

export const DEFAULT_CORPUS_SIZE = 20279;

export function modelLabel(model) {
  return MODEL_LABELS[model] || String(model || "").toUpperCase();
}

/** Skor ditampilkan dengan 3 angka desimal (20.882 untuk BM25, 0.552 untuk TF-IDF). */
export function formatScore(score) {
  const value = Number(score);
  if (!Number.isFinite(value)) return "0.000";
  return value.toFixed(3);
}

/**
 * Waktu pencarian ditampilkan dalam detik (requirement Peran C), mis. 25.3 ms -> "0.025".
 * Nilai di bawah 1 ms ditampilkan "<0.001" agar tidak terbaca nol.
 */
export function formatSeconds(ms) {
  const value = Number(ms);
  if (!Number.isFinite(value)) return "—";
  const seconds = value / 1000;
  if (seconds > 0 && seconds < 0.001) return "<0.001";
  return seconds.toFixed(3);
}

/** Label kategori dari data: "film" -> "Film", "musik" -> "Musik". */
export function categoryLabel(category) {
  const value = String(category || "").trim();
  if (!value) return "Lainnya";
  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
}

export function formatMetric(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return "0.000";
  return number.toFixed(3);
}

export function formatDelta(deltaPercent, label) {
  const value = Number(deltaPercent);
  const sign = Number.isFinite(value) && value > 0 ? "+" : "";
  const formatted = Number.isFinite(value) ? value.toFixed(1) : "0.0";
  return `${sign}${formatted}% ${label || ""}`.trim();
}
