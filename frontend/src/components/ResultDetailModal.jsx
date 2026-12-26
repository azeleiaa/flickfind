import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Info, X } from "lucide-react";
import HighlightedText from "./HighlightedText";
import CategoryBadge from "./CategoryBadge";
import { fetchDocument } from "../lib/api";
import { formatScore, modelLabel } from "../lib/format";

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "textarea:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

export default function ResultDetailModal({ detail, onClose }) {
  const panelRef = useRef(null);
  const closeButtonRef = useRef(null);
  const [fullText, setFullText] = useState("");
  const [textStatus, setTextStatus] = useState("idle"); // idle | loading | success | error
  const [textError, setTextError] = useState("");
  const [retryKey, setRetryKey] = useState(0);

  const resultId = detail?.result?.id;

  useEffect(() => {
    if (!resultId) {
      setFullText("");
      setTextStatus("idle");
      setTextError("");
      return undefined;
    }

    const controller = new AbortController();
    let isActive = true;
    setFullText("");
    setTextStatus("loading");
    setTextError("");

    fetchDocument(resultId, { signal: controller.signal })
      .then((payload) => {
        if (!isActive) return;
        setFullText(payload.full_text || "");
        setTextStatus("success");
      })
      .catch((err) => {
        if (!isActive || err?.name === "AbortError") return;
        setTextError(err?.message || "Gagal memuat sinopsis.");
        setTextStatus("error");
      });

    return () => {
      isActive = false;
      controller.abort();
    };
  }, [resultId, retryKey]);

  useEffect(() => {
    if (!detail) return undefined;

    const panel = panelRef.current;
    const previouslyFocused = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusTimer = window.requestAnimationFrame(() => {
      closeButtonRef.current?.focus({ preventScroll: true });
    });

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key !== "Tab" || !panel) return;

      const focusable = Array.from(panel.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
        (element) => element.getClientRects().length > 0
      );
      if (focusable.length === 0) {
        event.preventDefault();
        panel.focus({ preventScroll: true });
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (event.shiftKey) {
        if (active === first || !panel.contains(active)) {
          event.preventDefault();
          last.focus({ preventScroll: true });
        }
      } else if (active === last || !panel.contains(active)) {
        event.preventDefault();
        first.focus({ preventScroll: true });
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      window.cancelAnimationFrame(focusTimer);
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      if (previouslyFocused instanceof HTMLElement) {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, [detail, onClose]);

  if (!detail?.result) return null;

  const { result, model, query } = detail;
  const words = fullText.trim() ? fullText.trim().split(/\s+/).filter(Boolean).length : 0;
  const label = modelLabel(model);

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-6">
      <div
        className="absolute inset-0 bg-light-on-surface/55 backdrop-blur-[3px] animate-fade-in"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="detail-modal-title"
        aria-describedby="detail-modal-description"
        tabIndex={-1}
        className="relative z-10 w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden bg-light-surface-container-lowest border-2 border-light-on-surface rounded-t-xl sm:rounded-xl shadow-y2k-lg animate-sheet-in sm:animate-modal-in focus:outline-none"
      >
        <div className="h-2 bg-light-primary shrink-0" aria-hidden="true" />

        <header className="px-5 sm:px-7 pt-5 sm:pt-6 pb-4 sm:pb-5 border-b border-light-outline-variant bg-light-surface-container-low/70 flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0 flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2 py-1 rounded-sm bg-light-on-surface text-light-inverse-on-surface font-mono text-mono-sm tabular-nums leading-none">
                #{result.rank}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-light-surface-variant border border-light-outline-variant text-light-primary font-mono text-mono-sm tabular-nums whitespace-nowrap leading-none">
                Skor: {formatScore(result.score)} · {label}
              </span>
              <CategoryBadge category={result.category} />
              <span className="font-mono text-[11px] leading-4 text-light-on-surface-variant">
                Sumber: {result.source}
              </span>
            </div>
            <h2
              id="detail-modal-title"
              className="font-title text-[21px] leading-[1.2] sm:text-[26px] sm:leading-8 font-bold text-light-on-surface text-pretty"
            >
              {result.title}
            </h2>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Tutup detail film"
            className="shrink-0 w-10 h-10 inline-flex items-center justify-center rounded-md bg-light-surface-container-lowest border border-light-on-surface text-light-on-surface hover:bg-light-primary hover:text-light-on-primary transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2"
          >
            <X size={18} strokeWidth={2.4} aria-hidden="true" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-5 sm:px-7 py-5 sm:py-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <span className="font-mono text-mono-sm text-light-primary uppercase tracking-[0.12em]">
              Sinopsis Lengkap
            </span>
            <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
              {textStatus === "success" ? `${words} kata` : ""}
            </span>
          </div>

          {textStatus === "loading" ? (
            <p
              id="detail-modal-description"
              className="font-mono text-mono-sm text-light-on-surface-variant"
              aria-live="polite"
            >
              Memuat sinopsis…
            </p>
          ) : null}

          {textStatus === "error" ? (
            <div
              id="detail-modal-description"
              role="alert"
              className="rounded-md border border-light-primary/40 bg-light-surface-container-low px-3.5 py-3 flex flex-col items-start gap-2"
            >
              <p className="font-body text-body-md text-light-on-surface-variant">
                {textError}
              </p>
              <button
                type="button"
                onClick={() => setRetryKey((value) => value + 1)}
                className="px-4 py-1.5 rounded-full border border-light-primary text-light-primary font-label text-label-md uppercase hover:bg-light-primary hover:text-light-on-primary transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2"
              >
                Coba Lagi
              </button>
            </div>
          ) : null}

          {textStatus === "success" ? (
            <p
              id="detail-modal-description"
              className="font-body text-[15px] sm:text-base leading-7 sm:leading-8 text-light-on-surface-variant text-pretty"
            >
              <HighlightedText text={fullText} query={query} />
            </p>
          ) : null}

          <div className="mt-1 rounded-md bg-light-surface-container-low border border-light-outline-variant px-3.5 py-3 flex items-start gap-2.5">
            <Info size={15} className="text-light-primary shrink-0 mt-0.5" aria-hidden="true" />
            <p className="font-body text-[13px] leading-5 text-light-on-surface-variant">
              Kata kunci dari kueri{" "}
              <span className="font-semibold text-light-on-surface">“{query}”</span>{" "}
              disorot di dalam sinopsis. Skor relevansi dihitung menggunakan model {label}.
            </p>
          </div>
        </div>

        <footer className="px-5 sm:px-7 py-4 border-t border-light-outline-variant bg-light-surface-container-low/70 flex items-center justify-between gap-4 shrink-0">
          <span className="font-mono text-[11px] sm:text-mono-sm text-light-on-surface-variant uppercase">
            FlickFind IR · {label}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center px-5 py-2 rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md uppercase transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2"
          >
            Tutup
          </button>
        </footer>
      </div>
    </div>,
    document.body
  );
}
