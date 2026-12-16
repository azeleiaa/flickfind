/**
 * Utilitas teks untuk keyword highlighting di sisi klien.
 * Daftar stopword disamakan dengan backend agar kata kunci yang disorot relevan.
 */

export const HIGHLIGHT_STOPWORDS = new Set([
  "yang", "dan", "di", "ke", "dari", "untuk", "dengan", "pada", "dalam",
  "oleh", "sebagai", "itu", "ini", "atau", "juga", "akan", "telah", "sudah",
  "adalah", "sebuah", "para", "sang", "si", "tentang", "secara", "hingga",
  "saat", "ketika", "bagi", "agar", "karena", "bahwa", "tersebut", "seorang",
  "merupakan", "ialah", "tanpa", "serta", "namun", "tetapi", "masih", "lebih",
  "sangat", "banyak", "salah", "sepanjang", "melalui", "bersama", "antara",
  "setelah", "sebelum", "sementara", "sedang", "bisa", "dapat", "harus", "ingin",
  "the", "of", "and", "a", "an", "in", "on", "for", "to", "with", "at",
  "by", "from", "is", "are", "was", "were", "be", "as", "or",
]);

function normalize(text) {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function rawTokens(text) {
  return normalize(text || "").match(/[a-z0-9]+/g) || [];
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Kata kunci yang akan disorot: token kueri tanpa stopword (atau semua token
 * jika kueri hanya berisi stopword), unik, diurutkan dari yang terpanjang.
 */
export function extractHighlightTerms(query) {
  const tokens = rawTokens(query);
  const meaningful = [];
  for (const token of tokens) {
    if (HIGHLIGHT_STOPWORDS.has(token) || token.length < 2) continue;
    if (!meaningful.includes(token)) meaningful.push(token);
  }

  let terms = meaningful;
  if (terms.length === 0) {
    terms = [];
    for (const token of tokens) {
      if (!terms.includes(token)) terms.push(token);
    }
  }

  return {
    terms: [...terms].sort((a, b) => b.length - a.length),
    phrase: meaningful.length > 1 ? meaningful.join(" ") : null,
  };
}

/**
 * Pecah teks menjadi segmen { text, highlight } untuk dirender sebagai <mark>.
 * Frasa utuh diprioritaskan, lalu kata kunci individual (termasuk yang berada
 * di dalam kata berimbuhan, mis. "film" pada "perfilman").
 */
export function buildHighlightSegments(text, query) {
  const source = String(text ?? "");
  if (!source) return [];

  const { terms, phrase } = extractHighlightTerms(query);
  if (terms.length === 0) return [{ text: source, highlight: false }];

  const patterns = [];
  if (phrase) patterns.push(phrase.split(" ").map(escapeRegex).join("\\s+"));
  for (const term of terms) patterns.push(escapeRegex(term));
  // Deduplikasi sambil mempertahankan urutan prioritas.
  const uniquePatterns = patterns.filter((pattern, index) => patterns.indexOf(pattern) === index);

  const splitRegex = new RegExp(`(${uniquePatterns.join("|")})`, "gi");
  const testRegex = new RegExp(`^(?:${uniquePatterns.join("|")})$`, "i");

  return source
    .split(splitRegex)
    .filter((part) => part !== "")
    .map((part) => ({ text: part, highlight: testRegex.test(part) }));
}
