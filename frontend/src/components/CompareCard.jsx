import HighlightedText from "./HighlightedText";
import CategoryBadge from "./CategoryBadge";
import { categoryLabel, formatScore, modelLabel } from "../lib/format";

export default function CompareCard({ item, query, model, onOpen, index = 0 }) {
  const isBm25 = model === "bm25";

  const handleKeyDown = (event) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onOpen(item);
    }
  };

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={() => onOpen(item)}
      onKeyDown={handleKeyDown}
      style={{ animationDelay: `${Math.min(index, 8) * 35}ms` }}
      aria-label={`${modelLabel(model)} peringkat ${item.rank}: ${item.title}, kategori ${categoryLabel(item.category)}. Buka sinopsis lengkap.`}
      className="group cursor-pointer bg-light-surface-container-lowest border border-light-on-surface rounded-md p-4 shadow-y2k-sm hover:shadow-y2k hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 focus-visible:ring-offset-light-background transition-all duration-150 ease-state-change flex flex-col gap-1.5 animate-fade-up"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2 min-w-0">
          <span
            className={`shrink-0 mt-0.5 px-2 py-1 rounded-sm font-mono text-mono-sm tabular-nums leading-none ${
              isBm25
                ? "bg-light-primary text-light-on-primary"
                : "bg-light-on-surface text-light-inverse-on-surface"
            }`}
          >
            #{item.rank}
          </span>
          <div className="min-w-0 flex flex-col items-start gap-1">
            <h2 className="font-title text-title-md text-light-on-surface leading-snug text-pretty">
              {item.title}
            </h2>
            <CategoryBadge category={item.category} />
          </div>
        </div>
        <span className="shrink-0 px-2 sm:px-2.5 py-1 rounded-full bg-light-surface-variant text-light-primary border border-light-outline-variant/70 font-mono text-mono-sm tabular-nums whitespace-nowrap">
          Skor: {formatScore(item.score)}
        </span>
      </div>

      <p className="font-body text-body-md text-light-on-surface-variant leading-[1.6] line-clamp-2 text-pretty">
        <HighlightedText text={item.snippet} query={query} />
      </p>
    </article>
  );
}
