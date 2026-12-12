import importlib.util
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location("diagnostic", Path(__file__).resolve().parent.parent / "scripts/priority-live-url-diagnostics-20261128.py")
diagnostic = importlib.util.module_from_spec(spec)
spec.loader.exec_module(diagnostic)

class PolicyTest(unittest.TestCase):
    def test_policy_states(self):
        for row, expected in [
            ({"http_status": 200, "technical_status": "PASS"}, "SELF_CANONICAL_NO_NOINDEX_OBSERVED"),
            ({"http_status": 200, "technical_status": "REVIEW", "issues": ["noindex_directive"]}, "NOINDEX_DIRECTIVE"),
            ({"http_status": 200, "technical_status": "REVIEW", "issues": ["redirect_or_final_url_mismatch", "noindex_directive"]}, "REDIRECTED"),
            ({"http_status": 200, "technical_status": "REVIEW", "issues": ["canonical_missing_duplicate_or_mismatch"]}, "CANONICAL_REVIEW"),
            ({"http_status": 404}, "NON_200"),
            ({"http_status": 200, "technical_status": "UNKNOWN", "error": "parse failed"}, "UNKNOWN"),
            ({"http_status": None}, "UNKNOWN"),
            ({"http_status": 200, "technical_status": "REVIEW", "issues": ["missing_title"]}, "OTHER_METADATA_REVIEW"),
        ]:
            self.assertEqual(diagnostic.classify_off_sitemap_policy(row), expected)

    def test_sample_skips_owned_and_preserves_unknown(self):
        first = diagnostic.OFF_SITEMAP_POLICY_SAMPLE[0]
        def failed_probe(path):
            self.assertNotEqual(path, first)
            raise RuntimeError("synthetic fetch failure")
        report = diagnostic.inspect_off_sitemap_policy({first: "/sitemap-taksong.xml"}, failed_probe)
        self.assertEqual(len(report["results"]), 13)
        self.assertEqual(report["results"][0]["observed_policy"], "NOW_SOURCE_OWNED")
        self.assertTrue(all(r["observed_policy"] == "UNKNOWN" for r in report["results"][1:]))
        self.assertTrue(all(r["naver_index"] is None for r in report["results"]))


    def test_parent_discovery_separates_linked_missing_and_excluded(self):
        policy = {"results": [
            {"path": "/daeri/example/one/", "source_owner": None, "observed_policy": "SELF_CANONICAL_NO_NOINDEX_OBSERVED"},
            {"path": "/daeri/example/two/", "source_owner": None, "observed_policy": "SELF_CANONICAL_NO_NOINDEX_OBSERVED"},
            {"path": "/daeri/other/three/", "source_owner": None, "observed_policy": "NOINDEX_DIRECTIVE"},
            {"path": "/taksong/unknown/four/", "source_owner": None, "observed_policy": "SELF_CANONICAL_NO_NOINDEX_OBSERVED"},
        ]}
        def fetch(path):
            if path == "/daeri/example/":
                return '<a href="/daeri/example/one/">one</a><a rel="nofollow" href="/daeri/example/two/">two</a>'
            if path == "/taksong/unknown/":
                raise ValueError("unavailable")
            self.fail("Unexpected parent fetch")
        rows = diagnostic.inspect_off_sitemap_parent_discovery(policy, fetch)["results"]
        self.assertEqual([r["status"] for r in rows], [
            "PARENT_HTML_LINK_PRESENT", "PARENT_HTML_LINK_MISSING",
            "NOT_ELIGIBLE_FOR_SAMPLE", "UNKNOWN"])
        self.assertEqual([r["parent_html_followable_link"] for r in rows], [True, False, None, None])
        self.assertTrue(all(r["naver_index"] is None for r in rows))


    def test_visible_guidance_does_not_count_metadata_or_json_ld(self):
        row = {"bookingBody": {"pickup": "차량 인수 위치를 확인합니다.", "handover": "도착지 인계를 확인합니다."}}
        hidden = '<head><title>차량 인수 위치를 확인합니다.</title></head><script type="application/ld+json">도착지 인계를 확인합니다.</script>'
        result = diagnostic.check_visible_guidance(hidden, row)
        self.assertFalse(result["pickup_in_visible_html"])
        self.assertFalse(result["handover_in_visible_html"])
        self.assertEqual(result["status"], "REVIEW_RENDERED_GUIDANCE")
        html = '<section id="regional-direct-answer"><p>차량 인수 위치를 확인합니다.</p><section><p>예약 안내</p></section></section><p>도착지 인계를 확인합니다.</p>'
        result = diagnostic.check_visible_guidance(hidden + html, row)
        self.assertTrue(result["pickup_in_answer_section"])
        self.assertTrue(result["handover_in_visible_html"])
        self.assertEqual(result["status"], "BOTH_GUIDANCE_PARAGRAPHS_OBSERVED")

    def test_missing_source_is_unknown_not_success(self):
        with self.assertRaises(ValueError):
            diagnostic.check_visible_guidance("<p>예약</p>", {"pickup": "", "handover": "인계"})


    def test_extended_sample_source_identity(self):
        import json
        root = Path(__file__).resolve().parent.parent
        self.assertEqual(len(diagnostic.OFF_SITEMAP_POLICY_SAMPLE), 13)
        self.assertEqual(len(set(diagnostic.OFF_SITEMAP_POLICY_SAMPLE)), 13)
        self.assertEqual(len(diagnostic.REGIONAL_GUIDANCE_SAMPLE), 9)
        self.assertEqual(len({r[0] for r in diagnostic.REGIONAL_GUIDANCE_SAMPLE}), 9)
        for sample in [
            ("/daeri/gyeonggi/gwangmyeong-si/soha-dong/", "twenty-first-daeri", 2823),
            ("/daeri/gyeonggi/yongin-si/cheoin-gu/namsa-eup/", "eighteenth-daeri", 2228),
            ("/daeri/gangwon/yeongwol-gun/nam-myeon/", "twentieth-daeri", 2666),
        ]:
            self.assertIn(sample, diagnostic.REGIONAL_GUIDANCE_SAMPLE)
        for route, stem, record_id in diagnostic.REGIONAL_GUIDANCE_SAMPLE:
            self.assertIn(route, diagnostic.OFF_SITEMAP_POLICY_SAMPLE)
            source = json.loads((root / "data" / ("naver-regional-focus-" + stem + "-100.json")).read_text(encoding="utf-8"))
            rows = [r for r in source["priority"] if r["id"] == record_id]
            self.assertEqual(len(rows), 1)
            self.assertEqual(rows[0]["kind"], route.split("/")[1])
            guide = rows[0].get("bookingBody") or rows[0]
            self.assertTrue(guide.get("pickup"))
            self.assertTrue(guide.get("handover"))

if __name__ == "__main__":
    unittest.main()
