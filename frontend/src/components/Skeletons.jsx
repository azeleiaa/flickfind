function SkeletonBar({ className = "" }) {
  return <span className={`block rounded-sm bg-light-surface-container-high ${className}`} aria-hidden="true" />;
}

function SkeletonCard({ compact = false }) {
  return (
    <div
      aria-hidden="true"
      className={`bg-light-surface-container-lowest border border-light-outline-variant rounded-md animate-pulse ${
        compact
          ? "p-4 shadow-y2k-sm flex flex-col gap-2.5"
          : "p-5 sm:p-gutter-lg shadow-y2k flex flex-col gap-3.5"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 flex-1 min-w-0">
          <SkeletonBar className="w-7 h-6 shrink-0" />
          <SkeletonBar className={`${compact ? "h-4 w-2/3" : "h-5 w-1/2"} mt-0.5`} />
        </div>
        <SkeletonBar className="h-6 w-[94px] rounded-full shrink-0" />
      </div>
      <div className="flex flex-col gap-2">
        <SkeletonBar className="h-3 w-full" />
        <SkeletonBar className={`h-3 ${compact ? "w-11/12" : "w-10/12"}`} />
        {!compact ? <SkeletonBar className="h-3 w-7/12" /> : null}
      </div>
      {!compact ? (
        <div className="flex items-center justify-between gap-4 pt-2.5 border-t border-light-surface-container-high">
          <SkeletonBar className="h-3 w-40" />
          <SkeletonBar className="h-3 w-28" />
        </div>
      ) : null}
    </div>
  );
}

export function SearchResultsSkeleton({ count = 4 }) {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-gutter-md">
      <span className="sr-only">Memuat hasil pencarian…</span>
      {Array.from({ length: count }, (_, index) => (
        <SkeletonCard key={index} />
      ))}
    </div>
  );
}

function CompareColumnSkeleton({ bm25 = false }) {
  return (
    <div aria-hidden="true" className="flex flex-col gap-gutter-md animate-pulse">
      <div
        className={`flex items-center justify-between border-b-2 pb-gutter-sm ${
          bm25 ? "border-light-primary" : "border-light-on-surface"
        }`}
      >
        <SkeletonBar className={`h-5 w-56 ${bm25 ? "bg-light-primary/25" : ""}`} />
        <SkeletonBar className="h-3.5 w-14" />
      </div>
      <div className="flex flex-col gap-gutter-sm">
        {Array.from({ length: 4 }, (_, index) => (
          <SkeletonCard key={index} compact />
        ))}
      </div>
    </div>
  );
}

export function CompareSkeleton() {
  return (
    <div role="status" aria-live="polite" className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-xl">
      <span className="sr-only">Membandingkan ranking TF-IDF dan BM25…</span>
      <div className="lg:pr-gutter-xl">
        <CompareColumnSkeleton />
      </div>
      <div className="pt-gutter-lg lg:pt-0 lg:pl-gutter-xl">
        <CompareColumnSkeleton bm25 />
      </div>
    </div>
  );
}

export function EvaluationSkeleton() {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-gutter-xl animate-pulse">
      <span className="sr-only">Memuat data evaluasi model…</span>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            aria-hidden="true"
            className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg shadow-y2k flex flex-col gap-5"
          >
            <SkeletonBar className="h-3 w-28" />
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <SkeletonBar className="h-3.5 w-12" />
                <SkeletonBar className="h-7 w-24" />
              </div>
              <div className="flex items-center justify-between border-t border-light-surface-container-high pt-2.5">
                <SkeletonBar className="h-3.5 w-14" />
                <SkeletonBar className="h-5 w-16" />
              </div>
            </div>
            <SkeletonBar className="h-3 w-32" />
          </div>
        ))}
      </div>

      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-y2k overflow-hidden">
        <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex items-center justify-between">
          <SkeletonBar className="h-5 w-64" />
          <SkeletonBar className="h-3 w-24" />
        </div>
        <div className="p-gutter-lg flex flex-col gap-5">
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className="flex items-center gap-6">
              <SkeletonBar className="h-4 flex-1 min-w-[160px]" />
              {Array.from({ length: 5 }, (_, col) => (
                <SkeletonBar key={col} className="h-3.5 w-14 shrink-0" />
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
