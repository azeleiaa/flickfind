# FlickFind IR — Movie Information Retrieval Search Engine

Aplikasi web **fullstack** untuk menelusuri korpus teks film (Wikipedia Indonesia) dan membandingkan dua model ranking: **BM25** dan **TF-IDF**. Antarmuka mengikuti gaya visual Y2K editorial dari desain referensi: latar grid krem-merah muda, aksen merah `#C8102E`, tipografi Orbitron / Inter / IBM Plex Mono, kartu bergaris hitam dengan bayangan jingga, badge peringkat, dan badge skor relevansi.

Aplikasi terdiri dari tiga halaman/tab:

1. **Pencarian** — pencarian teks dengan highlight kata kunci, toggle model BM25/TF-IDF, modal sinopsis lengkap, dan pagination.
2. **Bandingkan Model** — perbandingan ranking TF-IDF (kiri) vs BM25 (kanan) secara side-by-side.
3. **Evaluasi** — empat kartu metrik (Precision@10, Recall@100, MAP, nDCG@10) dan tabel skor per kueri uji.

---

## Struktur Proyek

```text
flickfind-ir/
├── backend/
│   ├── main.py            # FastAPI app + CORS + endpoint /api/search, /api/compare, /api/evaluation
│   ├── search_engine.py   # Dataset dummy, tokenisasi, scoring BM25/TF-IDF, snippet, benchmark evaluasi
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/    # Header, Footer, SearchBar, ResultCard, ResultDetailModal, dll.
│   │   ├── pages/         # SearchPage, ComparePage, EvaluationPage
│   │   ├── lib/           # api.js, text.js (highlight), format.js, constants.js
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── index.html
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   ├── vite.config.js
│   └── package.json
└── README.md
```

---

## Prasyarat

- **Python 3.10+**
- **Node.js 18+** dan npm

---

## Menjalankan Backend

```bash
cd backend

# Buat & aktifkan virtual environment
python -m venv .venv
# Windows (PowerShell):
.\.venv\Scripts\Activate.ps1
# macOS/Linux:
# source .venv/bin/activate

# Install dependensi
pip install -r requirements.txt

# Jalankan server
uvicorn main:app --reload --port 8000
```

- API berjalan di `http://localhost:8000`
- Dokumentasi Swagger interaktif: `http://localhost:8000/docs`
- Health check: `http://localhost:8000/api/health`

> Jika PowerShell menolak aktivasi venv, jalankan langsung tanpa aktivasi:
> `.\.venv\Scripts\python.exe -m uvicorn main:app --reload --port 8000`

---

## Menjalankan Frontend

Buka terminal baru:

```bash
cd frontend
npm install
npm run dev
```

- Buka `http://localhost:5173` di browser.
- Pastikan backend sudah menyala di port `8000`. Jika backend berada di alamat lain, salin `frontend/.env.example` menjadi `frontend/.env` lalu ubah `VITE_API_BASE_URL`.

Build produksi:

```bash
npm run build
npm run preview
```

---

## Endpoint API

| Method | Endpoint | Parameter | Keterangan |
| --- | --- | --- | --- |
| `GET` | `/api/search` | `q` (wajib), `model` (`bm25` atau `tfidf`; default `bm25`), `top_k=10`, `page=1` | Pencarian satu model. `top_k` berlaku sebagai ukuran halaman. |
| `GET` | `/api/compare` | `q` (wajib), `top_k=10` | Menjalankan TF-IDF dan BM25 sekaligus. |
| `GET` | `/api/evaluation` | — | Metrik evaluasi + rincian per kueri uji. |

Contoh:

```bash
curl "http://localhost:8000/api/search?q=film%20horor%20indonesia&model=bm25&top_k=10&page=1"
curl "http://localhost:8000/api/compare?q=Sutradara%20Christopher%20Nolan&top_k=10"
curl "http://localhost:8000/api/evaluation"
```

### Bentuk Respons `/api/search`

```json
{
  "query": "film horor indonesia",
  "model": "bm25",
  "execution_time_ms": 0.8,
  "total_results": 4,
  "total_pages": 1,
  "page": 1,
  "top_k": 10,
  "corpus_size": 15,
  "results": [
    {
      "rank": 1,
      "id": "pengabdi-setan-2017",
      "title": "Pengabdi Setan (2017)",
      "score": 3.3183,
      "snippet": "Pengabdi Setan adalah film horor Indonesia tahun 2017 ...",
      "full_text": "Pengabdi Setan adalah film horor Indonesia tahun 2017 yang ditulis ...",
      "source": "Wikipedia Indonesia"
    }
  ]
}
```

- `execution_time_ms` diukur nyata dengan `time.perf_counter()`.
- `rank` dihitung global lintas halaman (halaman 2 dimulai dari `#11` untuk `top_k=10`).
- `total_results` adalah jumlah seluruh dokumen yang cocok sebelum dipotong per halaman.
- Jika `page` melebihi `total_pages`, `results` berisi array kosong.

### Bentuk Respons `/api/compare`

```json
{
  "query": "Sutradara Christopher Nolan",
  "top_k": 10,
  "corpus_size": 15,
  "execution_time_ms": { "tfidf": 1.2, "bm25": 0.9 },
  "tfidf": [ { "rank": 1, "title": "Oppenheimer (2023)", "score": 0.3825, "...": "..." } ],
  "bm25":  [ { "rank": 1, "title": "Inception (2010)", "score": 2.8546, "...": "..." } ]
}
```

### Bentuk Respons `/api/evaluation`

```json
{
  "benchmark": "simulasi",
  "corpus_size": 15,
  "total_test_queries": 10,
  "cutoffs": { "precision": 10, "recall": 100, "ndcg": 10 },
  "metrics": {
    "precision_at_10": { "label": "Precision@10", "tfidf": 0.76, "bm25": 0.84, "delta_percent": 10.53, "delta_label": "LEBIH PRESISI", "leader": "bm25" },
    "recall_at_100": { "label": "Recall@100", "tfidf": 0.845, "bm25": 0.912, "delta_percent": 7.93, "delta_label": "CAKUPAN", "leader": "bm25" },
    "map": { "label": "Mean Average Precision (MAP)", "tfidf": 0.7041, "bm25": 0.788, "delta_percent": 11.92, "delta_label": "PERINGKAT", "leader": "bm25" },
    "ndcg_at_10": { "label": "nDCG@10", "tfidf": 0.791, "bm25": 0.865, "delta_percent": 9.36, "delta_label": "RELEVANSI", "leader": "bm25" }
  },
  "queries": [
    { "query": "Film horor Indonesia", "relevant_count": 5, "tfidf": { "...": 0.0 }, "bm25": { "...": 0.0 } }
  ]
}
```

---

## Catatan Implementasi

### Dataset & Mesin Pencarian (`backend/search_engine.py`)

- Korpus dummy berisi **15 film** (7 film Indonesia, 5 film garapan Christopher Nolan, 3 film animasi keluarga). Setiap dokumen memiliki `id`, `title`, `text` (sinopsis panjang), dan `source` (`"Wikipedia Indonesia"`).
- **Tokenisasi & normalisasi**: huruf kecil, hapus diakritik/tanda baca, buang stopword, gabungkan sinonim/varian kata (mis. `sutradara` ↔ `disutradarai`, `pemenang` ↔ `memenangkan`).
- **Filter**: dokumen yang memenuhi semua kata kunci diutamakan; jika tidak ada, sistem jatuh ke pencocokan parsial agar kueri spesifik tetap mendapat saran. Istilah umum seperti `film` diabaikan saat ada kata kunci lain (tetapi tetap berfungsi jika kueri hanya `film`).
- **Bobot judul**: token judul diberi bobot 2×.
- **BM25**: `k1 = 1.5`, `b = 0.75`, IDF `ln(1 + (N - df + 0.5) / (df + 0.5))`.
- **TF-IDF**: `tf` mentah × IDF `ln((N + 1) / (df + 1)) + 1`, dinormalisasi kosinus (L2).
- Karena karakter formula berbeda, urutan ranking dapat berubah. Contoh:
  - `Sutradara Christopher Nolan` → TF-IDF: **Oppenheimer** #1, BM25: **Inception** #1.
  - `Film animasi keluarga` → TF-IDF: **Spirited Away** #1, BM25: **Coco** #1.
- **Snippet dinamis** (`build_snippet`): memilih jendela ±270 karakter di sekitar kemunculan frasa/kata kunci dengan bobot tertinggi, lalu memotong rapi di batas kata.
- **Pagination**: gunakan kueri `film` untuk melihat 15 hasil terbagi menjadi 2 halaman (10 + 5).

### Keyword Highlighting (Frontend)

- `src/lib/text.js` memecah snippet/full_text menjadi segmen dan membungkus kecocokan dengan `<mark>` bergaya stabilo jingga.
- Frasa utuh (mis. `sutradara Christopher Nolan`) diprioritaskan, lalu kata kunci individual; aman terhadap karakter regex karena semua token di-escape dan dirender sebagai teks React (tanpa `dangerouslySetInnerHTML`).

### Evaluasi

- Data evaluasi di `/api/evaluation` adalah **benchmark simulasi 10 kueri uji** (placeholder) yang dirancang agar tampilan dan alur integrasi siap. Ringkasan metrik dihitung sebagai rata-rata skor seluruh kueri pada `EVALUATION_BENCHMARK` di `search_engine.py`.
- Saat tim mengintegrasikan modul evaluasi/korpus asli, cukup ganti `EVALUATION_BENCHMARK` (atau sambungkan fungsi `evaluate_models`) tanpa mengubah kontrak API dan frontend.

### State & Error Handling

- **Loading**: skeleton cards pada Pencarian/Bandingkan dan skeleton kartu+tabel pada Evaluasi.
- **Empty state**: panduan pencarian sebelum kueri pertama, empty state perbandingan, dan tampilan "tidak ada hasil" untuk kueri tanpa hasil.
- **Error**: jika backend mati, muncul panel "Backend belum menyala" berisi alamat API, perintah menjalankan Uvicorn, dan tombol **Coba Lagi**.
- Permintaan lama otomatis dibatalkan (`AbortController`) saat pengguna memulai pencarian baru; error pengguna ditangani dengan batas waktu 12 detik.

### Integrasi Modul Algoritma Tim

`search_engine.py` sengaja dibuat mandiri tanpa dependensi eksternal. Untuk mengganti algoritma, pertahankan kontrak fungsi berikut:

- `search_documents(query, model="bm25", top_k=10, page=1)` → dict dengan `results` berisi `rank`, `id`, `title`, `score`, `snippet`, `full_text`, `source`.
- `compare_searches(query, top_k=10)`.
- `evaluate_models()`.

`main.py` hanya mengurus validasi parameter, pengukuran waktu, dan format respons; `frontend` hanya bergantung pada bentuk JSON tersebut.

---

## Troubleshooting

| Masalah | Solusi |
| --- | --- |
| Frontend menampilkan "Backend belum menyala" | Jalankan `uvicorn main:app --reload --port 8000` dari folder `backend`. |
| Port 8000 sudah dipakai | Jalankan backend di port lain, mis. `uvicorn main:app --reload --port 8001`, lalu set `VITE_API_BASE_URL=http://localhost:8001` di `frontend/.env` dan restart Vite. |
| Port 5173 sudah dipakai | Vite otomatis memilih port berikutnya; atau jalankan `npm run dev -- --port 5174`. CORS backend mengizinkan semua origin `localhost`/`127.0.0.1`. |
| `python` tidak dikenali (Windows) | Gunakan `py -3` atau path Python yang terpasang, mis. `C:\laragon\bin\python\python-3.10\python.exe`. |
