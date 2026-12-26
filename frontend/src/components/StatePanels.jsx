import {
  AlertTriangle,
  ArrowLeftRight,
  FileText,
  MousePointerClick,
  RotateCw,
  Search,
  SearchX,
  SlidersHorizontal,
  WifiOff,
} from "lucide-react";
import { API_BASE_URL } from "../lib/api";
import { COMPARE_SAMPLE_QUERIES, SAMPLE_QUERIES } from "../lib/constants";
import { categoryLabel, modelLabel } from "../lib/format";

const STEPS = [
  {
    number: "01",
    icon: SlidersHorizontal,
    title: "Pilih model",
    description: "BM25 atau TF-IDF",
  },
  {
    number: "02",
    icon: Search,
    title: "Masukkan kueri",
    description: "Judul, sutradara, atau tema",
  },
  {
    number: "03",
    icon: FileText,
    title: "Baca sinopsis",
    description: "Klik kartu hasil untuk detail",
  },
];

export function SearchEmptyState({ engineInfo }) {
  const corpusSize = Number(engineInfo?.corpus_size || 0);
  const categories = (engineInfo?.categories || []).map((item) => categoryLabel(item.name));
  const bm25 = engineInfo?.bm25;
  const tfidf = engineInfo?.tfidf;
  const datasetText =
    corpusSize > 0
      ? `Wikipedia Indonesia · ${corpusSize.toLocaleString("id-ID")} dokumen${
          categories.length ? ` (${categories.join(", ")})` : ""
        }`
      : "Wikipedia Indonesia · korpus teks film";
  const modelText =
    bm25 && tfidf
      ? `BM25 (k1=${bm25.k1}, b=${bm25.b}) & TF-IDF cosine (TF ${tfidf.tf}, IDF log${tfidf.log_base})`
      : "BM25 & TF-IDF cosine";

  return (
    <section
      aria-label="Panduan memulai pencarian"
      className="relative overflow-hidden bg-light-surface-container-lowest border border-light-on-surface rounded-md shadow-y2k px-5 py-8 sm:px-10 sm:py-10 text-center animate-fade-up"
    >
      <div className="absolute inset-x-0 top-0 h-1.5 bg-light-primary" aria-hidden="true" />

      <div className="flex flex-col items-center gap-4">
        <div className="relative" aria-hidden="true">
          <div className="w-16 h-16 rounded-2xl bg-light-surface-container border border-light-on-surface shadow-y2k-sm flex items-center justify-center -rotate-3">
            <Search className="text-light-primary" size={28} strokeWidth={2.4} />
          </div>
          <span className="absolute -right-2 -top-2 w-5 h-5 rounded-full bg-light-secondary-container border border-light-on-surface" />
          <span className="absolute -left-1.5 -bottom-1.5 w-2.5 h-2.5 rounded-full bg-light-primary border border-light-on-surface" />
        </div>

        <div className="flex flex-col gap-2">
          <p className="font-mono text-mono-sm text-light-primary uppercase tracking-[0.12em]">
            Mesin Temu Balik Film · Berbasis Teks
          </p>
          <h1 className="font-headline text-[21px] leading-7 sm:text-headline-lg text-light-on-surface uppercase text-balance">
            Mulai pencarian film pertamamu
          </h1>
          <p className="max-w-xl mx-auto font-body text-body-md sm:text-body-lg text-light-on-surface-variant text-pretty">
            Ketik judul, sutradara, tema, atau potongan sinopsis. FlickFind menelusuri
            korpus Wikipedia Indonesia dan menampilkan skor relevansi dari model yang
            kamu pilih.
          </p>
        </div>

        <div className="grid w-full grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 text-left">
          {STEPS.map((step) => {
            const Icon = step.icon;
            return (
              <div
                key={step.number}
                className="flex items-center gap-3 rounded border border-light-outline-variant bg-light-surface-container-low px-3.5 py-3"
              >
                <span className="shrink-0 w-9 h-9 rounded-full bg-light-surface-container-lowest border border-light-on-surface flex items-center justify-center">
                  <Icon size={15} className="text-light-primary" strokeWidth={2.2} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="font-label text-label-md text-light-on-surface uppercase">
                    <span className="text-light-primary mr-1.5">{step.number}</span>
                    {step.title}
                  </p>
                  <p className="font-body text-[13px] leading-5 text-light-on-surface-variant">
                    {step.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="grid w-full grid-cols-1 sm:grid-cols-2 gap-2.5 text-left">
          <div className="rounded border border-light-outline-variant bg-light-surface-container-low px-3.5 py-2.5">
            <p className="font-mono text-[10px] leading-4 uppercase tracking-[0.06em] text-light-on-surface-variant">
              Dataset
            </p>
            <p className="mt-0.5 font-body text-[13px] leading-5 text-light-on-surface">
              {datasetText}
            </p>
          </div>
          <div className="rounded border border-light-outline-variant bg-light-surface-container-low px-3.5 py-2.5">
            <p className="font-mono text-[10px] leading-4 uppercase tracking-[0.06em] text-light-on-surface-variant">
              Model ranking
            </p>
            <p className="mt-0.5 font-body text-[13px] leading-5 text-light-on-surface">
              {modelText}
            </p>
          </div>
        </div>

        <p className="font-mono text-[11px] sm:text-mono-sm text-light-on-surface-variant/90 pt-1">
          TEKAN ENTER UNTUK MENCARI · KLIK CONTOH KUERI DI ATAS
        </p>
      </div>
    </section>
  );
}

export function NoResultsState({ query, model, category, onSelectQuery, onReset }) {
  const filterText = category ? ` dengan filter kategori ${categoryLabel(category)}` : "";

  return (
    <section
      aria-label="Hasil pencarian kosong"
      className="bg-light-surface-container-lowest border border-light-on-surface rounded-md shadow-y2k px-5 py-8 sm:px-10 sm:py-10 text-center animate-fade-up"
    >
      <div className="flex flex-col items-center gap-3.5">
        <div
          className="w-14 h-14 rounded-2xl bg-light-surface-container border border-light-on-surface shadow-y2k-sm flex items-center justify-center"
          aria-hidden="true"
        >
          <SearchX className="text-light-primary" size={25} strokeWidth={2.1} />
        </div>

        <div className="flex flex-col gap-1.5">
          <p className="font-mono text-mono-sm text-light-primary uppercase tracking-[0.12em]">
            Hasil Tidak Ditemukan
          </p>
          <h2 className="font-headline text-[19px] leading-6 sm:text-headline-md text-light-on-surface uppercase">
            Tidak ada dokumen yang cocok
          </h2>
          <p className="max-w-lg mx-auto font-body text-body-md text-light-on-surface-variant text-pretty">
            Korpus belum memiliki dokumen yang cocok dengan{" "}
            <span className="font-semibold text-light-on-surface">“{query}”</span>{" "}
            menggunakan model {modelLabel(model)}
            {filterText}. Coba kata kunci yang lebih umum atau pilih salah satu contoh
            kueri berikut.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          {SAMPLE_QUERIES.map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => onSelectQuery(sample)}
              className="inline-flex items-center px-3.5 py-1.5 rounded-full border border-light-outline-variant bg-light-surface-container-lowest font-body text-[13px] sm:text-body-md leading-5 text-light-on-surface hover:border-light-primary hover:text-light-primary transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2"
            >
              {sample}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onReset}
          className="mt-1 font-label text-label-md text-light-primary uppercase hover:underline rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2"
        >
          Reset pencarian
        </button>
      </div>
    </section>
  );
}

export function ErrorPanel({ error, onRetry, title }) {
  const isNetworkError = Boolean(error?.isNetworkError);
  const status = Number(error?.status || 0);
  const isQueryError = status === 400 || status === 422;
  const heading =
    title ||
    (isNetworkError
      ? "Backend belum menyala"
      : isQueryError
        ? "Kueri tidak dapat diproses"
        : "Permintaan gagal diproses");
  const eyebrow = isNetworkError
    ? "Koneksi ke Server Gagal"
    : isQueryError
      ? "Kueri Tidak Dapat Diproses"
      : "Permintaan Gagal Diproses";
  const Icon = isNetworkError ? WifiOff : isQueryError ? SearchX : AlertTriangle;

  return (
    <section
      role="alert"
      aria-live="assertive"
      className="relative overflow-hidden bg-light-surface-container-lowest border border-light-on-surface rounded-md shadow-y2k px-5 py-8 sm:px-10 sm:py-10 text-center animate-fade-up"
    >
      <div className="absolute inset-x-0 top-0 h-1.5 bg-light-primary" aria-hidden="true" />
      <div className="flex flex-col items-center gap-3.5">
        <div
          className="w-14 h-14 rounded-2xl bg-light-surface-container border border-light-on-surface shadow-y2k-sm flex items-center justify-center"
          aria-hidden="true"
        >
          <Icon className="text-light-primary" size={25} strokeWidth={2.1} />
        </div>

        <div className="flex flex-col gap-1.5">
          <p className="font-mono text-mono-sm text-light-primary uppercase tracking-[0.12em]">
            {eyebrow}
          </p>
          <h2 className="font-headline text-[19px] leading-6 sm:text-headline-md text-light-on-surface uppercase">
            {heading}
          </h2>
          <p className="max-w-xl mx-auto font-body text-body-md text-light-on-surface-variant text-pretty">
            {error?.message ||
              "Terjadi kesalahan saat menghubungi server. Silakan coba beberapa saat lagi."}
          </p>
        </div>

        {isNetworkError ? (
          <div className="w-full max-w-md rounded border border-dashed border-light-outline-variant bg-light-surface-container-low px-4 py-3 text-left">
            <p className="font-mono text-[11px] leading-4 text-light-on-surface-variant uppercase">
              Jalankan backend dari folder <span className="text-light-primary">backend</span>:
            </p>
            <code className="mt-1.5 block font-mono text-[12px] leading-5 text-light-on-surface break-all">
              .\.venv\Scripts\python.exe -m uvicorn main:app --reload --port 8000
            </code>
            <p className="mt-1 font-mono text-[10px] leading-4 text-light-on-surface-variant/90 break-all">
              API: {API_BASE_URL}
            </p>
          </div>
        ) : null}

        {isQueryError ? (
          <p className="font-mono text-[11px] leading-4 text-light-on-surface-variant uppercase">
            Ubah kata kunci di kotak pencarian lalu cari lagi.
          </p>
        ) : (
          <button
            type="button"
            onClick={onRetry}
            className="mt-1 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md uppercase transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2"
          >
            <RotateCw size={14} strokeWidth={2.5} aria-hidden="true" />
            Coba Lagi
          </button>
        )}
      </div>
    </section>
  );
}

export function CompareEmptyState({ onSelectQuery }) {
  return (
    <section
      aria-label="Panduan membandingkan model"
      className="lg:col-span-2 relative overflow-hidden bg-light-surface-container-lowest border border-light-on-surface rounded-md shadow-y2k px-5 py-8 sm:px-10 sm:py-12 text-center animate-fade-up"
    >
      <div className="absolute inset-x-0 top-0 h-1.5 bg-light-primary" aria-hidden="true" />
      <div className="flex flex-col items-center gap-4">
        <div className="relative" aria-hidden="true">
          <div className="w-16 h-16 rounded-2xl bg-light-surface-container border border-light-on-surface shadow-y2k-sm flex items-center justify-center rotate-2">
            <ArrowLeftRight className="text-light-primary" size={27} strokeWidth={2.3} />
          </div>
          <span className="absolute -left-2 -top-2 w-5 h-5 rounded-full bg-light-secondary-container border border-light-on-surface" />
        </div>

        <div className="flex flex-col gap-2">
          <p className="font-mono text-mono-sm text-light-primary uppercase tracking-[0.12em]">
            Perbandingan Side-by-Side · TF-IDF vs BM25
          </p>
          <h1 className="font-headline text-[21px] leading-7 sm:text-headline-lg text-light-on-surface uppercase text-balance">
            Adu dua model dalam satu kueri
          </h1>
          <p className="max-w-2xl mx-auto font-body text-body-md sm:text-body-lg text-light-on-surface-variant text-pretty">
            Masukkan kueri yang sama untuk melihat peringkat, skor relevansi, dan potongan
            sinopsis dari TF-IDF di kolom kiri serta BM25 di kolom kanan. Perbedaan urutan
            ranking akan langsung terlihat.
          </p>
        </div>

        <div className="flex flex-col items-center gap-2 pt-1">
          <span className="inline-flex items-center gap-1.5 font-mono text-mono-sm text-light-on-surface-variant">
            <MousePointerClick size={13} aria-hidden="true" />
            COBA SALAH SATU KUERI:
          </span>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {COMPARE_SAMPLE_QUERIES.map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => onSelectQuery(sample)}
                className="inline-flex items-center px-3.5 sm:px-gutter-md py-1.5 rounded-full border border-light-outline-variant bg-light-surface-container-lowest font-body text-[13px] sm:text-body-md leading-5 text-light-on-surface hover:border-light-primary hover:text-light-primary transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2"
              >
                {sample}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-1 flex flex-wrap items-center justify-center gap-x-6 gap-y-1 font-mono text-[11px] leading-4 text-light-on-surface-variant">
          <span>KIRI · TF-IDF (KOSINUS)</span>
          <span className="hidden sm:inline text-light-outline-variant" aria-hidden="true">
            |
          </span>
          <span>KANAN · BM25 (SATURASI TF)</span>
        </div>
      </div>
    </section>
  );
}
