export default function Footer() {
  return (
    <footer className="bg-light-surface-container-lowest border-t border-light-outline-variant py-gutter-lg">
      <div className="max-w-6xl mx-auto px-4 sm:px-page-margin flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-gutter-md text-center sm:text-left">
        <p className="font-mono text-[10px] leading-4 sm:text-mono-sm text-light-on-surface-variant">
          FLICKFIND IR ENGINE · KORPUS TEKS WIKIPEDIA INDONESIA · BM25 &amp; TF-IDF
        </p>
        <p className="font-mono text-[10px] leading-4 sm:text-mono-sm text-light-on-surface-variant">
          © FLICKFIND IR EDITION
        </p>
      </div>
    </footer>
  );
}
