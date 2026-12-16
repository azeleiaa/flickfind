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
}) {
  return (
    <form
      role="search"
      onSubmit={onSubmit}
      className="flex-1 min-w-0 flex items-center gap-2 bg-light-surface-container-lowest border-2 border-light-on-surface rounded-full p-1 pl-3.5 sm:pl-gutter-md shadow-y2k focus-within:ring-2 focus-within:ring-accent/35 transition-shadow"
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
  );
}
