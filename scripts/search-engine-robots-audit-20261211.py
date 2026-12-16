"""Read-only public robots policy sample, not evidence of crawler visits or indexing."""
import json
import unittest
from urllib.request import Request, urlopen
from urllib.robotparser import RobotFileParser
from urllib.parse import quote
from pathlib import Path

BASE = "https://jeongukdaeri.kr"
AGENTS = ("Yeti", "Googlebot", "bingbot", "OAI-SearchBot")
PATHS = ("/", "/daeri/", "/taksong/", "/service/long-distance-daeri/",
         "/service/long-distance-taksong/", "/service/corporate/",
         "/special/24-hour-service/", "/daeri/seoul/gangnam-gu/",
         "/taksong/jeju/", "/route-taksong/courses/nakdonggang/")

def evaluate(body):
    # Python's parser is a diagnostic approximation, not each engine's exact parser.
    if not body.strip() or body.lstrip().startswith("<"):
        raise ValueError("Missing or non-text robots document")
    parser = RobotFileParser()
    parser.parse(body.splitlines())
    rows = [{"path": path, "agent": agent,
             "parser_allows": parser.can_fetch(agent, BASE + quote(path))}
            for agent in AGENTS for path in PATHS]
    return {"scope": "robots.txt parser simulation only; no authenticated crawler visits or official index measurement",
            "rows": rows,
            "sitemaps": parser.site_maps() or [],
            "official_index": None}

def inspect(fetch=None):
    try:
        if fetch is None:
            with urlopen(Request(BASE + "/robots.txt", headers={"User-Agent": "Smart24-Public-URL-Diagnostic/1.0"}), timeout=15) as response:
                if response.status != 200 or response.geturl() != BASE + "/robots.txt":
                    raise ValueError("Unexpected HTTP status or final URL")
                if "text/plain" not in response.headers.get("Content-Type", "").lower():
                    raise ValueError("Unexpected content type")
                data = response.read(512001)
                if len(data) > 512000:
                    raise ValueError("robots exceeds diagnostic size")
                body = data.decode("utf-8")
        else:
            body = fetch()
        report = evaluate(body)
        report["status"] = "OBSERVED"
        return report
    except Exception:
        return {"status": "UNKNOWN", "scope": "public robots fetch or parsing unavailable",
                "rows": [], "official_index": None}

class PolicyTests(unittest.TestCase):
    def test_wildcard_allow(self):
        result = evaluate("User-agent: *\nAllow: /\nSitemap: https://jeongukdaeri.kr/sitemap-all.xml")
        self.assertEqual(len(result["rows"]), 40)
        self.assertTrue(all(x["parser_allows"] for x in result["rows"]))
        self.assertIsNone(result["official_index"])
    def test_separate_bot_restrictions(self):
        result = evaluate("User-agent: Googlebot\nDisallow: /\n\nUser-agent: *\nAllow: /")
        self.assertTrue(all(x["parser_allows"] == (x["agent"] != "Googlebot") for x in result["rows"]))
    def test_unavailable_is_not_allow(self):
        self.assertEqual(inspect(lambda: "<html>error</html>")["status"], "UNKNOWN")

if __name__ == "__main__":
    import sys
    if "--test" in sys.argv:
        unittest.main(argv=[sys.argv[0]])
    else:
        result = inspect()
        Path("search-engine-robots-audit.json").write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
        print(json.dumps(result, ensure_ascii=False))
