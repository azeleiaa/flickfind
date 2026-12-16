import { useCallback, useEffect, useRef, useState } from "react";
import { LoaderCircle, Search } from "lucide-react";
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
import { searchMovies } from "../lib/api";
import { SAMPLE_QUERIES } from "../lib/constants";
import { DEFAULT_CORPUS_SIZE, formatMs, modelLabel } from "../lib/format";

export default function SearchPage({ onOpenResult }) {
  const [inputValue, setInputValue] = useState("");
  const [model, setModel] = useState("bm25");
  const [status, setStatus] = useState("idle"); // idle | loading | success | error
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [lastRequest, setLastRequest] = useState(null); // { query, model, page }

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

  const runSearch = useCallback(async ({ query, model: nextModel, page = 1, scroll = true }) => {
    const trimmed = String(query || "").trim();
    if (!trimmed) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const sequence = requestSeqRef.current + 1;
    requestSeqRef.current = sequence;

    shouldScrollRef.current = scroll;
    setLastRequest({ query: trimmed, model: nextModel, page });
    setStatus("loading");
    setError(null);

    try {
      const response = await searchMovies({
        query: trimmed,
        model: nextModel,
        page,
        topK: 10,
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
  }, []);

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

  const handleSubmit = (event) => {
    event.preventDefault();
    const query = inputValue.trim();
    if (!query) {
      event.currentTarget.querySelector("input")?.focus();
      return;
    }
    runSearch({ query, model, page: 1 });
  };

  const handleChipSelect = (query) => {
    setInputValue(query);
    runSearch({ query, model, page: 1 });
  };

  const handleModelChange = (nextModel) => {
    if (nextModel === model) return;
    setModel(nextModel);
    if (lastRequest) {
      runSearch({ query: lastRequest.query, model: nextModel, page: 1 });
    }
  };

  const handlePageChange = (nextPage) => {
    if (!lastRequest || status === "loading") return;
    runSearch({ query: lastRequest.query, model, page: nextPage });
  };

  const handleRetry = () => {
    if (lastRequest) {
      runSearch({
        query: lastRequest.query,
        model: lastRequest.model || model,
        page: lastRequest.page || 1,
        scroll: false,
      });
      return;
    }
    const query = inputValue.trim();
    if (query) runSearch({ query, model, page: 1 });
  };

  const handleReset = () => {
    abortRef.current?.abort();
    requestSeqRef.current += 1;
    shouldScrollRef.current = false;
    setInputValue("");
    setData(null);
    setError(null);
    setLastRequest(null);
    setStatus("idle");
    window.requestAnimationFrame(() => {
      document.getElementById("ir-search-input")?.focus({ preventScroll: true });
    });
  };

  const corpusSize = data?.corpus_size || DEFAULT_CORPUS_SIZE;

  let statusText;
  if (status === "idle") {
    statusText = `Siap menelusuri korpus menggunakan model ${modelLabel(model)}`;
  } else if (status === "loading" && lastRequest) {
    statusText = `Mencari “${lastRequest.query}” menggunakan model ${modelLabel(lastRequest.model)}…`;
  } else if (status === "error" && lastRequest) {
    statusText = `Gagal memuat hasil untuk “${lastRequest.query}” menggunakan model ${modelLabel(lastRequest.model)}`;
  } else if (status === "success" && data) {
    const label = modelLabel(data.model);
    const ms = formatMs(data.execution_time_ms);
    if (data.total_results === 0) {
      statusText = `Tidak ada hasil untuk “${data.query}” menggunakan model ${label} (${ms} ms)`;
    } else if ((data.total_pages || 0) > 1) {
      const firstRank = data.results[0]?.rank ?? 1;
      const lastRank = data.results[data.results.length - 1]?.rank ?? firstRank;
      statusText = `Menampilkan peringkat ${firstRank}–${lastRank} dari ${data.total_results} hasil menggunakan model ${label} (${ms} ms)`;
    } else {
      statusText = `Menampilkan ${data.total_results} hasil teratas menggunakan model ${label} (${ms} ms)`;
    }
  } else {
    statusText = `Siap menelusuri korpus menggunakan model ${modelLabel(model)}`;
  }

  return (
    <>
      {/* Panel pencarian & toggle model */}
      <section
        aria-label="Panel pencarian"
        className="bg-light-surface-container-low/95 backdrop-blur-sm border-b border-light-outline-variant lg:sticky lg:top-[65px] z-20"
      >
        <div className="max-w-4xl mx-auto px-4 sm:px-page-margin py-5 sm:py-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex flex-col md:flex-row items-stretch md:items-center gap-gutter-md">
            <SearchBar
              id="ir-search-input"
              value={inputValue}
              onChange={setInputValue}
              onSubmit={handleSubmit}
              loading={status === "loading"}
              icon={Search}
            />
            <ModelToggle value={model} onChange={handleModelChange} />
          </div>

          <QueryChips
            items={SAMPLE_QUERIES}
            onSelect={handleChipSelect}
            activeQuery={status === "idle" ? "" : lastRequest?.query || ""}
          />
        </div>
      </section>

      {/* Hasil pencarian */}
      <main className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-page-margin py-gutter-xl">
        <div
          ref={resultsAnchorRef}
          className="scroll-mt-[112px] lg:scroll-mt-[238px] flex flex-col gap-gutter-lg"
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

          {status === "idle" ? <SearchEmptyState /> : null}

          {status === "loading" ? <SearchResultsSkeleton count={4} /> : null}

          {status === "error" ? <ErrorPanel error={error} onRetry={handleRetry} /> : null}

          {status === "success" && data && data.total_results === 0 ? (
            <NoResultsState
              query={lastRequest?.query || data.query}
              model={data.model}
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
                    query={data.query || lastRequest?.query || ""}
                    model={data.model}
                    index={index}
                    onOpen={(item) =>
                      onOpenResult(item, data.model, data.query || lastRequest?.query || "")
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
