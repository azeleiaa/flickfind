import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown, LoaderCircle, Search } from "lucide-react";
import SearchBar from "../components/SearchBar";
import ModelToggle from "../components/ModelToggle";
import QueryChips from "../components/QueryChips";
import ResultCard from "../components/ResultCard";
import Pagination from "../components/Pagination";
import { SearchResultsSkeleton } from "../components/Skeletons";
import {
  ErrorPanel,
  NoResultsState,
  SearchEmptyState,
} from "../components/StatePanels";
import { fetchHealth, searchMovies } from "../lib/api";
import { DEFAULT_TOP_K, SAMPLE_QUERIES, TOP_K_OPTIONS } from "../lib/constants";
import {
  DEFAULT_CORPUS_SIZE,
  categoryLabel,
  formatSeconds,
  modelLabel,
} from "../lib/format";

export default function SearchPage({ onOpenResult }) {
  const [inputValue, setInputValue] = useState("");
  const [inputError, setInputError] = useState("");
  const [model, setModel] = useState("bm25");
  const [topK, setTopK] = useState(DEFAULT_TOP_K);
  const [category, setCategory] = useState("all");
  const [status, setStatus] = useState("idle"); // idle | loading | success | error
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  // { query, model, page, topK, category }
  const [lastRequest, setLastRequest] = useState(null);
  const [engineInfo, setEngineInfo] = useState(null);

  const abortRef = useRef(null);
  const requestSeqRef = useRef(0);
  const shouldScrollRef = useRef(false);
  const resultsAnchorRef = useRef(null);

  useEffect(
    () => () => {
      abortRef.current?.abort();
    },
    []
  );

  // Ambil info korpus, kategori, dan parameter model dari backend untuk
  // status bar, filter kategori, dan keterangan dataset/model ranking.
  useEffect(() => {
    const controller = new AbortController();
    fetchHealth({ signal: controller.signal })
      .then((info) => {
        setEngineInfo(info);
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const runSearch = useCallback(
    async ({
      query,
      model: nextModel,
      page = 1,
      topK: nextTopK = DEFAULT_TOP_K,
      category: nextCategory = "all",
      scroll = true,
    }) => {
      const trimmed = String(query || "").trim();
      if (!trimmed) return;

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      const sequence = requestSeqRef.current + 1;
      requestSeqRef.current = sequence;

      shouldScrollRef.current = scroll;
      setLastRequest({
        query: trimmed,
        model: nextModel,
        page,
        topK: nextTopK,
        category: nextCategory,
      });
      setStatus("loading");
      setError(null);

      try {
        const response = await searchMovies({
          query: trimmed,
          model: nextModel,
          page,
          topK: nextTopK,
          category: nextCategory,
          signal: controller.signal,
        });
        if (sequence !== requestSeqRef.current) return;
        setData(response);
        setModel(nextModel);
        setStatus("success");
      } catch (err) {
        if (err?.name === "AbortError" || sequence !== requestSeqRef.current) return;
        setError(err);
        setStatus("error");
      }
    },
    []
  );

  // Gulir ke area hasil saat pencarian/halaman baru dimulai.
  useEffect(() => {
    if (!shouldScrollRef.current) return;
    if (status !== "loading" && status !== "success" && status !== "error") return;
    shouldScrollRef.current = false;
    const anchor = resultsAnchorRef.current;
    if (!anchor) return;
    const frame = window.requestAnimationFrame(() => {
      anchor.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [status, lastRequest]);

  const handleInputChange = (value) => {
    setInputValue(value);
    if (inputError) setInputError("");
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const query = inputValue.trim();
    if (!query) {
      setInputError("Masukkan kata kunci pencarian terlebih dahulu, misalnya “laskar pelangi”.");
      document.getElementById("ir-search-input")?.focus();
      return;
    }
    setInputError("");
    runSearch({ query, model, page: 1, topK, category });
  };

  const handleChipSelect = (query) => {
    setInputValue(query);
    setInputError("");
    runSearch({ query, model, page: 1, topK, category });
  };

  const handleModelChange = (nextModel) => {
    if (nextModel === model) return;
    setModel(nextModel);
    if (lastRequest) {
      runSearch({
        query: lastRequest.query,
        model: nextModel,
        page: 1,
        topK,
        category,
      });
    }
  };

  const handleTopKChange = (nextTopK) => {
    if (nextTopK === topK) return;
    setTopK(nextTopK);
    if (lastRequest) {
      runSearch({
        query: lastRequest.query,
        model,
        page: 1,
        topK: nextTopK,
        category,
      });
    }
  };

  const handleCategoryChange = (nextCategory) => {
    if (nextCategory === category) return;
    setCategory(nextCategory);
    if (lastRequest) {
      runSearch({
        query: lastRequest.query,
        model,
        page: 1,
        topK,
        category: nextCategory,
      });
    }
  };

  const handlePageChange = (nextPage) => {
    if (!lastRequest || status === "loading") return;
    runSearch({ query: lastRequest.query, model, page: nextPage, topK, category });
  };

  const handleRetry = () => {
    if (lastRequest) {
      runSearch({
        query: lastRequest.query,
        model: lastRequest.model || model,
        page: lastRequest.page || 1,
        topK: lastRequest.topK || topK,
        category: lastRequest.category || category,
        scroll: false,
      });
      return;
    }
    const query = inputValue.trim();
    if (query) runSearch({ query, model, page: 1, topK, category });
  };

  const handleReset = () => {
    abortRef.current?.abort();
    requestSeqRef.current += 1;
    shouldScrollRef.current = false;
    setInputValue("");
    setInputError("");
    setData(null);
    setError(null);
    setLastRequest(null);
    setStatus("idle");
    window.requestAnimationFrame(() => {
      document.getElementById("ir-search-input")?.focus({ preventScroll: true });
    });
  };

  const corpusSize = Number(data?.corpus_size || engineInfo?.corpus_size || DEFAULT_CORPUS_SIZE);
  const categories = engineInfo?.categories || [];

  let statusText;
  if (status === "idle") {
    statusText = `Siap menelusuri korpus menggunakan model ${modelLabel(model)}`;
  } else if (status === "loading" && lastRequest) {
    statusText = `Mencari “${lastRequest.query}” menggunakan model ${modelLabel(lastRequest.model)}…`;
  } else if (status === "error" && lastRequest) {
    statusText = `Gagal memuat hasil untuk “${lastRequest.query}” menggunakan model ${modelLabel(lastRequest.model)}`;
  } else if (status === "success" && data) {
    const label = modelLabel(data.model);
    const elapsedSeconds = formatSeconds(data.execution_time_ms);
    const filterSuffix = data.category
      ? ` · filter kategori ${categoryLabel(data.category)}`
      : "";
    const total = Number(data.total_results || 0).toLocaleString("id-ID");
    if (data.total_results === 0) {
      statusText = `Tidak ada hasil untuk “${data.query}” menggunakan model ${label}${filterSuffix} (${elapsedSeconds} detik)`;
    } else if ((data.total_pages || 0) > 1) {
      const firstRank = data.results[0]?.rank ?? 1;
      const lastRank = data.results[data.results.length - 1]?.rank ?? firstRank;
      statusText = `Menampilkan peringkat ${firstRank}–${lastRank} dari ${total} hasil menggunakan model ${label}${filterSuffix} (${elapsedSeconds} detik)`;
    } else {
      statusText = `Menampilkan ${total} hasil teratas menggunakan model ${label}${filterSuffix} (${elapsedSeconds} detik)`;
    }
  } else {
    statusText = `Siap menelusuri korpus menggunakan model ${modelLabel(model)}`;
  }

  return (
    <>
      {/* Panel pencarian, toggle model, top-k, dan filter kategori */}
      <section
        aria-label="Panel pencarian"
        className="bg-light-surface-container-low/95 backdrop-blur-sm border-b border-light-outline-variant lg:sticky lg:top-[65px] z-20"
      >
        <div className="max-w-4xl mx-auto px-4 sm:px-page-margin py-5 sm:py-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex flex-col md:flex-row items-stretch md:items-center gap-gutter-md">
            <SearchBar
              id="ir-search-input"
              value={inputValue}
              onChange={handleInputChange}
              onSubmit={handleSubmit}
              loading={status === "loading"}
              icon={Search}
              error={inputError}
              errorId="ir-search-input-error"
            />
            <ModelToggle value={model} onChange={handleModelChange} />
          </div>

          <QueryChips
            items={SAMPLE_QUERIES}
            onSelect={handleChipSelect}
            activeQuery={status === "idle" ? "" : lastRequest?.query || ""}
          />

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5">
            <div className="flex items-center gap-2.5">
              <span
                id="top-k-label"
                className="font-mono text-mono-sm text-light-on-surface-variant whitespace-nowrap"
              >
                TOP-K:
              </span>
              <div
                role="group"
                aria-labelledby="top-k-label"
                className="inline-flex items-center p-1 rounded-full bg-light-surface-container-lowest border border-light-outline-variant"
              >
                {TOP_K_OPTIONS.map((option) => {
                  const isActive = topK === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => handleTopKChange(option)}
                      className={`min-w-[40px] px-3 py-1.5 rounded-full font-mono text-mono-sm tabular-nums transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 ${
                        isActive
                          ? "bg-light-on-surface text-light-inverse-on-surface font-semibold"
                          : "text-light-on-surface-variant hover:text-light-on-surface"
                      }`}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <label
                htmlFor="ir-category-filter"
                className="font-mono text-mono-sm text-light-on-surface-variant whitespace-nowrap"
              >
                KATEGORI:
              </label>
              <div className="relative">
                <select
                  id="ir-category-filter"
                  value={category}
                  onChange={(event) => handleCategoryChange(event.target.value)}
                  className="appearance-none cursor-pointer pl-3.5 pr-9 py-2 rounded-full border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-md uppercase text-light-on-surface hover:border-light-primary focus:border-light-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 transition-colors duration-state-change ease-state-change"
                >
                  <option value="all">Semua kategori</option>
                  {categories.map((item) => (
                    <option key={item.name} value={item.name}>
                      {categoryLabel(item.name)} ({Number(item.count).toLocaleString("id-ID")})
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={14}
                  strokeWidth={2.4}
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-light-primary"
                  aria-hidden="true"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Hasil pencarian */}
      <main className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-page-margin py-gutter-xl">
        <div
          ref={resultsAnchorRef}
          className="scroll-mt-[112px] lg:scroll-mt-[286px] flex flex-col gap-gutter-lg"
        >
          {/* Status bar */}
          <div className="flex flex-wrap items-center justify-between gap-x-gutter-md gap-y-1 border-b border-light-outline-variant pb-gutter-sm">
            <p
              className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums"
              aria-live="polite"
            >
              {status === "loading" ? (
                <span className="inline-flex items-start gap-1.5">
                  <LoaderCircle
                    className="animate-spin text-light-primary shrink-0 mt-0.5"
                    size={13}
                    strokeWidth={2.5}
                    aria-hidden="true"
                  />
                  <span>{statusText}</span>
                </span>
              ) : (
                statusText
              )}
            </p>
            <span className="font-mono text-mono-sm text-light-primary whitespace-nowrap">
              KORPUS: {corpusSize.toLocaleString("id-ID")} DOKUMEN
            </span>
          </div>

          {status === "success" && data?.corrections?.length > 0 ? (
            <div
              role="status"
              className="rounded-md border border-light-secondary-container bg-light-surface-container-low px-4 py-3 font-body-md text-body-md text-light-on-surface"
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

          {status === "idle" ? <SearchEmptyState engineInfo={engineInfo} /> : null}

          {status === "loading" ? <SearchResultsSkeleton count={4} /> : null}

          {status === "error" ? <ErrorPanel error={error} onRetry={handleRetry} /> : null}

          {status === "success" && data && data.total_results === 0 ? (
            <NoResultsState
              query={lastRequest?.query || data.query}
              model={data.model}
              category={data.category}
              onSelectQuery={handleChipSelect}
              onReset={handleReset}
            />
          ) : null}

          {status === "success" && data && data.total_results > 0 ? (
            <>
              <section
                aria-label="Daftar hasil pencarian"
                className="flex flex-col gap-gutter-md"
              >
                {data.results.map((result, index) => (
                  <ResultCard
                    key={result.id}
                    result={result}
                    query={data.corrected_query || data.query || lastRequest?.query || ""}
                    model={data.model}
                    index={index}
                    onOpen={(item) =>
                      onOpenResult(
                        item,
                        data.model,
                        data.corrected_query || data.query || lastRequest?.query || ""
                      )
                    }
                  />
                ))}
              </section>

              <Pagination
                page={data.page}
                totalPages={data.total_pages}
                onChange={handlePageChange}
                disabled={status === "loading"}
              />
            </>
          ) : null}
        </div>
      </main>
    </>
  );
}
