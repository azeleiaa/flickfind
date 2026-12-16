"""FlickFind IR API — FastAPI entry point."""

from __future__ import annotations

from time import perf_counter
from typing import Any, Literal

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

try:  # Mendukung `uvicorn main:app` dari folder backend maupun `uvicorn backend.main:app`.
    from .search_engine import CORPUS_SIZE, compare_searches, evaluate_models, search_documents
except ImportError:  # pragma: no cover - jalur utama saat dijalankan dari folder backend
    from search_engine import CORPUS_SIZE, compare_searches, evaluate_models, search_documents


app = FastAPI(
    title="FlickFind IR API",
    version="1.0.0",
    description=(
        "API Movie Information Retrieval sederhana untuk membandingkan "
        "TF-IDF dan BM25 pada korpus teks Wikipedia Indonesia."
    ),
)

# Izinkan semua origin lokal (Vite dev/preview, port berubah, dsb.).
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ],
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$",
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _clean_query(q: str) -> str:
    query = (q or "").strip()
    if not query:
        raise HTTPException(status_code=400, detail="Parameter 'q' tidak boleh kosong.")
    return query


@app.get("/", tags=["meta"])
def root() -> dict[str, Any]:
    """Informasi singkat API."""
    return {
        "name": "FlickFind IR API",
        "version": "1.0.0",
        "corpus_size": CORPUS_SIZE,
        "endpoints": {
            "search": "/api/search?q=film&model=bm25&top_k=10&page=1",
            "compare": "/api/compare?q=film&top_k=10",
            "evaluation": "/api/evaluation",
            "docs": "/docs",
        },
    }


@app.get("/api/health", tags=["meta"])
@app.get("/health", tags=["meta"], include_in_schema=False)
def health() -> dict[str, str]:
    """Health check sederhana untuk memastikan backend menyala."""
    return {"status": "ok"}


@app.get("/api/search", tags=["search"])
def api_search(
    q: str = Query(..., description="Kueri pencarian, mis. 'Film horor Indonesia'"),
    model: Literal["bm25", "tfidf"] = Query("bm25", description="Model ranking: bm25 atau tfidf"),
    top_k: int = Query(10, ge=1, le=50, description="Jumlah hasil per halaman"),
    page: int = Query(1, ge=1, description="Halaman hasil (mulai dari 1)"),
) -> dict[str, Any]:
    """
    Cari dokumen film dengan satu model ranking.

    `top_k` berlaku sebagai ukuran halaman. Total dokumen yang cocok tetap
    dikembalikan pada `total_results`, sedangkan `results` berisi potongan
    halaman yang diminta. Peringkat (`rank`) dihitung global lintas halaman.
    """
    query = _clean_query(q)

    started = perf_counter()
    payload = search_documents(query, model=model, top_k=top_k, page=page)
    elapsed_ms = (perf_counter() - started) * 1000.0

    return {
        "query": payload["query"],
        "model": payload["model"],
        "execution_time_ms": round(elapsed_ms, 3),
        "total_results": payload["total_results"],
        "total_pages": payload["total_pages"],
        "page": payload["page"],
        "top_k": payload["top_k"],
        "corpus_size": payload["corpus_size"],
        "results": payload["results"],
    }


@app.get("/api/compare", tags=["search"])
def api_compare(
    q: str = Query(..., description="Kueri untuk membandingkan TF-IDF dan BM25"),
    top_k: int = Query(10, ge=1, le=50, description="Jumlah hasil teratas per model"),
) -> dict[str, Any]:
    """Jalankan TF-IDF dan BM25 untuk kueri yang sama."""
    query = _clean_query(q)
    return compare_searches(query, top_k=top_k)


@app.get("/api/evaluation", tags=["evaluation"])
def api_evaluation() -> dict[str, Any]:
    """Metrik evaluasi TF-IDF vs BM25 beserta rincian per kueri uji."""
    started = perf_counter()
    payload = evaluate_models()
    elapsed_ms = (perf_counter() - started) * 1000.0
    payload["execution_time_ms"] = round(elapsed_ms, 3)
    return payload


@app.exception_handler(ValueError)
def value_error_handler(_request: Any, exc: ValueError) -> JSONResponse:
    """Ubah ValueError dari search engine menjadi respons 400 yang rapi."""
    return JSONResponse(status_code=400, content={"detail": str(exc)})


if __name__ == "__main__":  # pragma: no cover
    import uvicorn

    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
