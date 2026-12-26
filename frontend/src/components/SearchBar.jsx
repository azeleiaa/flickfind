import { LoaderCircle, Search } from "lucide-react";

export default function SearchBar({
  id,
  value,
  onChange,
  onSubmit,
  loading = false,
  placeholder = "Cari judul film, sutradara, sinopsis, atau topik...",
  ariaLabel = "Masukkan kueri pencarian film",
  icon: Icon = Search,
  error = "",
  errorId,
}) {
  return (
    <div className="flex-1 min-w-0">
      <form
        role="search"
        onSubmit={onSubmit}
        className={`flex items-center gap-2 bg-light-surface-container-lowest border-2 rounded-full p-1 pl-3.5 sm:pl-gutter-md shadow-y2k focus-within:ring-2 focus-within:ring-accent/35 transition-shadow ${
          error ? "border-light-primary" : "border-light-on-surface"
        }`}
      >
        <Icon
          className="text-light-primary shrink-0"
          size={20}
          strokeWidth={2.2}
          aria-hidden="true"
        />
        <input
          id={id}
          type="search"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          aria-label={ariaLabel}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={error && errorId ? errorId : undefined}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck="false"
          enterKeyHint="search"
          className="min-w-0 flex-1 bg-transparent border-0 p-0 text-base sm:text-body-lg text-light-on-surface placeholder:text-light-on-surface-variant/65 focus:outline-none focus:ring-0"
        />
        <button
          type="submit"
          disabled={loading}
          className="shrink-0 inline-flex items-center justify-center gap-1.5 px-4 sm:px-gutter-lg py-2.5 rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-70 disabled:cursor-wait transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2"
        >
          {loading ? (
            <LoaderCircle className="animate-spin" size={14} strokeWidth={2.5} aria-hidden="true" />
          ) : null}
          <span className="font-label text-label-md uppercase">Cari</span>
        </button>
      </form>
      {error ? (
        <p
          id={errorId}
          role="alert"
          className="mt-2 pl-4 font-body text-[13px] leading-5 font-medium text-light-primary"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
