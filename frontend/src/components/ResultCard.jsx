import HighlightedText from "./HighlightedText";
import CategoryBadge from "./CategoryBadge";
import { categoryLabel, formatScore, modelLabel } from "../lib/format";

export default function ResultCard({ result, query, model, onOpen, index = 0 }) {
  const open = () => onOpen(result);

  const handleKeyDown = (event) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      open();
    }
  };

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={open}
      onKeyDown={handleKeyDown}
      aria-label={`Buka sinopsis lengkap ${result.title}, kategori ${categoryLabel(result.category)}, peringkat ${result.rank}, model ${modelLabel(model)}`}
      style={{ animationDelay: `${Math.min(index, 8) * 35}ms` }}
      className="group cursor-pointer bg-light-surface-container-lowest border border-light-on-surface rounded-md p-5 sm:p-gutter-lg shadow-y2k hover:shadow-y2k-hover hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 focus-visible:ring-offset-light-background transition-all duration-150 ease-state-change flex flex-col gap-gutter-sm animate-fade-up"
    >
      <header className="flex items-start justify-between gap-2.5 sm:gap-gutter-md">
        <div className="flex items-start gap-2 sm:gap-gutter-sm min-w-0">
          <span className="shrink-0 mt-0.5 px-2 py-1 rounded-sm bg-light-on-surface text-light-inverse-on-surface font-mono text-mono-sm tabular-nums leading-none">
            #{result.rank}
          </span>
          <div className="min-w-0 flex flex-col items-start gap-1.5">
            <h2 className="font-title text-[17px] leading-snug sm:text-title-lg text-light-on-surface text-pretty">
              {result.title}
            </h2>
            <CategoryBadge category={result.category} />
          </div>
        </div>
        <span className="shrink-0 px-2.5 sm:px-gutter-md py-1 rounded-full bg-light-surface-variant text-light-primary border border-light-outline-variant font-mono text-mono-sm tabular-nums whitespace-nowrap">
          Skor: {formatScore(result.score)}
        </span>
      </header>

      <p className="font-body text-body-md text-light-on-surface-variant text-pretty line-clamp-3 leading-[1.65]">
        <HighlightedText text={result.snippet} query={query} />
      </p>

      <footer className="flex flex-wrap items-center justify-between gap-x-gutter-md gap-y-1.5 pt-2 mt-0.5 border-t border-light-surface-container-high">
        <span className="font-mono text-mono-sm text-light-on-surface-variant">
          Sumber: {result.source}
        </span>
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            open();
          }}
          className="font-label text-label-md text-light-primary hover:underline uppercase inline-flex items-center gap-1 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2"
          aria-label={`Baca selengkapnya tentang ${result.title}`}
        >
          Baca Selengkapnya <span aria-hidden="true">→</span>
        </button>
      </footer>
    </article>
  );
}
