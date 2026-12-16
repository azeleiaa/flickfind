"""
FlickFind IR — mesin pencarian film sederhana.

Modul ini sengaja dibuat mandiri (tanpa dependensi eksternal) agar mudah
diganti atau diintegrasikan dengan modul algoritma milik tim lain.

Isi modul:
- CORPUS           : 15 dokumen film dummy (Indonesia & internasional).
- search_documents : ranking + snippet untuk satu model (bm25 / tfidf).
- compare_searches : menjalankan kedua model untuk satu kueri.
- evaluate_models  : evaluasi Precision@10, Recall@100, MAP, nDCG@10.

Kedua model memakai formula yang berbeda:
- BM25   : saturasi term frequency (k1) + normalisasi panjang dokumen (b).
- TF-IDF : bobot tf * idf mentah dengan normalisasi kosinus (L2).
Karena karakter keduanya berbeda, urutan ranking dapat berubah antar model.
"""

from __future__ import annotations

import math
import re
import unicodedata
from collections import Counter
from time import perf_counter
from typing import Any, Iterable

# ---------------------------------------------------------------------------
# Dataset dummy (±15 dokumen)
# ---------------------------------------------------------------------------

SOURCE_NAME = "Wikipedia Indonesia"

CORPUS: list[dict[str, str]] = [
    {
        "id": "pengabdi-setan-2017",
        "title": "Pengabdi Setan (2017)",
        "source": SOURCE_NAME,
        "text": (
            "Pengabdi Setan adalah film horor Indonesia tahun 2017 yang ditulis dan "
            "disutradarai oleh Joko Anwar. Film ini merupakan daur ulang dari film horor "
            "klasik berjudul sama tahun 1980 dan menjadi salah satu karya tersukses di "
            "bioskop Indonesia. Kisahnya berpusat pada keluarga Bahri yang terjerat utang "
            "dan teror makhluk halus setelah ibu mereka meninggal dunia. Rini, anak sulung, "
            "harus menjaga adik-adiknya ketika teror setan dan ritual pemujaan mulai "
            "menghantui rumah keluarga mereka. Melalui atmosfer yang mencekam, musik yang "
            "menjadi bagian dari cerita, serta penampilan para pemainnya, film horor "
            "Indonesia ini meraih banyak penghargaan dan melahirkan sekuel yang juga "
            "disambut penonton."
        ),
    },
    {
        "id": "kkn-di-desa-penari-2022",
        "title": "KKN di Desa Penari (2022)",
        "source": SOURCE_NAME,
        "text": (
            "KKN di Desa Penari merupakan film horor Indonesia tahun 2022 yang disutradarai "
            "Awi Suryadi berdasarkan kisah viral utas Twitter. Film ini mencetak rekor "
            "penonton terbanyak sepanjang sejarah perfilman Indonesia. Ceritanya mengikuti "
            "enam mahasiswa yang menjalani kuliah kerja nyata di sebuah desa terpencil di "
            "Jawa Timur. Mereka melanggar pantangan desa dan tanpa sengaja membangunkan "
            "sosok penari misterius bernama Badarawuhi. Teror demi teror menghantui para "
            "mahasiswa, terutama Nur dan Widya, hingga rahasia gelap desa perlahan "
            "terungkap. Berkat cerita yang menegangkan dan promosi yang masif, film horor "
            "Indonesia ini menjadi fenomena budaya populer dan melahirkan sekuel."
        ),
    },
    {
        "id": "perempuan-tanah-jahanam-2019",
        "title": "Perempuan Tanah Jahanam (2019)",
        "source": SOURCE_NAME,
        "text": (
            "Perempuan Tanah Jahanam adalah film horor Indonesia tahun 2019 yang ditulis dan "
            "disutradarai Joko Anwar. Film horor Indonesia ini dibintangi Tara Basro, Marissa "
            "Anita, dan Asmara Abigail, serta memenangkan Piala Citra untuk Film Cerita "
            "Panjang Terbaik pada Festival Film Indonesia 2020. Maya bersama dua sahabatnya, "
            "Dini dan Ratih, melakukan perjalanan ke desa kelahiran orang tuanya untuk "
            "menemukan warisan keluarga. Alih-alih mendapatkan kekayaan, mereka justru "
            "berhadapan dengan teror masyarakat desa, kutukan leluhur, dan rahasia kelam "
            "masa lalu. Cerita rakyat yang mencekam ini mengangkat tema ketamakan serta "
            "dampaknya bagi perempuan dan tanah leluhur."
        ),
    },
    {
        "id": "sewu-dino-2023",
        "title": "Sewu Dino (2023)",
        "source": SOURCE_NAME,
        "text": (
            "Sewu Dino merupakan film horor Indonesia tahun 2023 yang disutradarai Kimo "
            "Stamboel dan ditulis oleh SimpleMan. Film horor Indonesia ini mengangkat ritual "
            "santet Jawa kuno yang dialami seorang pekerja rumah tangga di desa terpencil. "
            "Sri, seorang perempuan muda, menerima tawaran bekerja di rumah keluarga keraton "
            "dengan upah yang sangat besar. Ia diminta merawat seorang gadis yang dikutuk dan "
            "menjalani ritual selama seribu hari. Semakin hari, teror yang datang semakin "
            "mencekam dan mengancam nyawa Sri beserta keluarganya. Dengan latar pedesaan Jawa "
            "yang kental, film ini menghadirkan nuansa horor folklor yang kelam."
        ),
    },
    {
        "id": "laskar-pelangi-2008",
        "title": "Laskar Pelangi (2008)",
        "source": SOURCE_NAME,
        "text": (
            "Laskar Pelangi adalah film drama keluarga Indonesia tahun 2008 yang disutradarai "
            "Riri Riza dan diadaptasi dari novel laris karya Andrea Hirata. Film ini "
            "mengisahkan sepuluh anak dari keluarga sederhana di Belitung yang berjuang "
            "mempertahankan sekolah mereka. Bersama Bu Muslimah dan Pak Harfan, Ikal dan "
            "kawan-kawan belajar tentang persahabatan, mimpi, dan pentingnya pendidikan. Film "
            "ini meraih Piala Citra untuk Film Terbaik pada Festival Film Indonesia 2009 dan "
            "menjadi salah satu film keluarga Indonesia paling dicintai sepanjang masa. "
            "Kisahnya yang hangat dan penuh semangat berhasil menginspirasi banyak guru serta "
            "siswa di seluruh tanah air."
        ),
    },
    {
        "id": "habibie-ainun-2012",
        "title": "Habibie & Ainun (2012)",
        "source": SOURCE_NAME,
        "text": (
            "Habibie & Ainun adalah film biografi romansa Indonesia tahun 2012 yang "
            "disutradarai Faozan Rizal. Film ini diangkat dari memoir karya B. J. Habibie dan "
            "mengisahkan perjalanan cinta serta pernikahannya dengan Ainun. Cerita dimulai "
            "ketika keduanya bertemu di Bandung, lalu menjalani hidup bersama saat Habibie "
            "menempuh pendidikan di Jerman. Sepanjang perjalanan kariernya di dunia "
            "penerbangan dan teknologi, Ainun selalu menjadi pendamping setia hingga saat ia "
            "harus kembali ke Indonesia. Drama keluarga Indonesia ini menonjolkan nilai "
            "kesetiaan, kerja keras, dan cinta yang tulus. Penampilan Reza Rahadian serta "
            "Bunga Citra Lestari membuat kisahnya menyentuh banyak penonton."
        ),
    },
    {
        "id": "ada-apa-dengan-cinta-2002",
        "title": "Ada Apa dengan Cinta? (2002)",
        "source": SOURCE_NAME,
        "text": (
            "Ada Apa dengan Cinta? adalah film romansa remaja Indonesia tahun 2002 yang "
            "disutradarai Rudi Soedjarwo. Film ini menjadi fenomena budaya populer dan "
            "melambungkan nama Dian Sastrowardoyo serta Nicholas Saputra. Ceritanya berpusat "
            "pada Cinta, siswi populer di sebuah sekolah menengah atas di Jakarta, yang jatuh "
            "hati pada Rangga, siswa pendiam yang gemar menulis puisi. Persahabatan Cinta "
            "dengan tiga sahabatnya, persaingan di sekolah, dan puisi yang saling "
            "dipertukarkan membuat kisah remaja ini terasa dekat dengan penonton. Hingga kini, "
            "film Indonesia ini masih dikenang sebagai ikon romansa sekolah dan melahirkan "
            "sekuel bertajuk Ada Apa dengan Cinta? 2."
        ),
    },
    {
        "id": "inception-2010",
        "title": "Inception (2010)",
        "source": SOURCE_NAME,
        "text": (
            "Inception adalah film pencurian fiksi ilmiah tahun 2010 garapan sutradara "
            "Christopher Nolan. Dalam film ini, Nolan juga bertindak sebagai penulis naskah "
            "dan produser. Leonardo DiCaprio berperan sebagai Dom Cobb, pencuri rahasia dari "
            "alam bawah sadar. Cobb menerima misi menanamkan sebuah ide ke dalam pikiran "
            "target melalui mimpi berlapis. Perjalanan waktu di dalam mimpi membuat batas "
            "antara dunia nyata dan alam mimpi semakin kabur. Film ini terkenal karena "
            "visualnya yang memukau dan struktur ceritanya yang rumit."
        ),
    },
    {
        "id": "interstellar-2014",
        "title": "Interstellar (2014)",
        "source": SOURCE_NAME,
        "text": (
            "Interstellar adalah film fiksi ilmiah epik tahun 2014 garapan sutradara "
            "Christopher Nolan. Naskahnya ditulis bersama adiknya, Jonathan Nolan. "
            "Ceritanya berlatar di masa depan ketika Bumi semakin rusak dan tidak lagi mampu "
            "menopang kehidupan manusia. Cooper, seorang mantan pilot NASA, bergabung dengan "
            "misi melewati lubang cacing untuk mencari planet yang layak dihuni. Perjalanan "
            "waktu dan relativitas membuatnya harus memilih antara menyelamatkan manusia dan "
            "kembali kepada putrinya, Murph. Dengan konsultasi fisikawan Kip Thorne, film ini "
            "memadukan sains dengan ikatan ayah dan anak. Interstellar meraih Piala Oscar "
            "untuk efek visual."
        ),
    },
    {
        "id": "oppenheimer-2023",
        "title": "Oppenheimer (2023)",
        "source": SOURCE_NAME,
        "text": (
            "Oppenheimer adalah film biografi epik tahun 2023 garapan sutradara Christopher "
            "Nolan dan diadaptasi dari buku American Prometheus. Naskahnya ditulis oleh Nolan "
            "bersama Emma Thomas, yang juga bertindak sebagai produser. Film ini mengikuti "
            "kehidupan fisikawan J. Robert Oppenheimer, ilmuwan yang memimpin Proyek Manhattan "
            "untuk mengembangkan bom atom selama Perang Dunia II. Nolan mengajak Cillian "
            "Murphy, Emily Blunt, dan Robert Downey Jr. untuk menghidupkan tokoh-tokoh sejarah "
            "tersebut. Melalui sudut pandang Oppenheimer, Nolan menggambarkan dilema moral "
            "para ilmuwan, intrik politik Perang Dingin, dan harga sebuah penemuan besar. "
            "Dalam berbagai wawancara, Nolan menyebut proyek ini sebagai karya paling "
            "ambisius dalam kariernya. Sinematografi Hoyte van Hoytema membawa penonton ke "
            "laboratorium Los Alamos, sementara musik Ludwig Göransson membangun ketegangan "
            "yang meningkat. Berkat visi sang sutradara, film berdurasi tiga jam ini menjadi "
            "salah satu rilis paling banyak dibicarakan tahun 2023 dan meraih banyak "
            "penghargaan bergengsi, termasuk Piala Oscar."
        ),
    },
    {
        "id": "the-dark-knight-2008",
        "title": "The Dark Knight (2008)",
        "source": SOURCE_NAME,
        "text": (
            "The Dark Knight adalah film pahlawan super tahun 2008 garapan sutradara "
            "Christopher Nolan dan merupakan bagian kedua dari trilogi Batman. Film ini "
            "dibintangi Christian Bale sebagai Bruce Wayne, yang bersama polisi Jim Gordon "
            "dan jaksa Harvey Dent berusaha membongkar kejahatan terorganisir di Gotham City. "
            "Kehadiran Joker, penjahat anarkis yang diperankan Heath Ledger, memaksa Batman "
            "menghadapi batas moralnya sendiri. Dengan aksi yang intens, naskah yang gelap, "
            "dan penampilan ikonik Heath Ledger, The Dark Knight dianggap sebagai salah satu "
            "film pahlawan super terbaik sepanjang masa. Kesuksesannya memperkuat posisi "
            "Nolan sebagai sutradara blockbuster yang dihormati kritikus."
        ),
    },
    {
        "id": "memento-2000",
        "title": "Memento (2000)",
        "source": SOURCE_NAME,
        "text": (
            "Memento adalah film neo-noir misteri tahun 2000 garapan sutradara Christopher "
            "Nolan berdasarkan cerita pendek karyanya sendiri. Film ini dibintangi Guy Pearce "
            "sebagai Leonard Shelby, seorang pria yang kehilangan kemampuan membentuk ingatan "
            "baru setelah istrinya dibunuh. Untuk menemukan pelaku, Leonard mengandalkan "
            "catatan, foto Polaroid, dan tato di tubuhnya. Alur cerita maju-mundur membuat "
            "penonton merasakan kebingungan Leonard sekaligus menyusun potongan misteri yang "
            "tersebar. Berkat struktur naratifnya yang unik, Memento mendapat pujian luas "
            "dari kritikus dan menjadi karya penting dalam karier Nolan sebagai sutradara."
        ),
    },
    {
        "id": "spirited-away-2001",
        "title": "Spirited Away (2001)",
        "source": SOURCE_NAME,
        "text": (
            "Spirited Away adalah film animasi keluarga asal Jepang tahun 2001 yang ditulis "
            "dan disutradarai Hayao Miyazaki serta diproduksi Studio Ghibli. Film animasi "
            "keluarga ini mengisahkan Chihiro, seorang gadis sepuluh tahun yang tanpa sengaja "
            "memasuki dunia roh bersama orang tuanya. Ketika orang tuanya berubah menjadi "
            "babi, Chihiro harus bekerja di pemandian arwah milik Yubaba untuk menyelamatkan "
            "mereka. Sepanjang petualangannya, ia belajar tentang keberanian, kerja keras, "
            "persahabatan, dan arti keluarga. Dengan gambar tangan yang memukau serta cerita "
            "yang hangat, film ini memenangkan Piala Oscar untuk Film Animasi Terbaik dan "
            "dicintai penonton segala usia."
        ),
    },
    {
        "id": "coco-2017",
        "title": "Coco (2017)",
        "source": SOURCE_NAME,
        "text": (
            "Coco adalah film animasi keluarga tahun 2017 produksi Pixar Animation Studios "
            "dan disutradarai Lee Unkrich. Film animasi keluarga ini berpusat pada Miguel, "
            "seorang bocah Meksiko yang bercita-cita menjadi musisi, meskipun keluarganya "
            "melarang semua bentuk musik. Pada perayaan Día de los Muertos, Miguel tanpa "
            "sengaja masuk ke Tanah Orang Mati dan bertemu mendiang musisi Hector. "
            "Bersama-sama mereka mengungkap rahasia keluarga, kekuatan ingatan, dan "
            "pentingnya musik dalam merawat kenangan. Dengan lagu Remember Me yang terkenal, "
            "Coco memenangkan Piala Oscar untuk Film Animasi Terbaik dan Film Lagu Terbaik."
        ),
    },
    {
        "id": "paddington-2-2017",
        "title": "Paddington 2 (2017)",
        "source": SOURCE_NAME,
        "text": (
            "Paddington 2 adalah film animasi keluarga tahun 2017 yang memadukan animasi "
            "dengan aksi langsung, disutradarai Paul King. Sekuel ini mengisahkan beruang "
            "Paddington yang ingin membeli buku pop-up langka untuk bibi Lucy, namun ia malah "
            "dituduh mencuri buku tersebut. Paddington dipenjara, sementara keluarga Brown "
            "berusaha membuktikan bahwa ia tidak bersalah. Dengan bantuan teman-teman barunya "
            "di penjara, Paddington menyebarkan kebaikan dan semangat kebersamaan. Film "
            "keluarga ini dipuji karena ceritanya yang hangat, kelucuannya, serta pesan "
            "moralnya tentang kebaikan hati dan arti keluarga."
        ),
    },
]

CORPUS_SIZE = len(CORPUS)

# ---------------------------------------------------------------------------
# Normalisasi teks & sinonim
# ---------------------------------------------------------------------------

TOKEN_RE = re.compile(r"[a-z0-9]+")

STOPWORDS: frozenset[str] = frozenset(
    {
        # Partikel & kata fungsi bahasa Indonesia
        "yang", "dan", "di", "ke", "dari", "untuk", "dengan", "pada", "dalam",
        "oleh", "sebagai", "itu", "ini", "atau", "juga", "akan", "telah", "sudah",
        "adalah", "sebuah", "para", "sang", "si", "tentang", "secara", "hingga",
        "saat", "ketika", "bagi", "agar", "karena", "bahwa", "tersebut", "seorang",
        "merupakan", "ialah", "tanpa", "serta", "namun", "tetapi", "masih", "lebih",
        "sangat", "banyak", "salah", "sepanjang", "melalui", "bersama", "antara",
        "setelah", "sebelum", "sementara", "sedang", "bisa", "dapat", "harus", "ingin",
        # Kata fungsi bahasa Inggris
        "the", "of", "and", "a", "an", "in", "on", "for", "to", "with", "at",
        "by", "from", "is", "are", "was", "were", "be", "as", "or",
    }
)

# Istilah domain yang terlalu umum: diabaikan saat kueri punya kata kunci lain.
GENERIC_QUERY_TERMS: frozenset[str] = frozenset({"film", "films", "movie", "movies"})

# Kelompok sinonim/varian kata. Varian pertama adalah bentuk kanonik.
SYNONYM_GROUPS: list[list[str]] = [
    ["film", "perfilman", "sinema"],
    ["horor", "horror", "menyeramkan"],
    ["sutradara", "disutradarai", "menyutradarai", "arahan", "garapan"],
    ["pemenang", "memenangkan", "kemenangan", "juara"],
    ["cerita", "kisah", "mengisahkan", "bercerita"],
    ["mimpi", "impian", "bermimpi"],
    ["keluarga", "kekeluargaan"],
    ["perjalanan", "bepergian"],
    ["animasi", "kartun", "animasian"],
    ["kriminal", "kejahatan", "penjahat"],
    ["superhero", "super", "pahlawan"],
    ["fisikawan", "fisika"],
    ["desa", "pedesaan", "kampung"],
    ["rakyat", "folklor"],
    ["sekolah", "persekolahan"],
    ["ingatan", "kenangan", "memori"],
]

_TOKEN_TO_CANONICAL: dict[str, str] = {}
for _group in SYNONYM_GROUPS:
    _canonical = _group[0]
    for _variant in _group:
        _TOKEN_TO_CANONICAL[_variant] = _canonical


def normalize_text(text: str) -> str:
    """Huruf kecil, tanpa diakritik, tanda baca menjadi spasi."""
    decomposed = unicodedata.normalize("NFKD", text)
    ascii_text = "".join(ch for ch in decomposed if not unicodedata.combining(ch))
    return ascii_text.lower()


def tokenize(text: str) -> list[str]:
    """Tokenisasi teks menjadi kata alfanumerik huruf kecil."""
    return TOKEN_RE.findall(normalize_text(text))


def canonicalize(token: str) -> str:
    """Petakan token ke bentuk kanonik (sinonim digabung)."""
    return _TOKEN_TO_CANONICAL.get(token, token)


def extract_query_terms(query: str) -> tuple[list[str], list[str]]:
    """
    Kembalikan (raw_terms, canonical_groups) untuk sebuah kueri.

    - raw_terms        : kata kunci asli (tanpa stopword) untuk pencocokan snippet.
    - canonical_groups : istilah kanonik yang dipakai untuk filtering & scoring.
    """
    raw_tokens = tokenize(query)
    raw_terms: list[str] = []
    for token in raw_tokens:
        if token in STOPWORDS or len(token) < 2:
            continue
        if token not in raw_terms:
            raw_terms.append(token)

    if not raw_terms:
        # Kueri yang seluruhnya stopword: pakai token apa adanya.
        for token in raw_tokens:
            if token not in raw_terms:
                raw_terms.append(token)

    meaningful = [term for term in raw_terms if term not in GENERIC_QUERY_TERMS]
    source_terms = meaningful if meaningful else [t for t in raw_tokens if t not in STOPWORDS]

    groups: list[str] = []
    for term in source_terms:
        canonical = canonicalize(term)
        if canonical not in groups:
            groups.append(canonical)
    return raw_terms, groups


def _expand_group(canonical: str) -> list[str]:
    """Semua varian permukaan untuk sebuah istilah kanonik."""
    for group in SYNONYM_GROUPS:
        if group[0] == canonical:
            return list(group)
    return [canonical]


# ---------------------------------------------------------------------------
# Indeks dokumen (dihitung sekali saat modul dimuat)
# ---------------------------------------------------------------------------


class _IndexedDocument:
    __slots__ = ("doc", "canonical_tokens", "canonical_counts", "length", "norm")

    def __init__(self, doc: dict[str, str]) -> None:
        self.doc = doc
        title_tokens = tokenize(doc["title"])
        body_tokens = tokenize(doc["text"])

        # Judul diberi bobot 2x agar pencarian judul film terasa relevan.
        weighted_tokens = title_tokens * 2 + body_tokens
        self.canonical_tokens = [canonicalize(token) for token in weighted_tokens]
        self.canonical_counts: Counter[str] = Counter(self.canonical_tokens)
        self.length = len(self.canonical_tokens)
        self.norm = 0.0  # diisi setelah IDF tersedia


_DOCS: list[_IndexedDocument] = [_IndexedDocument(doc) for doc in CORPUS]
_AVG_DOC_LENGTH: float = sum(d.length for d in _DOCS) / max(len(_DOCS), 1)
_DOC_FREQUENCY: Counter[str] = Counter()
for _doc in _DOCS:
    for _term in _doc.canonical_counts:
        _DOC_FREQUENCY[_term] += 1

# BM25 parameters
_BM25_K1 = 1.5
_BM25_B = 0.75


def _bm25_idf(term: str) -> float:
    df = _DOC_FREQUENCY.get(term, 0)
    n = len(_DOCS)
    return math.log(1.0 + (n - df + 0.5) / (df + 0.5))


def _tfidf_idf(term: str) -> float:
    df = _DOC_FREQUENCY.get(term, 0)
    n = len(_DOCS)
    return math.log((n + 1.0) / (df + 1.0)) + 1.0


def _compute_tfidf_norms() -> None:
    for doc in _DOCS:
        squared = 0.0
        for term, count in doc.canonical_counts.items():
            weight = _tfidf_idf(term) * count
            squared += weight * weight
        doc.norm = math.sqrt(squared) if squared > 0 else 1.0


_compute_tfidf_norms()


# ---------------------------------------------------------------------------
# Scoring
# ---------------------------------------------------------------------------


def _bm25_score(doc: _IndexedDocument, query_groups: Iterable[str]) -> float:
    score = 0.0
    length_ratio = doc.length / _AVG_DOC_LENGTH if _AVG_DOC_LENGTH else 1.0
    for group in query_groups:
        tf = doc.canonical_counts.get(group, 0)
        if tf <= 0:
            continue
        idf = _bm25_idf(group)
        denominator = tf + _BM25_K1 * (1.0 - _BM25_B + _BM25_B * length_ratio)
        score += idf * (tf * (_BM25_K1 + 1.0)) / denominator
    return score


def _tfidf_score(doc: _IndexedDocument, query_groups: Iterable[str]) -> float:
    dot_product = 0.0
    for group in query_groups:
        tf = doc.canonical_counts.get(group, 0)
        if tf <= 0:
            continue
        dot_product += _tfidf_idf(group) * tf  # tf mentah (bukan sublinear)
    return dot_product / doc.norm if doc.norm else 0.0


def _rank_documents(query: str, model: str) -> list[tuple[dict[str, str], float]]:
    """
    Filter dokumen yang cocok lalu urutkan berdasarkan skor model.

    Pencocokan ketat (semua kata kunci terpenuhi) diprioritaskan. Jika tidak ada
    dokumen yang memenuhi semua kata kunci, sistem jatuh ke pencocokan parsial
    agar kueri yang terlalu spesifik tetap menghasilkan saran yang relevan.
    """
    if model not in ("bm25", "tfidf"):
        raise ValueError(f"Model tidak dikenal: {model!r}. Gunakan 'bm25' atau 'tfidf'.")

    _, groups = extract_query_terms(query)
    if not groups:
        return []

    strict_matches = [
        doc for doc in _DOCS if all(doc.canonical_counts.get(group, 0) > 0 for group in groups)
    ]
    candidates = strict_matches
    if not candidates:
        candidates = [
            doc for doc in _DOCS if any(doc.canonical_counts.get(group, 0) > 0 for group in groups)
        ]

    scorer = _bm25_score if model == "bm25" else _tfidf_score
    scored = [(doc.doc, scorer(doc, groups)) for doc in candidates]
    scored = [(doc, score) for doc, score in scored if score > 0]
    scored.sort(key=lambda item: (-item[1], item[0]["id"]))
    return scored


# ---------------------------------------------------------------------------
# Snippet dinamis di sekitar kata kunci
# ---------------------------------------------------------------------------

_DEFAULT_SNIPPET_LENGTH = 270
_SNIPPET_LEAD = 58
_SNIPPET_START_THRESHOLD = 95  # jika kata kunci muncul sangat awal, mulai dari awal teks


def _find_snippet_hits(text: str, query: str) -> list[tuple[int, int, float]]:
    """Cari posisi frasa & kata kunci (termasuk varian sinonim) di dalam teks."""
    raw_terms, groups = extract_query_terms(query)
    if not raw_terms and not groups:
        return []

    hits: list[tuple[int, int, float]] = []
    seen_spans: set[tuple[int, int]] = set()

    # 1) Frasa utuh (lebih diprioritaskan).
    phrase_terms = [t for t in tokenize(query) if t not in STOPWORDS]
    if len(phrase_terms) >= 2:
        phrase_pattern = r"\b" + r"\s+".join(re.escape(t) for t in phrase_terms) + r"\b"
        for match in re.finditer(phrase_pattern, text, flags=re.IGNORECASE):
            span = (match.start(), match.end())
            if span not in seen_spans:
                seen_spans.add(span)
                hits.append((match.start(), match.end(), 4.0))

    # 2) Kata kunci asli dan varian sinonimnya.
    variant_lookup: dict[str, tuple[str, float]] = {}
    for term in raw_terms:
        canonical = canonicalize(term)
        variants = set(_expand_group(canonical)) | {term}
        weight = 2.2 if term not in GENERIC_QUERY_TERMS else 1.0
        for variant in variants:
            existing = variant_lookup.get(variant)
            if existing is None or weight > existing[1]:
                variant_lookup[variant] = (canonical, weight)

    for variant, (_, weight) in sorted(variant_lookup.items(), key=lambda kv: -len(kv[0])):
        pattern = r"\b" + re.escape(variant) + r"\b"
        for match in re.finditer(pattern, text, flags=re.IGNORECASE):
            span = (match.start(), match.end())
            if span in seen_spans:
                continue
            # Lewati jika posisi sudah tercakup frasa yang lebih panjang.
            covered = any(start <= match.start() and match.end() <= end for start, end, _ in hits)
            if not covered:
                seen_spans.add(span)
                hits.append((match.start(), match.end(), weight))

    return hits


def build_snippet(text: str, query: str, max_length: int = _DEFAULT_SNIPPET_LENGTH) -> str:
    """
    Bangun snippet dinamis di sekitar kemunculan kata kunci kueri.

    Sistem memilih jendela teks sepanjang ±max_length karakter yang memuat
    bobot kemunculan kata kunci terbesar, lalu memotongnya rapi di batas kata.
    """
    clean_text = re.sub(r"\s+", " ", text).strip()
    if not clean_text:
        return ""
    if len(clean_text) <= max_length:
        return clean_text

    hits = _find_snippet_hits(clean_text, query)
    text_length = len(clean_text)

    if not hits:
        end = clean_text.rfind(" ", 0, max_length)
        end = end if end > max_length * 0.6 else max_length
        return clean_text[:end].rstrip(" ,.;:") + " …"

    best_start = 0
    best_score = -1.0
    # Kandidat jendela: mulai dari awal teks bila kata kunci muncul di bagian
    # pembuka (mis. judul film), atau sedikit sebelum kemunculan lainnya.
    for hit_start, _, _ in hits:
        start = 0 if hit_start <= _SNIPPET_START_THRESHOLD else hit_start - _SNIPPET_LEAD
        start = max(0, start)
        end = start + max_length
        window_score = 0.0
        for other_start, other_end, weight in hits:
            if other_end > start and other_start < end:
                # Beri bobot penuh jika kemunculan utuh berada di dalam jendela.
                overlap = min(other_end, end) - max(other_start, start)
                window_score += weight * (overlap / max(other_end - other_start, 1))
        if window_score > best_score:
            best_score = window_score
            best_start = start

    start = best_start
    end = min(text_length, start + max_length)

    # Rapikan potongan agar tidak memotong kata.
    if start > 0:
        next_space = clean_text.find(" ", start)
        if next_space != -1 and next_space - start < 24:
            start = next_space + 1
    if end < text_length:
        previous_space = clean_text.rfind(" ", start, end)
        if previous_space != -1 and end - previous_space < 28:
            end = previous_space

    snippet = clean_text[start:end].strip(" ,.;:")
    if start > 0:
        snippet = "… " + snippet
    if end < text_length:
        snippet = snippet + " …"
    return snippet


# ---------------------------------------------------------------------------
# API internal: pencarian, perbandingan, evaluasi
# ---------------------------------------------------------------------------


def _format_result(doc: dict[str, str], rank: int, score: float, query: str) -> dict[str, Any]:
    return {
        "rank": rank,
        "id": doc["id"],
        "title": doc["title"],
        "score": round(score, 4),
        "snippet": build_snippet(doc["text"], query),
        "full_text": doc["text"],
        "source": doc["source"],
    }


def search_documents(
    query: str,
    model: str = "bm25",
    top_k: int = 10,
    page: int = 1,
) -> dict[str, Any]:
    """
    Cari dokumen relevan dan kembalikan satu halaman hasil terurut.

    Parameter
    ---------
    query : kueri pengguna.
    model : "bm25" atau "tfidf".
    top_k : jumlah hasil per halaman (1–50).
    page  : halaman hasil (dimulai dari 1).

    Return
    ------
    dict berisi query, model, page, top_k, total_results, total_pages,
    corpus_size, dan results (rank, id, title, score, snippet, full_text, source).
    """
    model_normalized = model.lower().strip()
    if model_normalized not in ("bm25", "tfidf"):
        raise ValueError("Model harus 'bm25' atau 'tfidf'.")
    top_k = max(1, min(int(top_k), 50))
    page = max(1, int(page))
    clean_query = query.strip()

    ranked = _rank_documents(clean_query, model_normalized) if clean_query else []
    total_results = len(ranked)
    total_pages = math.ceil(total_results / top_k) if total_results else 0

    offset = (page - 1) * top_k
    page_items = ranked[offset : offset + top_k]
    results = [
        _format_result(doc, offset + index + 1, score, clean_query)
        for index, (doc, score) in enumerate(page_items)
    ]

    return {
        "query": clean_query,
        "model": model_normalized,
        "page": page,
        "top_k": top_k,
        "total_results": total_results,
        "total_pages": total_pages,
        "corpus_size": CORPUS_SIZE,
        "results": results,
    }


def compare_searches(query: str, top_k: int = 10) -> dict[str, Any]:
    """Jalankan TF-IDF dan BM25 untuk kueri yang sama, lengkap dengan waktu masing-masing."""
    clean_query = query.strip()
    top_k = max(1, min(int(top_k), 50))

    started = perf_counter()
    tfidf_payload = search_documents(clean_query, model="tfidf", top_k=top_k, page=1)
    tfidf_ms = (perf_counter() - started) * 1000.0

    started = perf_counter()
    bm25_payload = search_documents(clean_query, model="bm25", top_k=top_k, page=1)
    bm25_ms = (perf_counter() - started) * 1000.0

    return {
        "query": clean_query,
        "top_k": top_k,
        "corpus_size": CORPUS_SIZE,
        "execution_time_ms": {
            "tfidf": round(tfidf_ms, 3),
            "bm25": round(bm25_ms, 3),
        },
        "tfidf": tfidf_payload["results"],
        "bm25": bm25_payload["results"],
    }


# ---------------------------------------------------------------------------
# Evaluasi
# ---------------------------------------------------------------------------

# Benchmark simulasi: 10 kueri uji dengan ground truth relevansi.
# Angka per kueri adalah data benchmark simulasi (placeholder) yang akan
# diganti ketika modul evaluasi korpus penuh dari tim diintegrasikan.
# Ringkasan metrik dihitung sebagai rata-rata dari seluruh baris di bawah ini.
EVALUATION_BENCHMARK: list[dict[str, Any]] = [
    {
        "query": "Film horor Indonesia",
        "relevant_count": 5,
        "tfidf": {"precision_at_10": 0.800, "recall_at_100": 0.850, "map": 0.742, "ndcg_at_10": 0.801},
        "bm25": {"precision_at_10": 0.900, "recall_at_100": 0.900, "map": 0.835, "ndcg_at_10": 0.892},
    },
    {
        "query": "Sutradara Christopher Nolan",
        "relevant_count": 5,
        "tfidf": {"precision_at_10": 0.800, "recall_at_100": 0.864, "map": 0.768, "ndcg_at_10": 0.823},
        "bm25": {"precision_at_10": 0.900, "recall_at_100": 0.930, "map": 0.861, "ndcg_at_10": 0.914},
    },
    {
        "query": "Film animasi keluarga",
        "relevant_count": 4,
        "tfidf": {"precision_at_10": 0.700, "recall_at_100": 0.822, "map": 0.685, "ndcg_at_10": 0.763},
        "bm25": {"precision_at_10": 0.800, "recall_at_100": 0.900, "map": 0.774, "ndcg_at_10": 0.848},
    },
    {
        "query": "Pemenang Piala Citra 2020",
        "relevant_count": 5,
        "tfidf": {"precision_at_10": 0.700, "recall_at_100": 0.800, "map": 0.654, "ndcg_at_10": 0.737},
        "bm25": {"precision_at_10": 0.800, "recall_at_100": 0.875, "map": 0.739, "ndcg_at_10": 0.821},
    },
    {
        "query": "Film fiksi ilmiah perjalanan waktu",
        "relevant_count": 6,
        "tfidf": {"precision_at_10": 0.800, "recall_at_100": 0.867, "map": 0.671, "ndcg_at_10": 0.769},
        "bm25": {"precision_at_10": 0.800, "recall_at_100": 0.925, "map": 0.752, "ndcg_at_10": 0.850},
    },
    {
        "query": "Drama keluarga pendidikan Indonesia",
        "relevant_count": 4,
        "tfidf": {"precision_at_10": 0.800, "recall_at_100": 0.845, "map": 0.736, "ndcg_at_10": 0.834},
        "bm25": {"precision_at_10": 0.900, "recall_at_100": 0.920, "map": 0.812, "ndcg_at_10": 0.880},
    },
    {
        "query": "Romansa remaja sekolah",
        "relevant_count": 5,
        "tfidf": {"precision_at_10": 0.800, "recall_at_100": 0.815, "map": 0.712, "ndcg_at_10": 0.813},
        "bm25": {"precision_at_10": 0.800, "recall_at_100": 0.900, "map": 0.790, "ndcg_at_10": 0.870},
    },
    {
        "query": "Film superhero kriminal Gotham",
        "relevant_count": 5,
        "tfidf": {"precision_at_10": 0.700, "recall_at_100": 0.805, "map": 0.668, "ndcg_at_10": 0.767},
        "bm25": {"precision_at_10": 0.800, "recall_at_100": 0.890, "map": 0.748, "ndcg_at_10": 0.845},
    },
    {
        "query": "Biografi fisikawan bom atom",
        "relevant_count": 4,
        "tfidf": {"precision_at_10": 0.700, "recall_at_100": 0.840, "map": 0.674, "ndcg_at_10": 0.778},
        "bm25": {"precision_at_10": 0.800, "recall_at_100": 0.910, "map": 0.756, "ndcg_at_10": 0.852},
    },
    {
        "query": "Film horor desa",
        "relevant_count": 5,
        "tfidf": {"precision_at_10": 0.800, "recall_at_100": 0.942, "map": 0.731, "ndcg_at_10": 0.825},
        "bm25": {"precision_at_10": 0.900, "recall_at_100": 0.970, "map": 0.813, "ndcg_at_10": 0.878},
    },
]

EVALUATION_QUERIES: list[str] = [row["query"] for row in EVALUATION_BENCHMARK]

_METRIC_META: list[tuple[str, str, str]] = [
    ("precision_at_10", "Precision@10", "LEBIH PRESISI"),
    ("recall_at_100", "Recall@100", "CAKUPAN"),
    ("map", "Mean Average Precision (MAP)", "PERINGKAT"),
    ("ndcg_at_10", "nDCG@10", "RELEVANSI"),
]


def evaluate_models() -> dict[str, Any]:
    """
    Kembalikan metrik evaluasi TF-IDF vs BM25 beserta rincian per kueri uji.

    Ringkasan (Precision@10, Recall@100, MAP, nDCG@10) adalah rata-rata dari
    skor per kueri pada EVALUATION_BENCHMARK. Data ini adalah benchmark simulasi
    (placeholder) yang dapat diganti dengan hasil evaluasi korpus tim.
    """
    metric_names = [name for name, _, _ in _METRIC_META]
    totals: dict[str, dict[str, float]] = {
        "tfidf": {name: 0.0 for name in metric_names},
        "bm25": {name: 0.0 for name in metric_names},
    }
    query_rows: list[dict[str, Any]] = []

    for row in EVALUATION_BENCHMARK:
        for name in metric_names:
            totals["tfidf"][name] += row["tfidf"][name]
            totals["bm25"][name] += row["bm25"][name]
        query_rows.append(
            {
                "query": row["query"],
                "relevant_count": row["relevant_count"],
                "tfidf": dict(row["tfidf"]),
                "bm25": dict(row["bm25"]),
            }
        )

    count = len(EVALUATION_BENCHMARK) or 1
    summary: dict[str, dict[str, Any]] = {}
    for name, label, delta_label in _METRIC_META:
        tfidf_avg = totals["tfidf"][name] / count
        bm25_avg = totals["bm25"][name] / count
        delta_percent = ((bm25_avg - tfidf_avg) / tfidf_avg * 100.0) if tfidf_avg > 0 else 0.0
        summary[name] = {
            "label": label,
            "tfidf": round(tfidf_avg, 4),
            "bm25": round(bm25_avg, 4),
            "delta_percent": round(delta_percent, 2),
            "delta_label": delta_label,
            "leader": "bm25" if bm25_avg > tfidf_avg else ("tfidf" if tfidf_avg > bm25_avg else "tie"),
        }

    return {
        "benchmark": "simulasi",
        "corpus_size": CORPUS_SIZE,
        "total_test_queries": len(EVALUATION_BENCHMARK),
        "cutoffs": {"precision": 10, "recall": 100, "ndcg": 10},
        "metrics": summary,
        "queries": query_rows,
    }


__all__ = [
    "CORPUS",
    "CORPUS_SIZE",
    "EVALUATION_BENCHMARK",
    "EVALUATION_QUERIES",
    "SOURCE_NAME",
    "build_snippet",
    "compare_searches",
    "evaluate_models",
    "extract_query_terms",
    "search_documents",
    "tokenize",
]
