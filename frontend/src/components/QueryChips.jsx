export default function QueryChips({
  label = "CONTOH KUERI:",
  items,
  onSelect,
  activeQuery = "",
  disabled = false,
}) {
  return (
    <div
      className="flex flex-wrap items-center gap-x-2 gap-y-2"
      aria-label="Contoh kueri pencarian"
    >
      <span className="font-mono text-mono-sm text-light-on-surface-variant mr-1">
        {label}
      </span>
      {items.map((query) => {
        const isActive = query.toLowerCase() === activeQuery.trim().toLowerCase();
        return (
          <button
            key={query}
            type="button"
            disabled={disabled}
            onClick={() => onSelect(query)}
            className={`inline-flex items-center px-3.5 sm:px-gutter-md py-1.5 rounded-full border font-body text-[13px] sm:text-body-md leading-5 transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${
              isActive
                ? "border-light-primary bg-light-surface-container-low text-light-primary"
                : "border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:border-light-primary hover:text-light-primary"
            }`}
          >
            {query}
          </button>
        );
      })}
    </div>
  );
}
