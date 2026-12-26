"""FlickFind IR API - FastAPI entry point."""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager
from time import perf_counter
from typing import Any, AsyncIterator, Literal

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

try:  # Mendukung `uvicorn main:app` dari folder backend maupun `uvicorn backend.main:app`.
    from .search_engine import (
        ENGINE_LABEL,
        DocumentNotFoundError,
        EngineUnavailableError,
        InvalidQueryError,
        SearchEngineError,
        compare_searches,
        evaluate_models,
        get_document,
        get_engine_info,
        search_documents,
        warm_up,
    )
except ImportError:  # pragma: no cover - jalur utama saat dijalankan dari folder backend
    from search_engine import (
        ENGINE_LABEL,
        DocumentNotFoundError,
        EngineUnavailableError,
        InvalidQueryError,
        SearchEngineError,
        compare_searches,
        evaluate_models,
        get_document,
        get_engine_info,
        search_documents,
        warm_up,
    )

logger = logging.getLogger("flickfind.api")


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    """Muat indeks Peran B saat startup agar permintaan pertama tidak lambat."""
    try:
        info = warm_up()
        logger.info(
            "Mesin %s siap: %s dokumen, %s vocabulary, folder %s",
            info["engine"],
            info["corpus_size"],
            info["vocabulary"],
            info["engine_dir"],
        )
    except SearchEngineError as exc:
        # Server tetap hidup supaya /api/health dan pesan error bisa dibaca frontend.
        logger.warning("Mesin Peran B belum dapat dimuat saat startup: %s", exc)
    yield


app = FastAPI(
    title="FlickFind IR API",
    version="1.1.0",
    description=(
        "API Movie Information Retrieval yang menghubungkan frontend FlickFind IR "
        "dengan mesin Mini-Search-Engine Peran B (BM25, TF-IDF, dan evaluasi qrels) "
        "pada korpus Wikipedia Indonesia berisi 20.279 dokumen film."
    ),
    lifespan=lifespan,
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
    try:
        corpus_size: int | None = get_engine_info()["corpus_size"]
    except SearchEngineError:
        corpus_size = None
    return {
        "name": "FlickFind IR API",
        "version": "1.1.0",
        "engine": ENGINE_LABEL,
        "corpus_size": corpus_size,
        "endpoints": {
            "search": "/api/search?q=film%20horor%20joko%20anwar&model=bm25&top_k=10&page=1&category=film",
            "document": "/api/document/{id}",
            "compare": "/api/compare?q=laskar%20pelangi&top_k=10",
            "evaluation": "/api/evaluation",
            "health": "/api/health",
            "docs": "/docs",
        },
    }


@app.get("/api/health", tags=["meta"])
@app.get("/health", tags=["meta"], include_in_schema=False)
def health() -> Any:
    """Health check + informasi korpus dan mesin yang sedang dipakai."""
    try:
        info = get_engine_info()
    except SearchEngineError as exc:
        return JSONResponse(
            status_code=503,
            content={"status": "error", "engine": ENGINE_LABEL, "detail": str(exc)},
        )
    return {"status": "ok", **info}


@app.get("/api/search", tags=["search"])
def api_search(
    q: str = Query(..., description="Kueri pencarian, mis. 'film horor joko anwar'"),
    model: Literal["bm25", "tfidf"] = Query("bm25", description="Model ranking: bm25 atau tfidf"),
    top_k: int = Query(10, ge=1, le=50, description="Jumlah hasil per halaman"),
    page: int = Query(1, ge=1, description="Halaman hasil (mulai dari 1)"),
    category: str | None = Query(
        None,
        description=(
            "Filter kategori dokumen, mis. 'film'. Kosongkan atau isi 'all' untuk "
            "semua kategori. Kategori yang tidak ada di korpus menghasilkan 0 hasil."
        ),
    ),
) -> dict[str, Any]:
    """
    Cari dokumen film dengan satu model ranking dari mesin Peran B.

    `top_k` berlaku sebagai ukuran halaman. Total dokumen yang cocok tetap
    dikembalikan pada `total_results`, sedangkan `results` berisi potongan
    halaman yang diminta. Peringkat (`rank`) dihitung global lintas halaman.
    Waktu pencarian tersedia dalam milidetik (`execution_time_ms`) dan detik
    (`execution_time_s`). Filter `category` diterapkan sebelum ranking dipotong.
    """
    query = _clean_query(q)

    started = perf_counter()
    payload = search_documents(query, model=model, top_k=top_k, page=page, category=category)
    elapsed_ms = (perf_counter() - started) * 1000.0

    return {
        "query": payload["query"],
        "model": payload["model"],
        "category": payload["category"],
        "execution_time_ms": round(elapsed_ms, 3),
        "execution_time_s": round(elapsed_ms / 1000.0, 6),
        "total_results": payload["total_results"],
        "total_pages": payload["total_pages"],
        "page": payload["page"],
        "top_k": payload["top_k"],
        "corpus_size": payload["corpus_size"],
        "results": payload["results"],
    }


@app.get("/api/document/{doc_id}", tags=["search"])
def api_document(doc_id: str) -> dict[str, Any]:
    """Ambil teks lengkap satu dokumen berdasarkan ID hasil pencarian."""
    return get_document(doc_id)


@app.get("/api/compare", tags=["search"])
def api_compare(
    q: str = Query(..., description="Kueri untuk membandingkan TF-IDF dan BM25"),
    top_k: int = Query(10, ge=1, le=50, description="Jumlah hasil teratas per model"),
    category: str | None = Query(None, description="Filter kategori dokumen (opsional)"),
) -> dict[str, Any]:
    """Jalankan TF-IDF dan BM25 untuk kueri yang sama."""
    query = _clean_query(q)
    return compare_searches(query, top_k=top_k, category=category)


@app.get("/api/evaluation", tags=["evaluation"])
def api_evaluation() -> dict[str, Any]:
    """Metrik evaluasi qrels TF-IDF vs BM25 beserta rincian per kueri uji."""
    started = perf_counter()
    payload = evaluate_models()
    elapsed_ms = (perf_counter() - started) * 1000.0
    payload["execution_time_ms"] = round(elapsed_ms, 3)
    return payload


@app.exception_handler(InvalidQueryError)
def invalid_query_handler(_request: Any, exc: InvalidQueryError) -> JSONResponse:
    """Kueri yang tidak dapat diproses Peran B menjadi HTTP 400."""
    return JSONResponse(status_code=400, content={"detail": str(exc)})


@app.exception_handler(DocumentNotFoundError)
def document_not_found_handler(_request: Any, exc: DocumentNotFoundError) -> JSONResponse:
    """ID dokumen yang tidak ada di indeks menjadi HTTP 404."""
    return JSONResponse(status_code=404, content={"detail": str(exc)})


@app.exception_handler(EngineUnavailableError)
def engine_unavailable_handler(_request: Any, exc: EngineUnavailableError) -> JSONResponse:
    """Mesin/indeks/data evaluasi yang tidak tersedia menjadi HTTP 503."""
    return JSONResponse(status_code=503, content={"detail": str(exc)})


@app.exception_handler(ValueError)
def value_error_handler(_request: Any, exc: ValueError) -> JSONResponse:
    """Ubah ValueError dari search engine menjadi respons 400 yang rapi."""
    return JSONResponse(status_code=400, content={"detail": str(exc)})


if __name__ == "__main__":  # pragma: no cover
    import uvicorn

    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
