import importlib.util
import pathlib
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("diagnostic", ROOT / "scripts/priority-live-url-diagnostics-20261128.py")
diag = importlib.util.module_from_spec(spec)
spec.loader.exec_module(diag)

def html(phone, early="", sticky=True):
    return '<header>'+early+'<div id="regional-header-consult-20261203"><a href="'+phone+'">전화</a></div><nav><a href="/">홈</a></nav></header>'+('<nav class="regional-mobile-consult"><a href="/fare/">요금</a><a href="'+phone+'">전화</a></nav>' if sticky else '')

class RegionalPhoneTests(unittest.TestCase):
    def test_main_number(self):
        self.assertEqual(diag.inspect_regional_phone_markup("/daeri/seoul/gangnam-gu/",html("tel:18114294"))["technical_status"],"PASS")
    def test_jeju_number(self):
        self.assertEqual(diag.inspect_regional_phone_markup("/taksong/jeju/jeju-si/",html("tel:18775245"))["technical_status"],"PASS")
        self.assertEqual(diag.inspect_regional_phone_markup("/taksong/jeju/jeju-si/",html("tel:18114294"))["technical_status"],"REVIEW")
    def test_early_navigation_and_sticky_missing(self):
        result=diag.inspect_regional_phone_markup("/daeri/seoul/gangnam-gu/",html("tel:18114294",'<a href="/">홈</a>',False))
        self.assertEqual(len(result["issues"]),3)
    def test_fetch_failure_unknown(self):
        def fail(path): raise RuntimeError("private detail")
        report=diag.inspect_regional_phone_sample(dict.fromkeys(diag.REGIONAL_PHONE_SAMPLE,"/sitemap.xml"),fail)
        self.assertTrue(all(r["technical_status"]=="UNKNOWN" for r in report["results"]))
        self.assertNotIn("private detail",str(report))

if __name__=="__main__":
    unittest.main()
