import { useEffect, useState } from "react";
import { ErrorPanel } from "../components/StatePanels";
import { EvaluationSkeleton } from "../components/Skeletons";
import { fetchEvaluation } from "../lib/api";
import { formatDelta, formatMetric } from "../lib/format";

const METRIC_ORDER = ["precision_at_5", "recall_at_5", "map", "mrr_at_100"];

function MetricCard({ metric, index }) {
  return (
    <article
      style={{ animationDelay: `${index * 45}ms` }}
      className="h-full bg-light-surface-container-lowest border border-light-on-surface rounded-md p-5 sm:p-gutter-lg shadow-y2k flex flex-col justify-between gap-gutter-md animate-fade-up"
    >
      <span className="font-mono text-mono-sm text-light-on-surface-variant uppercase">
        {metric.label}
      </span>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="font-label text-label-md text-light-primary">BM25</span>
          <span className="font-headline text-[24px] leading-8 sm:text-headline-lg text-light-primary tabular-nums">
            {formatMetric(metric.bm25)}
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-2 border-t border-light-surface-container-high pt-1.5">
          <span className="font-label text-label-md text-light-on-surface-variant">TF-IDF</span>
          <span className="font-title text-title-lg text-light-on-surface tabular-nums">
            {formatMetric(metric.tfidf)}
          </span>
        </div>
      </div>

      <span className="font-mono text-mono-sm text-light-secondary">
        {formatDelta(metric.delta_percent, metric.delta_label)}
      </span>
    </article>
  );
}

export default function EvaluationPage() {
  const [status, setStatus] = useState("loading"); // loading | success | error
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let isActive = true;

    setStatus("loading");
    setError(null);

    fetchEvaluation({ signal: controller.signal })
      .then((response) => {
        if (!isActive) return;
        setData(response);
        setStatus("success");
      })
      .catch((err) => {
        if (!isActive || err?.name === "AbortError") return;
        setError(err);
        setStatus("error");
      });

    return () => {
      isActive = false;
      controller.abort();
    };
  }, [retryKey]);

  const totalQueries = data?.total_test_queries;
  const f1Metric = data?.metrics?.f1_at_5;
  const footnoteParts = data
    ? [
        `EVALUASI QRELS PERAN B PADA KORPUS ${Number(data.corpus_size || 0).toLocaleString("id-ID")} DOKUMEN`,
        `${totalQueries} KUERI UJI`,
        data.qrels_count ? `${data.qrels_count} QRELS` : null,
        f1Metric
          ? `F1@5: BM25 ${formatMetric(f1Metric.bm25)} vs TF-IDF ${formatMetric(f1Metric.tfidf)}`
          : null,
      ].filter(Boolean)
    : [];

  return (
    <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-page-margin py-gutter-xl flex flex-col gap-gutter-xl">
      {/* Judul halaman */}
      <div className="flex flex-wrap items-end justify-between gap-gutter-md border-b-2 border-light-on-surface pb-gutter-md">
        <div className="flex flex-col gap-1.5">
          <span className="font-mono text-mono-sm text-light-primary uppercase tracking-[0.06em]">
            BENCHMARK TEMU BALIK INFORMASI
          </span>
          <h1 className="font-headline text-[21px] leading-[28px] sm:text-headline-lg text-light-on-surface uppercase text-balance">
            Evaluasi Performa: TF-IDF vs BM25
          </h1>
        </div>
        <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
          {status === "success" && totalQueries
            ? `${totalQueries} KUERI UJI · GROUND TRUTH RELEVANSI`
            : status === "loading"
              ? "MEMUAT DATA EVALUASI…"
              : "DATA EVALUASI TIDAK TERSEDIA"}
        </span>
      </div>

      {status === "loading" ? <EvaluationSkeleton /> : null}

      {status === "error" ? (
        <ErrorPanel error={error} onRetry={() => setRetryKey((key) => key + 1)} />
      ) : null}

      {status === "success" && data ? (
        <>
          {/* 4 kartu ringkasan metrik */}
          <section
            aria-label="Ringkasan metrik evaluasi"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch"
          >
            {METRIC_ORDER.map((metricKey, index) => {
              const metric = data.metrics?.[metricKey];
              if (!metric) return null;
              return <MetricCard key={metricKey} metric={metric} index={index} />;
            })}
          </section>

          {/* Tabel skor per kueri uji */}
          <section
            aria-label="Tabel skor kueri uji"
            className="bg-light-surface-container-lowest border border-light-on-surface rounded-md shadow-y2k overflow-hidden animate-fade-up"
          >
            <header className="px-5 sm:px-gutter-lg py-gutter-md border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-headline text-[16px] leading-6 sm:text-headline-md text-light-on-surface uppercase">
                Rincian Skor per Kueri Uji
              </h2>
              <span className="font-mono text-[11px] text-light-on-surface-variant md:hidden">
                GESER TABEL →
              </span>
              <span className="hidden md:inline font-mono text-mono-sm text-light-on-surface-variant">
                TF-IDF vs BM25
              </span>
            </header>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] text-left border-collapse">
                <caption className="sr-only">
                  Perbandingan skor Precision@5, MAP, dan MRR@100 antara TF-IDF dan BM25
                  untuk setiap kueri uji.
                </caption>
                <thead>
                  <tr className="bg-light-surface-container-low border-b border-light-outline-variant">
                    <th
                      scope="col"
                      className="px-gutter-lg py-gutter-sm font-mono text-mono-sm font-medium text-light-on-surface uppercase"
                    >
                      Kueri Uji
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-md py-gutter-sm font-mono text-mono-sm font-medium text-light-on-surface uppercase text-right whitespace-nowrap"
                    >
                      TF-IDF P@5
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-md py-gutter-sm font-mono text-mono-sm font-medium text-light-primary uppercase text-right whitespace-nowrap"
                    >
                      BM25 P@5
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-md py-gutter-sm font-mono text-mono-sm font-medium text-light-on-surface uppercase text-right whitespace-nowrap"
                    >
                      TF-IDF MAP
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-md py-gutter-sm font-mono text-mono-sm font-medium text-light-primary uppercase text-right whitespace-nowrap"
                    >
                      BM25 MAP
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-lg py-gutter-sm font-mono text-mono-sm font-medium text-light-primary uppercase text-right whitespace-nowrap"
                    >
                      BM25 MRR@100
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-surface-container-high">
                  {(data.queries || []).map((row) => (
                    <tr
                      key={row.query}
                      className="hover:bg-light-surface-container-low/60 transition-colors duration-state-change ease-state-change"
                    >
                      <th
                        scope="row"
                        className="px-gutter-lg py-gutter-md font-title text-title-md font-semibold text-light-on-surface text-left"
                      >
                        {row.query}
                      </th>
                      <td className="px-gutter-md py-gutter-md font-mono text-mono-sm text-light-on-surface-variant text-right tabular-nums whitespace-nowrap">
                        {formatMetric(row.tfidf?.precision_at_5)}
                      </td>
                      <td className="px-gutter-md py-gutter-md font-mono text-mono-sm text-light-primary text-right tabular-nums whitespace-nowrap">
                        {formatMetric(row.bm25?.precision_at_5)}
                      </td>
                      <td className="px-gutter-md py-gutter-md font-mono text-mono-sm text-light-on-surface-variant text-right tabular-nums whitespace-nowrap">
                        {formatMetric(row.tfidf?.map)}
                      </td>
                      <td className="px-gutter-md py-gutter-md font-mono text-mono-sm text-light-primary text-right tabular-nums whitespace-nowrap">
                        {formatMetric(row.bm25?.map)}
                      </td>
                      <td className="px-gutter-lg py-gutter-md font-mono text-mono-sm text-light-primary text-right tabular-nums whitespace-nowrap">
                        {formatMetric(row.bm25?.mrr_at_100)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="px-5 sm:px-gutter-lg py-3 border-t border-light-outline-variant bg-light-surface-container-low/50">
              <p className="font-mono text-[10px] leading-4 sm:text-[11px] text-light-on-surface-variant">
                {footnoteParts.join(" · ")}.
              </p>
            </div>
          </section>
        </>
      ) : null}
    </main>
  );
}
