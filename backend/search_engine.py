"""
FlickFind IR - jembatan ke mesin Mini-Search-Engine Peran B.

Modul ini tidak lagi memakai korpus dummy. Pencarian, skor, snippet, dan
evaluasi berasal dari proyek Mini-Search-Engine-Peran-B-Final:

- src/preprocess.py  : preprocessing query (Sastrawi)
- src/indexer.py     : pemuatan inverted index (data/index.pkl)
- src/ranking.py     : TF-IDF cosine dan BM25
- src/search.py      : pembuatan snippet
- evaluation/*.csv   : ringkasan dan rincian evaluasi qrels

Lokasi proyek Peran B dicari lewat environment variable SEARCH_ENGINE_DIR,
lalu kandidat folder di dalam repo.
"""

from __future__ import annotations

import csv
import heapq
import importlib
import json
import math
import os
import sys
import threading
from collections import Counter
from pathlib import Path
from time import perf_counter
from typing import Any

ENGINE_ENV_VAR = "SEARCH_ENGINE_DIR"
ENGINE_FOLDER_NAME = "Mini-Search-Engine-Peran-B-Final"
ENGINE_LABEL = "Mini-Search-Engine-Peran-B"
SOURCE_LABEL = "Wikipedia Indonesia"
VALID_MODELS = ("bm25", "tfidf")

MAX_TOP_K = 50
MIN_TYPO_TOKEN_LENGTH = 4


class SearchEngineError(Exception):
    """Kesalahan umum pada lapisan mesin pencari."""


class InvalidQueryError(SearchEngineError):
    """Kueri atau parameter tidak dapat diproses (dipetakan ke HTTP 400)."""


class EngineUnavailableError(SearchEngineError):
    """Proyek, indeks, dependensi, atau data evaluasi Peran B tidak tersedia."""


# ---------------------------------------------------------------------------
# Lokasi proyek Peran B
# ---------------------------------------------------------------------------


def _looks_like_engine_dir(path: Path) -> bool:
    return (path / "src" / "search.py").is_file() and (path / "config.yaml").is_file()


def resolve_engine_dir() -> Path:
    """Temukan folder proyek Peran B yang akan dipakai sebagai mesin pencari."""
    env_value = os.getenv(ENGINE_ENV_VAR, "").strip()
    if env_value:
        env_path = Path(env_value).expanduser()
        if _looks_like_engine_dir(env_path):
            return env_path.resolve()
        raise EngineUnavailableError(
            f"{ENGINE_ENV_VAR} menunjuk ke '{env_path}', tetapi src/search.py atau "
            "config.yaml tidak ditemukan di sana."
        )

    backend_dir = Path(__file__).resolve().parent
    candidates = [
        backend_dir / ENGINE_FOLDER_NAME,
        backend_dir.parent / ENGINE_FOLDER_NAME,
    ]
    for candidate in candidates:
        if _looks_like_engine_dir(candidate):
            return candidate.resolve()

    searched = "; ".join(str(candidate) for candidate in candidates)
    raise EngineUnavailableError(
        f"Proyek {ENGINE_FOLDER_NAME} tidak ditemukan. Set {ENGINE_ENV_VAR} ke folder "
        f"proyek tersebut atau salin foldernya ke salah satu lokasi berikut: {searched}"
    )


# ---------------------------------------------------------------------------
# Pemuatan mesin (sekali per proses)
# ---------------------------------------------------------------------------

_STATE: dict[str, Any] | None = None
_STATE_LOCK = threading.Lock()


def _load_engine() -> dict[str, Any]:
    global _STATE
    if _STATE is not None:
        return _STATE

    with _STATE_LOCK:
        if _STATE is not None:
            return _STATE

        engine_dir = resolve_engine_dir()
        src_dir = engine_dir / "src"
        src_str = str(src_dir)
        if src_str not in sys.path:
            sys.path.insert(0, src_str)

        try:
            search_module = importlib.import_module("search")
            preprocess_module = importlib.import_module("preprocess")
            ranking_module = importlib.import_module("ranking")
            config_module = importlib.import_module("config")
            indexer_module = importlib.import_module("indexer")
        except ImportError as exc:
            raise EngineUnavailableError(
                "Gagal mengimpor modul Peran B. Pastikan dependensi backend sudah "
                f"terpasang (pip install -r requirements.txt): {exc}"
            ) from exc

        try:
            cfg = config_module.load_config()
            index = indexer_module.load_index(cfg)
        except Exception as exc:  # noqa: BLE001 - pesan asli Peran B diteruskan ke pengguna
            raise EngineUnavailableError(
                f"Gagal memuat indeks Peran B dari '{engine_dir}': {exc}"
            ) from exc

        search_cfg = cfg.get("search", {})
        category_counts = Counter(
            str(doc.get("category") or "tidak diketahui").strip().lower()
            for doc in index["docs"]
        )
        state = {
            "engine_dir": engine_dir,
            "cfg": cfg,
            "index": index,
            "preprocess": preprocess_module.preprocess,
            "score_bm25": ranking_module.score_bm25,
            "score_tfidf": ranking_module.score_tfidf,
            "make_snippet": search_module.make_snippet,
            "snippet_words": int(search_cfg.get("snippet_words", 30)),
            "bm25": dict(cfg["bm25"]),
            "tfidf": dict(cfg["tfidf"]),
            "corpus_path": cfg["data"]["corpus"],
            "n_docs": int(index["n_docs"]),
            "vocab_size": len(index["postings"]),
            "category_counts": category_counts,
            "correction_cache": {},
        }
        _STATE = state
        return state


def warm_up() -> dict[str, Any]:
    """Muat indeks lebih awal (dipanggil saat startup FastAPI)."""
    _load_engine()
    return get_engine_info()


def get_engine_info() -> dict[str, Any]:
    """Informasi mesin untuk endpoint health/meta."""
    state = _load_engine()
    return {
        "engine": ENGINE_LABEL,
        "engine_ready": True,
        "corpus_size": state["n_docs"],
        "documents_indexed": state["n_docs"],
        "vocabulary": state["vocab_size"],
        "models": list(VALID_MODELS),
        "source": SOURCE_LABEL,
        "categories": [
            {"name": name, "count": count}
            for name, count in state["category_counts"].most_common()
        ],
        "bm25": state["bm25"],
        "tfidf": state["tfidf"],
        "engine_dir": str(state["engine_dir"]),
    }


# ---------------------------------------------------------------------------
# Pencarian
# ---------------------------------------------------------------------------


_TYPO_ALPHABET = "abcdefghijklmnopqrstuvwxyz"


def _edit_neighbors(word: str):
    """Semua string berjarak satu edit (hapus, tukar, ganti, sisip)."""
    for i in range(len(word)):
        yield word[:i] + word[i + 1 :]
    for i in range(len(word) - 1):
        if word[i] != word[i + 1]:
            yield word[:i] + word[i + 1] + word[i] + word[i + 2 :]
    for i, current in enumerate(word):
        for char in _TYPO_ALPHABET:
            if char != current:
                yield word[:i] + char + word[i + 1 :]
    for i in range(len(word) + 1):
        prefix, suffix = word[:i], word[i:]
        for char in _TYPO_ALPHABET:
            yield prefix + char + suffix


def _find_typo_correction(state: dict[str, Any], token: str) -> str | None:
    """Cari term vocabulary terdekat untuk token yang tidak dikenal (di-cache)."""
    cache = state["correction_cache"]
    if token in cache:
        return cache[token]

    postings = state["index"]["postings"]
    max_dist = 1 if len(token) <= 8 else 2
    first_level = set(_edit_neighbors(token))
    matches = [term for term in first_level if term in postings]

    if not matches and max_dist >= 2:
        found: set[str] = set()
        for neighbor in first_level:
            for candidate in _edit_neighbors(neighbor):
                if candidate in postings and candidate not in found:
                    found.add(candidate)
                    matches.append(candidate)

    if not matches:
        cache[token] = None
        return None

    # Pilih term yang paling umum (document frequency terbesar), lalu alfabetis.
    best_term = min(matches, key=lambda term: (-len(postings[term][0]), term))
    cache[token] = best_term
    return best_term


def _prepare_query(
    state: dict[str, Any], query: str
) -> tuple[str, list[str], list[str], list[dict[str, str]], str]:
    if not isinstance(query, str) or not query.strip():
        raise InvalidQueryError("Query kosong. Masukkan kata kunci.")

    clean_query = query.strip()
    try:
        original_tokens = state["preprocess"](clean_query)
    except Exception as exc:  # noqa: BLE001
        raise InvalidQueryError(f"Query tidak dapat diproses: {exc}") from exc

    if not original_tokens:
        raise InvalidQueryError(
            "Query hanya berisi angka, simbol, atau kata umum. Coba kata kunci lain."
        )

    postings = state["index"]["postings"]
    tokens: list[str] = []
    corrections: list[dict[str, str]] = []
    seen_corrections: set[tuple[str, str]] = set()
    for token in original_tokens:
        replacement = token
        if token not in postings and len(token) >= MIN_TYPO_TOKEN_LENGTH:
            match = _find_typo_correction(state, token)
            if match and match != token:
                replacement = match
                pair = (token, match)
                if pair not in seen_corrections:
                    seen_corrections.add(pair)
                    corrections.append({"from": token, "to": match})
        tokens.append(replacement)
    corrected_query = " ".join(tokens)
    return clean_query, original_tokens, tokens, corrections, corrected_query


def _score_query(state: dict[str, Any], tokens: list[str], model: str) -> dict[int, float]:
    if model == "bm25":
        return state["score_bm25"](state["index"], tokens, **state["bm25"])
    return state["score_tfidf"](state["index"], tokens)


def _read_corpus_text(corpus_file: Any, offset: int) -> str:
    corpus_file.seek(offset)
    row = json.loads(corpus_file.readline().decode("utf-8"))
    return row.get("text") or ""


def _source_label(source_id: str | None) -> str:
    if not source_id or source_id == "wikipedia_id":
        return SOURCE_LABEL
    return source_id


def _build_results(
    state: dict[str, Any],
    tokens: list[str],
    page_items: list[tuple[int, float]],
    rank_offset: int,
    corpus_file: Any,
) -> list[dict[str, Any]]:
    docs = state["index"]["docs"]
    make_snippet = state["make_snippet"]
    snippet_words = state["snippet_words"]
    terms = set(tokens)
    results: list[dict[str, Any]] = []

    for position, (number, score) in enumerate(page_items):
        doc = docs[number]
        text = _read_corpus_text(corpus_file, int(doc["offset"]))
        source_id = doc.get("source") or "wikipedia_id"
        results.append(
            {
                "rank": rank_offset + position + 1,
                "id": doc["doc_id"],
                "doc_id": doc["doc_id"],
                "title": doc["title"],
                "category": doc.get("category") or "film",
                "score": round(float(score), 6),
                "snippet": make_snippet(text, terms, snippet_words) if text else "",
                "full_text": text,
                "source": _source_label(source_id),
                "source_id": source_id,
            }
        )
    return results


def _normalize_category(category: Any) -> str | None:
    """'all' / 'semua' / kosong berarti tanpa filter kategori."""
    if category is None:
        return None
    value = str(category).strip().lower()
    if value in ("", "all", "semua"):
        return None
    return value


def search_documents(
    query: str,
    model: str = "bm25",
    top_k: int = 10,
    page: int = 1,
    category: str | None = None,
) -> dict[str, Any]:
    """
    Cari dokumen relevan memakai mesin Peran B dan kembalikan satu halaman hasil.

    Skor dihitung oleh `ranking.score_bm25` / `ranking.score_tfidf`, snippet oleh
    `search.make_snippet`, dan teks lengkap dibaca dari corpus.jsonl berdasarkan
    offset dokumen di inverted index. Hanya dokumen pada halaman yang diminta
    yang snippet dan full_text-nya dibangun, sehingga halaman jauh tetap cepat.

    `category` (opsional) memfilter dokumen berdasarkan metadata kategori sebelum
    ranking dipotong per halaman; total_results dan peringkat mengikuti filter.
    """
    model_normalized = str(model).lower().strip()
    if model_normalized not in VALID_MODELS:
        raise InvalidQueryError("Model harus 'bm25' atau 'tfidf'.")

    try:
        top_k = max(1, min(int(top_k), MAX_TOP_K))
        page = max(1, int(page))
    except (TypeError, ValueError) as exc:
        raise InvalidQueryError("top_k dan page harus berupa bilangan bulat.") from exc

    category_normalized = _normalize_category(category)

    state = _load_engine()
    clean_query, _original_tokens, tokens, corrections, corrected_query = (
        _prepare_query(state, query)
    )
    scores = _score_query(state, tokens, model_normalized)

    if category_normalized is not None:
        docs = state["index"]["docs"]
        scores = {
            number: score
            for number, score in scores.items()
            if str(docs[number].get("category") or "").strip().lower() == category_normalized
        }

    total_results = len(scores)
    total_pages = math.ceil(total_results / top_k) if total_results else 0
    offset = (page - 1) * top_k

    page_items: list[tuple[int, float]] = []
    if offset < total_results:
        fetch_k = min(offset + top_k, total_results)
        # Kunci pengurutan sama dengan search.py Peran B: skor turun, lalu nomor dokumen.
        ranked = heapq.nsmallest(
            fetch_k, scores.items(), key=lambda item: (-item[1], item[0])
        )
        page_items = ranked[offset : offset + top_k]

    results: list[dict[str, Any]] = []
    if page_items:
        with open(state["corpus_path"], "rb") as corpus_file:
            results = _build_results(state, tokens, page_items, offset, corpus_file)

    return {
        "query": clean_query,
        "corrected_query": corrected_query,
        "corrections": corrections,
        "model": model_normalized,
        "category": category_normalized,
        "page": page,
        "top_k": top_k,
        "total_results": total_results,
        "total_pages": total_pages,
        "corpus_size": state["n_docs"],
        "results": results,
    }


def compare_searches(
    query: str,
    top_k: int = 10,
    category: str | None = None,
) -> dict[str, Any]:
    """Jalankan TF-IDF dan BM25 untuk kueri yang sama, lengkap dengan waktunya."""
    clean_query = str(query).strip()
    top_k = max(1, min(int(top_k), MAX_TOP_K))

    started = perf_counter()
    tfidf_payload = search_documents(
        clean_query, model="tfidf", top_k=top_k, page=1, category=category
    )
    tfidf_ms = (perf_counter() - started) * 1000.0

    started = perf_counter()
    bm25_payload = search_documents(
        clean_query, model="bm25", top_k=top_k, page=1, category=category
    )
    bm25_ms = (perf_counter() - started) * 1000.0

    return {
        "query": clean_query,
        "corrected_query": tfidf_payload["corrected_query"],
        "corrections": tfidf_payload["corrections"],
        "top_k": top_k,
        "category": tfidf_payload["category"],
        "corpus_size": tfidf_payload["corpus_size"],
        "execution_time_ms": {
            "tfidf": round(tfidf_ms, 3),
            "bm25": round(bm25_ms, 3),
        },
        "execution_time_s": {
            "tfidf": round(tfidf_ms / 1000.0, 6),
            "bm25": round(bm25_ms / 1000.0, 6),
        },
        "total_results": {
            "tfidf": tfidf_payload["total_results"],
            "bm25": bm25_payload["total_results"],
        },
        "tfidf": tfidf_payload["results"],
        "bm25": bm25_payload["results"],
    }


# ---------------------------------------------------------------------------
# Evaluasi (membaca hasil evaluasi qrels milik Peran B)
# ---------------------------------------------------------------------------

SUMMARY_METRICS: list[tuple[str, str, str, str]] = [
    ("precision_at_5", "mean_P@5", "Precision@5", "LEBIH PRESISI"),
    ("recall_at_5", "mean_R@5", "Recall@5", "CAKUPAN"),
    ("f1_at_5", "mean_F1@5", "F1@5", "KESEIMBANGAN"),
    ("map", "MAP", "Mean Average Precision (MAP)", "PERINGKAT"),
    ("mrr_at_100", "MRR@100", "MRR@100", "RELEVANSI"),
]

EVALUATION_FILES = (
    "queries.csv",
    "qrels.csv",
    "metrics_summary.csv",
    "metrics_per_query.csv",
)


def _read_csv_rows(path: Path) -> list[dict[str, str]]:
    with path.open("r", encoding="utf-8-sig", newline="") as handle:
        return list(csv.DictReader(handle))


def _to_float(value: Any, default: float = 0.0) -> float:
    try:
        return float(value)
    except (TypeError, ValueError):
        return default


def _to_int(value: Any, default: int = 0) -> int:
    try:
        return int(float(value))
    except (TypeError, ValueError):
        return default


def _query_metric_dict(row: dict[str, str]) -> dict[str, float]:
    # Simpan 6 desimal agar pembulatan 3 desimal di frontend tidak mengalami double rounding.
    return {
        "precision_at_5": round(_to_float(row.get("P@5")), 6),
        "recall_at_5": round(_to_float(row.get("R@5")), 6),
        "f1_at_5": round(_to_float(row.get("F1@5")), 6),
        "map": round(_to_float(row.get("AP@100")), 6),
        "mrr_at_100": round(_to_float(row.get("RR@100")), 6),
    }


def evaluate_models() -> dict[str, Any]:
    """
    Baca hasil evaluasi Peran B dari folder `evaluation/`.

    Sumber angka:
    - metrics_summary.csv  : rata-rata Precision@5, Recall@5, F1@5, MAP, MRR@100
    - metrics_per_query.csv: skor tiap model untuk setiap kueri uji
    - queries.csv          : teks kueri dan kriteria relevansi
    - qrels.csv            : jumlah pasangan kueri-dokumen yang dinilai
    """
    state = _load_engine()
    evaluation_dir = state["engine_dir"] / "evaluation"
    missing = [name for name in EVALUATION_FILES if not (evaluation_dir / name).is_file()]
    if missing:
        raise EngineUnavailableError(
            f"File evaluasi Peran B tidak lengkap di '{evaluation_dir}': {', '.join(missing)}"
        )

    try:
        summary_rows = {
            row["model"].strip(): row
            for row in _read_csv_rows(evaluation_dir / "metrics_summary.csv")
            if row.get("model")
        }
        per_query_rows = _read_csv_rows(evaluation_dir / "metrics_per_query.csv")
        query_rows = _read_csv_rows(evaluation_dir / "queries.csv")
        qrels_rows = _read_csv_rows(evaluation_dir / "qrels.csv")
    except Exception as exc:  # noqa: BLE001
        raise EngineUnavailableError(f"Gagal membaca file evaluasi Peran B: {exc}") from exc

    for model in ("tfidf", "bm25"):
        if model not in summary_rows:
            raise EngineUnavailableError(
                f"Model '{model}' tidak ditemukan di metrics_summary.csv."
            )

    metrics: dict[str, dict[str, Any]] = {}
    for key, column, label, delta_label in SUMMARY_METRICS:
        tfidf_value = _to_float(summary_rows["tfidf"].get(column))
        bm25_value = _to_float(summary_rows["bm25"].get(column))
        delta_percent = (
            (bm25_value - tfidf_value) / tfidf_value * 100.0 if tfidf_value > 0 else 0.0
        )
        metrics[key] = {
            "label": label,
            "tfidf": round(tfidf_value, 6),
            "bm25": round(bm25_value, 6),
            "delta_percent": round(delta_percent, 2),
            "delta_label": delta_label,
            "leader": "bm25"
            if bm25_value > tfidf_value
            else ("tfidf" if tfidf_value > bm25_value else "tie"),
        }

    per_query: dict[tuple[str, str], dict[str, str]] = {}
    for row in per_query_rows:
        query_id = (row.get("query_id") or "").strip()
        model = (row.get("model") or "").strip().lower()
        if query_id and model:
            per_query[(query_id, model)] = row

    qrels_counts: dict[str, dict[str, int]] = {}
    for row in qrels_rows:
        query_id = (row.get("query_id") or "").strip()
        if not query_id:
            continue
        info = qrels_counts.setdefault(query_id, {"total": 0, "relevant": 0})
        info["total"] += 1
        if _to_int(row.get("relevance")) > 0:
            info["relevant"] += 1

    queries: list[dict[str, Any]] = []
    for query_row in query_rows:
        query_id = (query_row.get("query_id") or "").strip()
        tfidf_row = per_query.get((query_id, "tfidf"))
        bm25_row = per_query.get((query_id, "bm25"))
        if not tfidf_row or not bm25_row:
            continue
        qrels_info = qrels_counts.get(query_id, {"total": 0, "relevant": 0})
        queries.append(
            {
                "query_id": query_id,
                "query": (query_row.get("query") or bm25_row.get("query") or "").strip(),
                "relevance_criteria": (query_row.get("relevance_criteria") or "").strip(),
                "relevant_count": _to_int(bm25_row.get("relevant_total")),
                "qrels_count": qrels_info["total"],
                "tfidf": _query_metric_dict(tfidf_row),
                "bm25": _query_metric_dict(bm25_row),
            }
        )

    return {
        "benchmark": "qrels",
        "source": f"{ENGINE_LABEL}/evaluation",
        "corpus_size": state["n_docs"],
        "total_test_queries": len(queries),
        "qrels_count": sum(info["total"] for info in qrels_counts.values()),
        "cutoffs": {"precision": 5, "recall": 5, "f1": 5, "map": 100, "mrr": 100},
        "metrics": metrics,
        "queries": queries,
    }


__all__ = [
    "ENGINE_ENV_VAR",
    "ENGINE_FOLDER_NAME",
    "ENGINE_LABEL",
    "EngineUnavailableError",
    "InvalidQueryError",
    "SearchEngineError",
    "compare_searches",
    "evaluate_models",
    "get_engine_info",
    "resolve_engine_dir",
    "search_documents",
    "warm_up",
]
