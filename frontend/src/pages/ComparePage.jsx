import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeftRight } from "lucide-react";
import SearchBar from "../components/SearchBar";
import CompareCard from "../components/CompareCard";
import { CompareEmptyState, ErrorPanel } from "../components/StatePanels";
import { CompareSkeleton } from "../components/Skeletons";
import { compareModels } from "../lib/api";
import { formatSeconds } from "../lib/format";

function RankColumn({
  ariaLabel,
  heading,
  headingLevel = "h2",
  tone,
  elapsedMs,
  items,
  query,
  model,
  onOpenResult,
  className = "",
}) {
  const isBm25 = tone === "bm25";
  const Heading = headingLevel;
  const accentText = isBm25 ? "text-light-primary" : "text-light-on-surface";
  const accentBorder = isBm25 ? "border-light-primary" : "border-light-on-surface";
  const sampleEmpty = items.length === 0;

  return (
    <section aria-label={ariaLabel} className={`flex flex-col gap-gutter-md ${className}`}>
      <header
        className={`flex items-center justify-between gap-3 border-b-2 ${accentBorder} pb-gutter-sm`}
      >
        <Heading
          className={`font-headline text-[17px] leading-6 sm:text-headline-md ${accentText} uppercase`}
        >
          {heading}
        </Heading>
        <span
          className={`font-mono text-mono-sm tabular-nums whitespace-nowrap ${
            isBm25 ? "text-light-primary" : "text-light-on-surface-variant"
          }`}
        >
          {formatSeconds(elapsedMs)} DETIK
        </span>
      </header>

      {sampleEmpty ? (
        <div className="rounded-md border border-dashed border-light-outline-variant bg-light-surface-container-low px-5 py-8 text-center">
          <p className="font-headline text-[13px] uppercase text-light-on-surface">
            Tidak ada hasil
          </p>
          <p className="mt-1.5 font-body text-body-md text-light-on-surface-variant text-pretty">
            Model ini tidak menemukan dokumen yang cocok untuk{" "}
            <span className="font-semibold text-light-on-surface">“{query}”</span>.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-gutter-sm">
          {items.map((item, index) => (
            <CompareCard
              key={`${model}-${item.id}`}
              item={item}
              query={query}
              model={model}
              index={index}
              onOpen={(selected) => onOpenResult(selected, model, query)}
            />
          ))}
        </div>
      )}
    </section>
  );
}

export default function ComparePage({ onOpenResult }) {
  const [inputValue, setInputValue] = useState("");
  const [inputError, setInputError] = useState("");
  const [status, setStatus] = useState("idle"); // idle | loading | success | error
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [submittedQuery, setSubmittedQuery] = useState("");

  const abortRef = useRef(null);
  const sequenceRef = useRef(0);

  useEffect(
    () => () => {
      abortRef.current?.abort();
    },
    []
  );

  const runCompare = useCallback(async (query) => {
    const trimmed = String(query || "").trim();
    if (!trimmed) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const sequence = sequenceRef.current + 1;
    sequenceRef.current = sequence;

    setSubmittedQuery(trimmed);
    setStatus("loading");
    setError(null);

    try {
      const response = await compareModels({ query: trimmed, topK: 10, signal: controller.signal });
      if (sequence !== sequenceRef.current) return;
      setData(response);
      setStatus("success");
    } catch (err) {
      if (err?.name === "AbortError" || sequence !== sequenceRef.current) return;
      setError(err);
      setStatus("error");
    }
  }, []);

  const handleInputChange = (value) => {
    setInputValue(value);
    if (inputError) setInputError("");
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const query = inputValue.trim();
    if (!query) {
      setInputError("Masukkan kata kunci terlebih dahulu, misalnya “laskar pelangi”.");
      document.getElementById("compare-search-input")?.focus();
      return;
    }
    setInputError("");
    runCompare(query);
  };

  const handleSample = (query) => {
    setInputValue(query);
    setInputError("");
    runCompare(query);
  };

  const handleRetry = () => {
    if (submittedQuery) runCompare(submittedQuery);
    else if (inputValue.trim()) runCompare(inputValue.trim());
  };

  return (
    <>
      {/* Shared top search bar */}
      <section
        aria-label="Pencarian perbandingan"
        className="bg-light-surface-container-low/95 border-b border-light-outline-variant"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-page-margin py-5 sm:py-gutter-lg flex flex-col gap-gutter-sm">
          <div className="w-full max-w-3xl">
            <SearchBar
              id="compare-search-input"
              value={inputValue}
              onChange={handleInputChange}
              onSubmit={handleSubmit}
              loading={status === "loading"}
              placeholder="Cari topik untuk dibandingkan..."
              ariaLabel="Masukkan kueri untuk membandingkan TF-IDF dan BM25"
              icon={ArrowLeftRight}
              error={inputError}
              errorId="compare-search-input-error"
            />
          </div>
          <p className="font-mono text-[11px] leading-4 sm:text-mono-sm text-light-on-surface-variant">
            PERBANDINGAN PERINGKAT SIDE-BY-SIDE · KUALITAS SNIPPET &amp; SKOR RELEVANSI
          </p>
        </div>
      </section>

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-page-margin py-gutter-xl">
        {status === "idle" ? (
          <div className="grid grid-cols-1 lg:grid-cols-2">
            <CompareEmptyState onSelectQuery={handleSample} />
          </div>
        ) : null}

        {status === "loading" ? <CompareSkeleton /> : null}

        {status === "error" ? (
          <div className="max-w-3xl mx-auto">
            <ErrorPanel error={error} onRetry={handleRetry} />
          </div>
        ) : null}

        {status === "success" && data ? (
          <>
            {data?.corrections?.length > 0 ? (
              <div
                role="status"
                className="max-w-3xl mx-auto mb-gutter-lg rounded-md border border-light-secondary-container bg-light-surface-container-low px-4 py-3 font-body-md text-body-md text-light-on-surface"
              >
                <span className="font-semibold">
                  Maksud Anda: “{data.corrected_query}”?
                </span>{" "}
                Menampilkan hasil untuk kueri yang dikoreksi otomatis:{" "}
                {data.corrections.map((item, index) => (
                  <span key={`${item.from}-${item.to}`}>
                    {index > 0 ? ", " : ""}
                    <span className="font-mono text-mono-sm">{item.from}</span>
                    {" → "}
                    <span className="font-mono text-mono-sm font-semibold text-light-primary">
                      {item.to}
                    </span>
                  </span>
                ))}
              </div>
            ) : null}
            <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-light-outline-variant">
              <RankColumn
                ariaLabel="Hasil ranking TF-IDF"
                heading="Hasil Ranking: TF-IDF"
                headingLevel="h1"
                tone="tfidf"
                elapsedMs={data.execution_time_ms?.tfidf}
                items={data.tfidf || []}
                query={data.corrected_query || data.query}
                model="tfidf"
                onOpenResult={onOpenResult}
                className="pb-8 lg:pb-0 lg:pr-gutter-xl"
              />

              <RankColumn
                ariaLabel="Hasil ranking BM25"
                heading="Hasil Ranking: BM25"
                tone="bm25"
                elapsedMs={data.execution_time_ms?.bm25}
                items={data.bm25 || []}
                query={data.corrected_query || data.query}
                model="bm25"
                onOpenResult={onOpenResult}
                className="pt-8 lg:pt-0 lg:pl-gutter-xl"
              />
            </div>
          </>
        ) : null}
      </main>
    </>
  );
}
