"""Offline fixtures for read-only production discovery diagnostics."""
import importlib.util
import pathlib
import unittest

spec = importlib.util.spec_from_file_location("diagnostics", pathlib.Path(__file__).resolve().parents[1] / "scripts/priority-live-url-diagnostics-20261128.py")
d = importlib.util.module_from_spec(spec)
spec.loader.exec_module(d)

class DiscoveryTests(unittest.TestCase):
    def test_normalized_links(self):
        html = '<a href="/daeri/">A</a><a href="https://jeongukdaeri.kr/taksong/#a">B</a><a rel="nofollow" href="/ignored/">C</a><a href="/daeri/?q=x">D</a><a href="https://other.example/daeri/">E</a>'
        self.assertEqual(d.normalized_followable_links(html, "/"), {"/daeri/", "/taksong/"})
        self.assertEqual(d.normalized_followable_links('<meta name="robots" content="noindex,nofollow">' + html, "/"), set())

    def test_nakdong_canonical_discovery(self):
        target = "/route-taksong/courses/nakdonggang/"
        self.assertIn(target, d.DISCOVERY_PARENTS)
        self.assertIn("/route-taksong/", d.DISCOVERY_PARENTS[target])
        self.assertIn("/route-taksong/centers/", d.DISCOVERY_PARENTS[target])
        self.assertIn("/special/national-cycling-tour/", d.DISCOVERY_PARENTS[target])
        self.assertIn("/route-taksong/centers/", d.DISCOVERY_PARENTS)
        self.assertIn("/special/national-cycling-tour/", d.DISCOVERY_PARENTS)
        self.assertEqual(d.normalized_followable_links(
            '<a href="' + target + '?from=center-27">query</a>', "/route-taksong/"), set())
        self.assertEqual(d.normalized_followable_links(
            '<a href="' + target + '#nakdong-andong">canonical section</a>', "/route-taksong/"), {target})

    def test_sitemap_counts(self):
        xml = '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://jeongukdaeri.kr/daeri/</loc></url></urlset>'
        self.assertEqual(d.sitemap_occurrences(xml, "/daeri/"), 1)
        self.assertEqual(d.sitemap_occurrences(xml, "/taksong/"), 0)
        with self.assertRaises(ValueError):
            d.sitemap_occurrences('<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"/>', "/daeri/")

    def test_readonly_pass_review_unknown(self):
        owners = {p: "/sitemap-priority.xml" for p in d.DISCOVERY_PARENTS}
        xml = '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + ''.join('<url><loc>' + d.BASE + p + '</loc></url>' for p in owners) + '</urlset>'
        pages = {"/robots.txt": "User-agent: *\nAllow: /\n", "/sitemap-priority.xml": xml}
        for target, parents in d.DISCOVERY_PARENTS.items():
            for parent in parents:
                pages[parent] = pages.get(parent, "") + '<a href="' + target + '">guide</a>'
        rows = d.inspect_discovery(owners, pages.__getitem__)["results"]
        self.assertTrue(all(r["technical_status"] == "PASS" for r in rows))
        self.assertTrue(all(r["naver_collection"] is None and r["naver_index"] is None for r in rows))
        pages["/robots.txt"] = "User-agent: Yeti\nDisallow: /daeri/\n"
        rows = {r["path"]: r for r in d.inspect_discovery(owners, pages.__getitem__)["results"]}
        self.assertIn("robots_rules_disallow_yeti", rows["/daeri/"]["issues"])
        del pages["/robots.txt"]
        rows = d.inspect_discovery(owners, pages.__getitem__)["results"]
        self.assertTrue(all(r["technical_status"] == "UNKNOWN" for r in rows))

if __name__ == "__main__":
    unittest.main()
