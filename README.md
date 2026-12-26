# FlickFind IR — Movie Information Retrieval Search Engine

Aplikasi web **fullstack** untuk menelusuri korpus teks film Wikipedia Indonesia dan membandingkan dua model ranking: **BM25** dan **TF-IDF**. Backend terhubung langsung ke proyek **Mini-Search-Engine-Peran-B-Final** (indeks dan ranking siap pakai).

Dokumen ini mencakup pekerjaan **Peran C (Backend API & Antarmuka Web)**. Bagian evaluasi kualitas retrieval (penyusunan query uji baru, qrels, skrip evaluasi, laporan, dan slide) adalah lingkup **Peran D** dan tidak dibuat di sini. Halaman Evaluasi di frontend hanya menampilkan data `evaluation/` yang sudah tersedia di folder Peran B.

Antarmuka mengikuti gaya visual Y2K editorial dari desain referensi: latar grid krem-merah muda, aksen merah `#C8102E`, tipografi Orbitron / Plus Jakarta Sans / IBM Plex Mono, kartu bergaris hitam dengan bayangan jingga, badge peringkat, dan badge skor relevansi.

Tiga halaman/tab:

1. **Pencarian** — pencarian teks pada 20.279 dokumen, highlight kata kunci, toggle model BM25/TF-IDF, pilihan top-k, filter kategori, modal teks lengkap, dan pagination.
2. **Bandingkan Model** — perbandingan ranking TF-IDF (kiri) vs BM25 (kanan) secara side-by-side.
3. **Evaluasi** — menampilkan metrik qrels dari data `evaluation/` Peran B (Precision@5, Recall@5, MAP, MRR@100, plus F1@5 di catatan tabel).

---

## 1. Lingkungan

| Komponen | Versi / pustaka |
| --- | --- |
| Python | 3.10+ |
| Backend | FastAPI, Uvicorn, PySastrawi 1.2.1, PyYAML |
| Frontend | Node.js 18+, React 18, Vite 6, Tailwind CSS 3, Lucide React, Plus Jakarta Sans (Fontsource) |
| Pengujian API | `unittest` + `httpx2` (lewat `fastapi.testclient`) |
| Mesin pencari | Folder `Mini-Search-Engine-Peran-B-Final` (Peran B) beserta `data/index.pkl` |

Instalasi dependensi:

```powershell
cd C:\Projects\flickfind-ir\backend
& 'C:\laragon\bin\python\python-3.10\python.exe' -m venv .venv   # sekali saja di komputer ini
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
```

`requirements.txt` berisi dependensi runtime; `requirements-dev.txt` menambahkan `httpx2` untuk pengujian API.

> Di komputer ini `python` mengarah ke alias Microsoft Store, jadi gunakan `.\.venv\Scripts\python.exe` atau `C:\laragon\bin\python\python-3.10\python.exe`.

---

## 2. Data

| Item | Keterangan |
| --- | --- |
| Sumber | Wikipedia Indonesia, snapshot 1 November 2023 (CC BY-SA 3.0) |
| Korpus | 20.279 dokumen film (`data/corpus.jsonl` di folder Peran B) |
| Kolom korpus | `id`, `title`, `text`, `category`, `source` |
| Kategori | `film` (20.279 dokumen) |
| Preprocessed | `data/preprocessed_corpus.jsonl` (token Sastrawi) |
| Indeks | `data/index.pkl` (inverted index + offset byte dokumen) |
| Vocabulary | 147.768 term |
| Model | BM25 (`k1=1.2`, `b=0.75`) dan TF-IDF cosine (TF mentah, IDF `log10`) |
| Evaluasi (data Peran B) | `evaluation/queries.csv` (10 kueri uji), `qrels.csv` (151 pasangan), `metrics_summary.csv`, `metrics_per_query.csv` |

Lisensi: konten Wikipedia Indonesia menggunakan **CC BY-SA 3.0**; atribusi wajib dicantumkan pada laporan/demo.

Lokasi folder Peran B dicari dengan urutan:

1. Environment variable `SEARCH_ENGINE_DIR` (jika diisi, lokasi ini wajib valid)
2. `backend/Mini-Search-Engine-Peran-B-Final`
3. `Mini-Search-Engine-Peran-B-Final` di root repo (sejajar `backend` dan `frontend`)

Folder `~/Downloads` tidak lagi diperiksa. Jika folder berada di tempat lain:

```powershell
$env:SEARCH_ENGINE_DIR = "D:\kuliah\Mini-Search-Engine-Peran-B-Final"
```

---

## 3. Perintah

### Menjalankan backend

```powershell
cd C:\Projects\flickfind-ir\backend
.\.venv\Scripts\python.exe -m uvicorn main:app --reload --port 8000
```

- API: `http://localhost:8000`
- Swagger: `http://localhost:8000/docs`
- Health check (status mesin, ukuran korpus, kategori, parameter model): `http://localhost:8000/api/health`

Indeks Peran B dimuat sekali saat startup (sekitar 0,6 detik).

### Menjalankan frontend

```powershell
cd C:\Projects\flickfind-ir\frontend
npm install
npm run dev
```

Buka `http://localhost:5173`. Jika backend berada di alamat lain, salin `frontend/.env.example` menjadi `frontend/.env` lalu ubah `VITE_API_BASE_URL`.

Build produksi:

```powershell
npm run build
npm run preview
```

### Menjalankan pengujian fungsional API

```powershell
cd C:\Projects\flickfind-ir\backend
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

`backend/tests/test_api.py` berisi 15 pengujian untuk endpoint, kontrak hasil, pagination, perubahan top-k, filter kategori, query kosong/stopword, istilah tidak dikenal, perbandingan model, dan keterbacaan `/api/evaluation`.

### Membangun ulang indeks (hanya jika data Peran B berubah)

```powershell
cd <folder Mini-Search-Engine-Peran-B-Final>
python src/indexer.py
```

---

## 4. Konfigurasi

| Pengaturan | Lokasi | Nilai |
| --- | --- | --- |
| Model default | `frontend/src/pages/SearchPage.jsx` | `bm25` |
| Pilihan top-k di UI | `frontend/src/lib/constants.js` (`TOP_K_OPTIONS`) | `5`, `10`, `20` (default `10`) |
| Batas `top_k` API | `backend/main.py` | `1` sampai `50` |
| Filter kategori | `GET /api/search?category=film` | kosong / `all` = semua kategori |
| Parameter BM25 & TF-IDF | `config.yaml` di folder Peran B | `k1=1.2`, `b=0.75`; TF `raw`, `log_base=10` |
| Lokasi data Peran B | env `SEARCH_ENGINE_DIR` | lihat bagian Data |
| URL backend untuk frontend | `frontend/.env` (`VITE_API_BASE_URL`) | default `http://localhost:8000` |
| CORS | `backend/main.py` | semua origin `localhost`/`127.0.0.1` |
| Waktu permintaan frontend | `frontend/src/lib/api.js` | 12 detik |

Catatan: jobdesc Peran B menyebut BM25 `k1=1.5`; implementasi Peran B saat ini memakai `k1=1.2` dari `config.yaml` dan nilai itu yang dibaca backend. Penyesuaian parameter adalah keputusan Peran B, bukan bagian backend Peran C.

---

## 5. Keluaran

| Keluaran | Lokasi |
| --- | --- |
| Kode backend API | `backend/main.py` (setara `app.py`) |
| Jembatan ke mesin Peran B | `backend/search_engine.py` |
| Pengujian fungsional API | `backend/tests/test_api.py` |
| Aplikasi frontend | `frontend/` (build produksi ke `frontend/dist/`) |
| Indeks yang dipakai | `data/index.pkl` di folder Peran B (dibaca, tidak diubah) |
| Data evaluasi yang ditampilkan | `evaluation/*.csv` di folder Peran B (dibaca, tidak diubah) |
| Tangkapan demo / video | disiapkan tim saat demo UAS (di luar repo ini) |

---

## Fitur Peran C dan Kesesuaian Requirement

| Requirement (Jobdesc Peran C & PDF Pertemuan 14–15) | Implementasi |
| --- | --- |
| REST API FastAPI, `GET /api/search?q=...&model=tfidf\|bm25&top_k=10` memanggil mesin Peran B | `backend/main.py` + `backend/search_engine.py` (`search_documents`, `compare_searches`) |
| Kotak input pencarian + tombol Cari (Enter juga bisa) | `SearchBar` di halaman Pencarian dan Bandingkan |
| Toggle model TF-IDF vs BM25 | `ModelToggle` di halaman Pencarian; toggle juga bisa memicu ulang pencarian |
| Informasi waktu pencarian **dalam detik** | Status bar: `(0.025 detik)`; kolom perbandingan: `0.025 DETIK`; API menyediakan `execution_time_s` dan `execution_time_ms` |
| Kartu hasil: Judul, Kategori, Skor Relevansi, Snippet | `ResultCard` menampilkan judul, badge `KATEGORI: FILM`, `Skor: ...`, snippet, sumber |
| Highlight kata kunci di snippet | `HighlightedText` (`<mark>` stabilo jingga), frasa utuh diprioritaskan |
| Mode perbandingan TF-IDF vs BM25 side-by-side | Halaman **Bandingkan Model** (`/api/compare`) |
| Responsif, berjalan lokal tanpa error | Diuji 320 px sampai desktop; build produksi berhasil; tidak ada overflow horizontal |
| Query kosong memberi pesan jelas | Pesan validasi di bawah kotak pencarian: "Masukkan kata kunci pencarian terlebih dahulu..." |
| Istilah tidak dikenal tidak gagal, hasil kosong | `qwxzv` menghasilkan HTTP 200, `total_results: 0`, empty state "Tidak ada dokumen yang cocok" |
| Query hanya stopword/angka/simbol | HTTP 400 dengan pesan Peran B, panel "Kueri Tidak Dapat Diproses" |
| Top-k berubah, jumlah hasil mengikuti | Kontrol `TOP-K: 5 / 10 / 20`, pagination dan peringkat global dihitung ulang |
| Filter aktif hanya menampilkan dokumen sesuai | Dropdown `KATEGORI` (dari `/api/health`), parameter `category` di API, status bar menandai filter aktif |
| Keterangan dataset dan model ranking | Strip "Dataset" dan "Model ranking" di empty state, plus status bar korpus dan footer |
| Pesan backend mati | Panel "Backend belum menyala" dengan perintah Uvicorn dan tombol **Coba Lagi** |

---

## Struktur Proyek

```text
flickfind-ir/
├── backend/
│   ├── main.py               # FastAPI + CORS + endpoint /api/search, /api/compare, /api/evaluation, /api/health
│   ├── search_engine.py      # Jembatan ke mesin Peran B: ranking, filter, pagination, full_text, evaluasi
│   ├── requirements.txt      # FastAPI, Uvicorn, PySastrawi, PyYAML
│   ├── requirements-dev.txt  # + httpx2 untuk pengujian
│   ├── tests/test_api.py     # Pengujian fungsional API (Peran C)
│   └── .venv/                # Virtual environment lokal (tidak di-commit)
├── frontend/
│   ├── src/
│   │   ├── components/       # Header, Footer, SearchBar, ModelToggle, ResultCard, CompareCard,
│   │   │                     # CategoryBadge, ResultDetailModal, Pagination, StatePanels, Skeletons, dll.
│   │   ├── pages/            # SearchPage, ComparePage, EvaluationPage
│   │   ├── lib/              # api.js, text.js (highlight), format.js, constants.js
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── index.html
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   ├── vite.config.js
│   └── package.json
├── .gitignore
└── README.md
```

---

## Endpoint API

| Method | Endpoint | Parameter | Keterangan |
| --- | --- | --- | --- |
| `GET` | `/api/search` | `q` (wajib), `model` (`bm25` atau `tfidf`; default `bm25`), `top_k=10` (1–50), `page=1`, `category` (opsional) | Pencarian satu model. `top_k` adalah ukuran halaman. `category` memfilter kategori sebelum ranking dipotong. |
| `GET` | `/api/document/{id}` | `id` dokumen hasil pencarian | Mengambil metadata dan `full_text` satu dokumen; `404` jika ID tidak ada. |
| `GET` | `/api/compare` | `q` (wajib), `top_k=10`, `category` (opsional) | Menjalankan TF-IDF dan BM25 sekaligus. |
| `GET` | `/api/evaluation` | — | Metrik qrels dari `evaluation/` Peran B + rincian per kueri uji. |
| `GET` | `/api/health` | — | Status mesin, ukuran korpus, kategori, parameter model, folder mesin. |

Contoh:

```bash
curl "http://localhost:8000/api/search?q=film%20horor%20joko%20anwar&model=bm25&top_k=10&page=1"
curl "http://localhost:8000/api/search?q=laskar%20pelangi&model=tfidf&top_k=5&category=film"
curl "http://localhost:8000/api/document/doc_019354"
curl "http://localhost:8000/api/compare?q=laskar%20pelangi&top_k=10"
curl "http://localhost:8000/api/evaluation"
curl "http://localhost:8000/api/health"
```

### Bentuk Respons `/api/search`

```json
{
  "query": "film horor joko anwar",
  "model": "bm25",
  "category": null,
  "execution_time_ms": 25.3,
  "execution_time_s": 0.0253,
  "total_results": 17525,
  "total_pages": 1753,
  "page": 1,
  "top_k": 10,
  "corpus_size": 20279,
  "results": [
    {
      "rank": 1,
      "id": "doc_019354",
      "doc_id": "doc_019354",
      "title": "Joko Anwar",
      "category": "film",
      "score": 20.882401,
      "snippet": "... The Hollywood Reporter menulis bahwa film Joko Anwar ini akan ...",
      "source": "Wikipedia Indonesia",
      "source_id": "wikipedia_id"
    }
  ]
}
```

- `execution_time_ms` dan `execution_time_s` diukur nyata dengan `time.perf_counter()`; frontend menampilkan nilai detik.
- `category` berisi filter yang diterapkan (`null` jika tanpa filter). Kategori yang tidak ada di korpus menghasilkan `total_results: 0`, bukan error.
- `doc_id` dari Peran B dipetakan ke `id` (keduanya disertakan).
- `source` `"wikipedia_id"` ditampilkan sebagai `"Wikipedia Indonesia"`; nilai aslinya ada di `source_id`.
- `rank` dihitung global lintas halaman (halaman 2 dimulai dari `#11` untuk `top_k=10`).
- `total_results` adalah jumlah dokumen berskor > 0 yang lolos filter kategori.
- `full_text` tidak disertakan pada `/api/search` maupun `/api/compare`; gunakan `/api/document/{id}` untuk mengambilnya.
- Kueri kosong, hanya stopword, atau hanya angka/simbol menghasilkan HTTP `400` dengan pesan dari Peran B.

### Bentuk Respons `/api/document/{id}`

```json
{
  "id": "doc_019354",
  "doc_id": "doc_019354",
  "title": "Joko Anwar",
  "category": "film",
  "source": "Wikipedia Indonesia",
  "source_id": "wikipedia_id",
  "full_text": "Joko Anwar, S.T. () adalah sutradara, pemeran, penulis skenario, ..."
}
```

`full_text` dibaca dari `corpus.jsonl` berdasarkan offset dokumen di `index.pkl`. ID yang tidak ada di indeks menghasilkan HTTP `404`.

### Bentuk Respons `/api/compare`

```json
{
  "query": "laskar pelangi",
  "top_k": 10,
  "category": null,
  "corpus_size": 20279,
  "execution_time_ms": { "tfidf": 8.9, "bm25": 7.1 },
  "execution_time_s": { "tfidf": 0.0089, "bm25": 0.0071 },
  "total_results": { "tfidf": 89, "bm25": 89 },
  "tfidf": [ { "rank": 1, "title": "Laskar Pelangi (film)", "score": 0.552352, "category": "film", "...": "..." } ],
  "bm25":  [ { "rank": 1, "title": "Sang Pemimpi (film)", "score": 22.048837, "category": "film", "...": "..." } ]
}
```

Skor TF-IDF dan BM25 tidak dibandingkan langsung karena skalanya berbeda; yang dibandingkan adalah urutan ranking dan potongan snippet.

### Bentuk Respons `/api/evaluation`

```json
{
  "benchmark": "qrels",
  "source": "Mini-Search-Engine-Peran-B/evaluation",
  "corpus_size": 20279,
  "total_test_queries": 10,
  "qrels_count": 151,
  "cutoffs": { "precision": 5, "recall": 5, "f1": 5, "map": 100, "mrr": 100 },
  "metrics": {
    "precision_at_5": { "label": "Precision@5", "tfidf": 0.46, "bm25": 0.84, "delta_percent": 82.61, "delta_label": "LEBIH PRESISI", "leader": "bm25" },
    "recall_at_5": { "label": "Recall@5", "tfidf": 0.290765, "bm25": 0.534145, "delta_percent": 83.7, "delta_label": "CAKUPAN", "leader": "bm25" },
    "f1_at_5": { "label": "F1@5", "tfidf": 0.334787, "bm25": 0.627985, "delta_percent": 87.58, "delta_label": "KESEIMBANGAN", "leader": "bm25" },
    "map": { "label": "Mean Average Precision (MAP)", "tfidf": 0.488059, "bm25": 0.846496, "delta_percent": 73.44, "delta_label": "PERINGKAT", "leader": "bm25" },
    "mrr_at_100": { "label": "MRR@100", "tfidf": 0.674387, "bm25": 0.95, "delta_percent": 40.87, "delta_label": "RELEVANSI", "leader": "bm25" }
  },
  "queries": [
    {
      "query_id": "Q02",
      "query": "pengabdi setan",
      "relevance_criteria": "Film Pengabdi Setan, terutama film tahun 2017",
      "relevant_count": 7,
      "qrels_count": 18,
      "tfidf": { "precision_at_5": 0.0, "recall_at_5": 0.0, "f1_at_5": 0.0, "map": 0.192165, "mrr_at_100": 0.142857 },
      "bm25": { "precision_at_5": 0.8, "recall_at_5": 0.571429, "f1_at_5": 0.666667, "map": 0.756803, "mrr_at_100": 1.0 }
    }
  ]
}
```

Angka dibaca langsung dari `evaluation/metrics_summary.csv` dan `evaluation/metrics_per_query.csv` milik Peran B. Penyusunan query uji/qrels baru, perhitungan metrik, analisis kesalahan, laporan, dan slide adalah tugas Peran D.

---

## Catatan Implementasi

### Integrasi Mesin Peran B (`backend/search_engine.py`)

- `resolve_engine_dir()` menemukan folder Peran B, lalu `src/` dimasukkan ke `sys.path` dan modul `config`, `indexer`, `preprocess`, `ranking`, serta `search` diimpor dari sana.
- `config.load_config()` dan `indexer.load_index()` dipanggil sekali saat startup; pemanggilan berikutnya memakai cache proses.
- **Preprocessing query** memakai `preprocess.preprocess` (case folding, hapus URL/tanda baca/angka, stopword Sastrawi, stemming Sastrawi).
- **BM25** memakai `ranking.score_bm25`; **TF-IDF** memakai `ranking.score_tfidf`; **snippet** memakai `search.make_snippet` (jendela 30 kata).
- **Filter kategori** diterapkan pada skor sebelum ranking dipotong: hanya dokumen dengan `category` yang cocok yang dihitung di `total_results`, `total_pages`, dan peringkat.
- **Pagination efisien**: skor dihitung sekali, `heapq.nsmallest` mengambil sampai batas halaman, lalu snippet hanya dibangun untuk dokumen pada halaman yang diminta. Hasil halaman 1–2 sudah diverifikasi identik dengan `search.search()` milik Peran B.
- **Sumber teks lengkap**: `_read_corpus_text` membaca baris `corpus.jsonl` pada offset byte dari `index.pkl`; `get_document()` memakainya untuk endpoint `/api/document/{id}`.
- Jika folder, indeks, dependensi, atau file evaluasi tidak ditemukan, endpoint mengembalikan HTTP `503` dengan pesan penyebabnya; `/api/health` melaporkan `engine_ready` dan detail error.

Contoh hasil nyata:

| Kueri | TF-IDF #1 | BM25 #1 |
| --- | --- | --- |
| `laskar pelangi` | Laskar Pelangi (film) `0.552352` | Sang Pemimpi (film) `22.048837` |
| `film superhero kriminal gotham` | Gotham (seri televisi) `0.276677` | The Dark Knight (film) `17.848410` |
| `film komedi indonesia` | Daftar film Indonesia tahun 2003 `0.238803` | Pocong Mandi Goyang Pinggul `5.428525` |

### Keyword Highlighting (Frontend)

- `src/lib/text.js` memecah snippet/sinopsis menjadi segmen dan membungkus kecocokan dengan `<mark>` bergaya stabilo jingga. Modal detail memanggil `/api/document/{id}` saat dibuka.
- Frasa utuh diprioritaskan, lalu kata kunci individual; aman terhadap karakter regex karena semua token di-escape dan dirender sebagai teks React.

### State & Error Handling

- **Loading**: skeleton cards pada Pencarian/Bandingkan dan skeleton kartu+tabel pada Evaluasi.
- **Empty state**: panduan pencarian + keterangan dataset/model, empty state perbandingan, dan "Tidak ada dokumen yang cocok" untuk kueri tanpa hasil (termasuk saat filter kategori aktif).
- **Validasi**: query kosong menampilkan pesan di bawah kotak pencarian; query yang tidak dapat diproses (HTTP 400) menampilkan panel "Kueri Tidak Dapat Diproses" dengan pesan Peran B.
- **Backend mati**: panel "Backend belum menyala" dengan tombol **Coba Lagi**; mesin/data tidak tersedia (HTTP 503) menampilkan pesan konfigurasi.
- Permintaan lama otomatis dibatalkan (`AbortController`) saat pengguna memulai pencarian baru; batas waktu permintaan 12 detik.

### Kontrak Fungsi Backend

- `search_documents(query, model="bm25", top_k=10, page=1, category=None)` → dict berisi `query`, `model`, `category`, `page`, `top_k`, `total_results`, `total_pages`, `corpus_size`, `results`.
- `get_document(document_id)` → metadata dokumen dan `full_text`, atau `DocumentNotFoundError` (HTTP 404).
- `compare_searches(query, top_k=10, category=None)`.
- `evaluate_models()`.
- `warm_up()`, `get_engine_info()`, `resolve_engine_dir()`.

`main.py` hanya mengurus validasi parameter, pengukuran waktu, CORS, dan pemetaan error ke HTTP.

---

## Troubleshooting

| Masalah | Solusi |
| --- | --- |
| `python` tidak dikenali (Windows) | Gunakan `.\.venv\Scripts\python.exe` atau `C:\laragon\bin\python\python-3.10\python.exe`. |
| `Proyek Mini-Search-Engine-Peran-B-Final tidak ditemukan` | Set `$env:SEARCH_ENGINE_DIR` ke folder proyek Peran B, atau salin foldernya ke `backend/` atau root repo. |
| `Gagal mengimpor modul Peran B` / `No module named 'Sastrawi'` | Jalankan `.\.venv\Scripts\python.exe -m pip install -r requirements.txt`. |
| `Gagal memuat indeks Peran B ... Indeks belum ada/usang` | Jalankan `python src/indexer.py` dari folder Peran B, lalu restart backend. |
| `No module named 'httpx2'` saat menjalankan tes | Jalankan `.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt`. |
| Frontend menampilkan "Backend belum menyala" | Jalankan Uvicorn dari folder `backend` di port `8000`. |
| Port 8000 sudah dipakai | Jalankan backend di port lain, mis. `--port 8001`, lalu set `VITE_API_BASE_URL=http://localhost:8001` di `frontend/.env` dan restart Vite. |
| Port 5173 sudah dipakai | Vite otomatis memilih port berikutnya; atau jalankan `npm run dev -- --port 5174`. |
