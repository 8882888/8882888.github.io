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
        self.assertEqual(len(report["results"]), 8)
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

if __name__ == "__main__":
    unittest.main()
