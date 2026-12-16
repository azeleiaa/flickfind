import { ChevronLeft, ChevronRight } from "lucide-react";

function getPageItems(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1);

  const pages = new Set([1, total, current - 1, current, current + 1]);
  if (current <= 3) [2, 3, 4].forEach((page) => pages.add(page));
  if (current >= total - 2) [total - 3, total - 2, total - 1].forEach((page) => pages.add(page));

  const sorted = [...pages].filter((page) => page >= 1 && page <= total).sort((a, b) => a - b);
  const items = [];
  let previous = 0;
  for (const page of sorted) {
    if (previous && page - previous > 1) items.push(`ellipsis-${previous}`);
    items.push(page);
    previous = page;
  }
  return items;
}

export default function Pagination({ page, totalPages, onChange, disabled = false }) {
  if (!totalPages || totalPages <= 1) return null;
  const pageItems = getPageItems(page, totalPages);

  const baseButton =
    "inline-flex items-center justify-center min-w-[38px] px-3.5 py-2 rounded border font-mono text-mono-sm tabular-nums transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50";
  const inactive =
    "bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant hover:border-light-primary hover:text-light-primary";
  const navButton =
    "inline-flex items-center gap-1 px-3.5 py-2 rounded bg-light-surface-container-lowest text-light-primary border border-light-outline-variant hover:border-light-primary font-label text-label-md uppercase transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50";

  return (
    <nav
      aria-label="Paginasi hasil"
      className="flex flex-wrap items-center justify-center gap-gutter-sm pt-gutter-sm sm:pt-gutter-md"
    >
      {page > 1 ? (
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange(page - 1)}
          className={navButton}
          aria-label="Halaman sebelumnya"
        >
          <ChevronLeft size={15} strokeWidth={2.4} aria-hidden="true" />
          Sebelumnya
        </button>
      ) : null}

      {pageItems.map((item) =>
        typeof item === "number" ? (
          <button
            key={item}
            type="button"
            disabled={disabled}
            onClick={() => {
              if (item !== page) onChange(item);
            }}
            aria-label={`Halaman ${item}`}
            aria-current={item === page ? "page" : undefined}
            className={`${baseButton} ${
              item === page
                ? "bg-light-primary text-light-on-primary border-light-on-surface"
                : inactive
            }`}
          >
            {item}
          </button>
        ) : (
          <span
            key={item}
            className="px-1 font-mono text-mono-sm text-light-on-surface-variant select-none"
            aria-hidden="true"
          >
            …
          </span>
        )
      )}

      {page < totalPages ? (
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange(page + 1)}
          className={navButton}
          aria-label="Halaman berikutnya"
        >
          Berikutnya
          <ChevronRight size={15} strokeWidth={2.4} aria-hidden="true" />
        </button>
      ) : null}
    </nav>
  );
}
