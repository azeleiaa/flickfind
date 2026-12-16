export const MODEL_LABELS = {
  bm25: "BM25",
  tfidf: "TF-IDF",
};

export const DEFAULT_CORPUS_SIZE = 15;

export function modelLabel(model) {
  return MODEL_LABELS[model] || String(model || "").toUpperCase();
}

/** Skor ditampilkan dengan 3 angka desimal (12.845 untuk BM25, 0.842 untuk TF-IDF). */
export function formatScore(score) {
  const value = Number(score);
  if (!Number.isFinite(value)) return "0.000";
  return value.toFixed(3);
}

/** Format waktu eksekusi (ms) agar tetap informatif untuk nilai yang sangat kecil. */
export function formatMs(ms) {
  const value = Number(ms);
  if (!Number.isFinite(value)) return "—";
  if (value < 0.01) return "<0.01";
  if (value < 10) return value.toFixed(2);
  return value.toFixed(1);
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
