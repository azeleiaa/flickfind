"""Pengujian fungsional API FlickFind IR (Peran C).

Jalankan dari folder backend setelah dependensi terpasang:
    .\\.venv\\Scripts\\python.exe -m pip install -r requirements-dev.txt
    .\\.venv\\Scripts\\python.exe -m unittest discover -s tests -v

Pengujian ini mencakup endpoint, kasus batas kueri, perubahan top-k, filter
kategori, dan pagination. Evaluasi kualitas retrieval (query set, qrels,
metrik) adalah lingkup Peran D dan tidak diuji di sini.
"""

from __future__ import annotations

import sys
import unittest
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from fastapi.testclient import TestClient  # noqa: E402

from main import app  # noqa: E402


class FlickFindApiTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls._client_context = TestClient(app)
        cls.client = cls._client_context.__enter__()

    @classmethod
    def tearDownClass(cls) -> None:
        cls._client_context.__exit__(None, None, None)

    # -- helper -----------------------------------------------------------

    def search(self, **params):
        return self.client.get("/api/search", params=params)

    # -- meta & kesiapan mesin --------------------------------------------

    def test_health_mesin_siap_dan_korpus_memenuhi_minimum(self):
        response = self.client.get("/api/health")
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(data["status"], "ok")
        self.assertTrue(data["engine_ready"])
        self.assertGreaterEqual(data["corpus_size"], 500)
        self.assertEqual(data["corpus_size"], data["documents_indexed"])
        self.assertEqual(data["models"], ["bm25", "tfidf"])
        self.assertIn({"name": "film", "count": data["corpus_size"]}, data["categories"])

    # -- query normal ------------------------------------------------------

    def test_query_normal_bm25_mengembalikan_kontrak_hasil(self):
        response = self.search(q="film horor joko anwar", model="bm25", top_k=10)
        self.assertEqual(response.status_code, 200)
        data = response.json()

        for key in ("query", "model", "execution_time_ms", "execution_time_s",
                    "total_results", "total_pages", "results"):
            self.assertIn(key, data)
        self.assertEqual(data["model"], "bm25")
        self.assertGreater(data["execution_time_ms"], 0)
        self.assertAlmostEqual(
            data["execution_time_s"], data["execution_time_ms"] / 1000.0, places=4
        )
        self.assertEqual(data["total_results"], 17525)
        self.assertEqual(data["top_k"], 10)
        self.assertEqual(len(data["results"]), 10)

        expected_keys = {"rank", "id", "doc_id", "title", "category", "score",
                         "snippet", "full_text", "source"}
        scores = []
        for index, item in enumerate(data["results"], start=1):
            self.assertTrue(expected_keys.issubset(item.keys()))
            self.assertEqual(item["rank"], index)
            self.assertEqual(item["category"], "film")
            self.assertTrue(item["title"])
            self.assertTrue(item["snippet"])
            self.assertTrue(item["full_text"])
            self.assertEqual(item["source"], "Wikipedia Indonesia")
            scores.append(item["score"])
        self.assertEqual(scores, sorted(scores, reverse=True))
        self.assertEqual(data["results"][0]["title"], "Joko Anwar")

    def test_tfidf_dan_bm25_berjalan_untuk_kueri_yang_sama(self):
        query = "laskar pelangi"
        tfidf = self.search(q=query, model="tfidf", top_k=10).json()
        bm25 = self.search(q=query, model="bm25", top_k=10).json()
        self.assertEqual(tfidf["results"][0]["title"], "Laskar Pelangi (film)")
        self.assertEqual(bm25["results"][0]["title"], "Sang Pemimpi (film)")
        self.assertLess(tfidf["results"][0]["score"], 1.0)
        self.assertGreater(bm25["results"][0]["score"], 1.0)

    # -- top-k berubah -----------------------------------------------------

    def test_top_k_berubah_mengikuti_konfigurasi(self):
        for top_k in (5, 10, 20):
            data = self.search(q="laskar pelangi", model="bm25", top_k=top_k).json()
            self.assertEqual(data["top_k"], top_k)
            self.assertEqual(len(data["results"]), top_k)
            self.assertEqual(data["total_pages"], -(-data["total_results"] // top_k))

    def test_pagination_memakai_peringkat_global(self):
        page2 = self.search(q="laskar pelangi", model="bm25", top_k=10, page=2).json()
        self.assertEqual([r["rank"] for r in page2["results"]], list(range(11, 21)))

        last_page_number = page2["total_pages"]
        last = self.search(
            q="laskar pelangi", model="bm25", top_k=10, page=last_page_number
        ).json()
        self.assertGreater(len(last["results"]), 0)
        self.assertEqual(last["results"][-1]["rank"], last["total_results"])

        beyond = self.search(
            q="laskar pelangi", model="bm25", top_k=10, page=last_page_number + 5
        ).json()
        self.assertEqual(beyond["results"], [])

    # -- filter aktif ------------------------------------------------------

    def test_filter_kategori_aktif_hanya_dokumen_sesuai(self):
        filtered = self.search(
            q="laskar pelangi", model="bm25", top_k=10, category="film"
        ).json()
        self.assertEqual(filtered["category"], "film")
        self.assertGreater(filtered["total_results"], 0)
        self.assertTrue(all(r["category"] == "film" for r in filtered["results"]))

        unfiltered = self.search(q="laskar pelangi", model="bm25", top_k=10).json()
        self.assertIsNone(unfiltered["category"])
        self.assertEqual(filtered["total_results"], unfiltered["total_results"])

    def test_filter_kategori_tanpa_dokumen_menghasilkan_kosong_bukan_error(self):
        response = self.search(q="laskar pelangi", model="bm25", category="musik")
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(data["category"], "musik")
        self.assertEqual(data["total_results"], 0)
        self.assertEqual(data["total_pages"], 0)
        self.assertEqual(data["results"], [])

    def test_filter_all_sama_dengan_tanpa_filter(self):
        all_value = self.search(q="laskar pelangi", model="bm25", category="all").json()
        self.assertIsNone(all_value["category"])
        self.assertEqual(all_value["total_results"], 89)

    # -- query kosong & kasus batas ---------------------------------------

    def test_query_kosong_atau_spasi_saja_ditolak_dengan_pesan_jelas(self):
        for value in ("", "   "):
            response = self.search(q=value, model="bm25")
            self.assertEqual(response.status_code, 400)
            detail = response.json()["detail"]
            self.assertIn("kosong", detail.lower())

        missing = self.client.get("/api/search")
        self.assertEqual(missing.status_code, 422)

    def test_query_hanya_stopword_atau_simbol_ditolak_400(self):
        for value in ("yang dan di", "123 !!!"):
            response = self.search(q=value, model="bm25")
            self.assertEqual(response.status_code, 400)
            self.assertIn("detail", response.json())

    def test_istilah_tidak_dikenal_tidak_gagal_dan_hasil_kosong(self):
        for model in ("bm25", "tfidf"):
            response = self.search(q="qwxzv", model=model, top_k=10)
            self.assertEqual(response.status_code, 200)
            data = response.json()
            self.assertEqual(data["total_results"], 0)
            self.assertEqual(data["results"], [])
            self.assertEqual(data["corrected_query"], "qwxzv")
            self.assertEqual(data["corrections"], [])
            self.assertGreater(data["execution_time_ms"], 0)

    # -- koreksi typo otomatis ---------------------------------------------

    def test_typo_satu_kata_dikoreksi_dan_hasil_sama_dengan_kueri_benar(self):
        normal = self.search(q="laskar pelangi", model="bm25", top_k=10).json()
        typo = self.search(q="laskar pelangy", model="bm25", top_k=10).json()
        self.assertEqual(typo["query"], "laskar pelangy")
        self.assertEqual(typo["corrected_query"], "laskar pelangi")
        self.assertEqual(
            typo["corrections"], [{"from": "pelangy", "to": "pelangi"}]
        )
        self.assertEqual(typo["total_results"], normal["total_results"])
        self.assertEqual(
            [item["doc_id"] for item in typo["results"]],
            [item["doc_id"] for item in normal["results"]],
        )

    def test_beberapa_typo_dan_transposisi_dikoreksi(self):
        normal = self.search(q="film horor joko anwar", model="bm25", top_k=10).json()
        typo = self.search(q="fiml horro joko anwar", model="bm25", top_k=10).json()
        self.assertEqual(typo["corrected_query"], "film horor joko anwar")
        self.assertEqual(
            typo["corrections"],
            [
                {"from": "fiml", "to": "film"},
                {"from": "horro", "to": "horor"},
            ],
        )
        self.assertEqual(typo["total_results"], normal["total_results"])

        transposed = self.search(q="laskar pelagni", model="tfidf", top_k=10).json()
        self.assertEqual(transposed["corrected_query"], "laskar pelangi")
        self.assertEqual(
            transposed["corrections"], [{"from": "pelagni", "to": "pelangi"}]
        )

    def test_compare_ikut_mengkoreksi_typo(self):
        response = self.client.get(
            "/api/compare", params={"q": "laskar pelangy", "top_k": 10}
        )
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(data["corrected_query"], "laskar pelangi")
        self.assertEqual(
            data["corrections"], [{"from": "pelangy", "to": "pelangi"}]
        )
        self.assertEqual(data["bm25"][0]["title"], "Sang Pemimpi (film)")
        self.assertEqual(data["tfidf"][0]["title"], "Laskar Pelangi (film)")

    def test_parameter_tidak_valid_ditolak_422(self):
        self.assertEqual(self.search(q="film", model="svm").status_code, 422)
        self.assertEqual(self.search(q="film", top_k=0).status_code, 422)
        self.assertEqual(self.search(q="film", top_k=51).status_code, 422)
        self.assertEqual(self.search(q="film", page=0).status_code, 422)

    # -- perbandingan model ------------------------------------------------

    def test_compare_mengembalikan_kedua_model_dan_waktu(self):
        response = self.client.get(
            "/api/compare", params={"q": "film superhero kriminal gotham", "top_k": 10}
        )
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(len(data["tfidf"]), 10)
        self.assertEqual(len(data["bm25"]), 10)
        self.assertEqual(data["tfidf"][0]["title"], "Gotham (seri televisi)")
        self.assertEqual(data["bm25"][0]["title"], "The Dark Knight (film)")
        for model in ("tfidf", "bm25"):
            self.assertGreater(data["execution_time_ms"][model], 0)
            self.assertAlmostEqual(
                data["execution_time_s"][model],
                data["execution_time_ms"][model] / 1000.0,
                places=4,
            )

    def test_compare_query_kosong_400(self):
        response = self.client.get("/api/compare", params={"q": "  "})
        self.assertEqual(response.status_code, 400)

    # -- evaluasi (hanya keterbacaan endpoint; metrik milik Peran D) ------

    def test_endpoint_evaluasi_mengembalikan_data_qrels_peran_b(self):
        response = self.client.get("/api/evaluation")
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(data["benchmark"], "qrels")
        self.assertEqual(len(data["queries"]), data["total_test_queries"])
        for key in ("precision_at_5", "recall_at_5", "f1_at_5", "map", "mrr_at_100"):
            self.assertIn(key, data["metrics"])
            self.assertIn("bm25", data["metrics"][key])
            self.assertIn("tfidf", data["metrics"][key])


if __name__ == "__main__":
    unittest.main()
