import { categoryLabel } from "../lib/format";

/** Label kategori dokumen (Film/Musik) yang tampil di kartu hasil, perbandingan, dan modal. */
export default function CategoryBadge({ category, className = "" }) {
  return (
    <span
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm border border-light-outline-variant bg-light-surface-container-low font-mono text-[10px] leading-4 uppercase tracking-[0.05em] text-light-on-surface-variant whitespace-nowrap ${className}`}
    >
      Kategori: <span className="font-semibold text-light-on-surface">{categoryLabel(category)}</span>
    </span>
  );
}
