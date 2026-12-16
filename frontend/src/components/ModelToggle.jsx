const MODELS = [
  { id: "bm25", label: "BM25" },
  { id: "tfidf", label: "TF-IDF" },
];

export default function ModelToggle({ value, onChange, disabled = false }) {
  return (
    <div
      role="group"
      aria-label="Pilih model ranking"
      className="inline-flex w-full md:w-auto items-center p-1 rounded-full bg-light-surface-container-lowest border-2 border-light-on-surface shrink-0 self-start md:self-auto"
    >
      {MODELS.map((model) => {
        const isActive = value === model.id;
        return (
          <button
            key={model.id}
            type="button"
            aria-pressed={isActive}
            disabled={disabled}
            onClick={() => onChange(model.id)}
            className={`flex-1 md:flex-none px-5 sm:px-gutter-md py-1.5 rounded-full font-label text-label-md uppercase whitespace-nowrap transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed ${
              isActive
                ? "bg-light-primary text-light-on-primary"
                : "text-light-on-surface-variant hover:text-light-on-surface"
            }`}
          >
            {model.label}
          </button>
        );
      })}
    </div>
  );
}
