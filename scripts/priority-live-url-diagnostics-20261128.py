"""Read-only production URL inspection. Not a Naver index/collection report."""
import concurrent.futures
import json
import os
import time
import urllib.request
import urllib.error
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import quote, unquote, urlsplit, urljoin
from urllib.robotparser import RobotFileParser
from xml.etree import ElementTree

BASE = "https://jeongukdaeri.kr"
PATHS = [
    "/", "/taksong/", "/daeri/", "/설악산탁송/", "/지리산탁송/",
    "/daeri/gangwon/gangreung-si/", "/taksong/gangwon/gangreung-si/",
    "/route-taksong/", "/route-taksong/centers/",
    "/route-taksong/courses/nakdonggang/", "/route-taksong/courses/eastcoast/",
    "/route-taksong/courses/yeongsan/", "/route-taksong/courses/seomjin/",
    "/fare/", "/service/long-distance-daeri/",
    "/special/national-cycling-tour/", "/special/cycling-trail-transport/",
    "/service/corporate/", "/service/taksong/", "/service/long-distance-taksong/",
    "/special/24-hour-service/",
    "/service/heavy-truck-taksong/", "/service/taksong-purpose/",
    "/business/used-car/", "/business/", "/service/card-daeri/",
]
SPECIAL_SERVICE_PATHS = set(PATHS[-5:])
REGIONAL_CONTACT_PATHS = {"/taksong/busan/", "/taksong/daegu/", "/taksong/incheon/", "/taksong/seoul/", "/taksong/gyeongnam/changwon-si/", "/taksong/gyeonggi/suwon-si/"}
PATHS += sorted(REGIONAL_CONTACT_PATHS)
# Recheck the two coastal destinations previously flagged for similar content.
PATHS += [f"/{kind}/coast/{place}/" for kind in ("daeri", "taksong")
          for place in ("302819d23de3e6ffb046", "24768d2c4b08c99a81a6")]

class Metadata(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.canonicals = []
        self.robots = []
        self.descriptions = []
        self.social_meta = {}
        self.h1_count = 0
        self.links = set()
        self.followable_links = set()
        self.title = ""
        self.in_title = False
        self.ids = set()
        self.select_options = {}
        self.active_select = None
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if a.get("id"):
            self.ids.add(a["id"])
        if tag == "select":
            self.active_select = a.get("id")
            if self.active_select:
                self.select_options[self.active_select] = 0
        if tag == "option" and self.active_select and a.get("value") != "":
            self.select_options[self.active_select] += 1
        if tag == "h1":
            self.h1_count += 1
        if tag == "a" and a.get("href"):
            self.links.add(a["href"])
            if "nofollow" not in (a.get("rel") or "").lower().split():
                self.followable_links.add(a["href"])
        if tag == "title":
            self.in_title = True
        if tag == "link" and "canonical" in (a.get("rel") or "").lower().split():
            self.canonicals.append(a.get("href") or "")
        if tag == "meta":
            name = (a.get("name") or "").lower()
            value = a.get("content") or ""
            key = (a.get("property") or name).lower()
            if key.startswith(("og:", "twitter:")) or key == "application-name":
                self.social_meta.setdefault(key, []).append(value)
            if name in ("robots", "yeti", "naverbot"):
                self.robots.append(value)
            if name == "description":
                self.descriptions.append(value)
    def handle_endtag(self, tag):
        if tag == "select":
            self.active_select = None
        if tag == "title":
            self.in_title = False
    def handle_data(self, data):
        if self.in_title:
            self.title += data

def inspect(path):
    expected = BASE + path
    result = {"url": expected, "http_status": None, "technical_status": "UNKNOWN",
              "naver_collection": None, "naver_index": None}
    started = time.monotonic()
    try:
        request = urllib.request.Request(BASE + quote(path), headers={
            "User-Agent": "Smart24-Public-URL-Diagnostic/1.0", "Cache-Control": "no-cache"})
        with urllib.request.urlopen(request, timeout=15) as response:
            result["http_status"] = response.status
            result["final_url"] = unquote(response.geturl())
            result["content_type"] = response.headers.get("Content-Type", "")
            result["x_robots_tag"] = response.headers.get_all("X-Robots-Tag") or []
            parser = Metadata()
            raw = response.read(2_000_001)
            if len(raw) > 2_000_000:
                raise ValueError("Response exceeds metadata diagnostic size limit: " + path)
            parser.feed(raw.decode("utf-8"))
        result.update(title=parser.title.strip(), canonicals=parser.canonicals,
                      description_count=len(parser.descriptions),
                      robots=parser.robots, h1_count=parser.h1_count,
                      description=parser.descriptions[0] if len(parser.descriptions) == 1 else None)
        result["social_meta"] = parser.social_meta
        social_issues = []
        for key in ("og:title", "og:description", "og:url", "og:image", "og:site_name", "application-name"):
            values = parser.social_meta.get(key, [])
            if len(values) != 1 or not values[0].strip():
                social_issues.append("missing_empty_or_duplicate:" + key)
        for key in ("og:site_name", "application-name"):
            if parser.social_meta.get(key) != ["전국대리운전"]:
                social_issues.append("brand_mismatch:" + key)
        if [unquote(x) for x in parser.social_meta.get("og:url", [])] != [expected]:
            social_issues.append("og_url_mismatch")
        for key in ("og:image:width", "og:image:height", "og:image:alt", "twitter:image"):
            if not any(v.strip() for v in parser.social_meta.get(key, [])):
                social_issues.append("missing:" + key)
        for value in parser.social_meta.get("og:image", []):
            if urlsplit(value).scheme != "https" or not urlsplit(value).netloc:
                social_issues.append("og_image_not_absolute_https")
        result["social_meta_issues"] = social_issues
        result["social_meta_status"] = "REVIEW" if social_issues else "PASS"
        issues = []
        if result["http_status"] != 200:
            issues.append("non_200")
        if result["final_url"] != expected:
            issues.append("redirect_or_final_url_mismatch")
        if "text/html" not in result["content_type"].lower():
            issues.append("not_html")
        if [unquote(x) for x in parser.canonicals] != [expected]:
            issues.append("canonical_missing_duplicate_or_mismatch")
        if any("noindex" in value.lower() or "none" in value.lower().replace(",", " ").split()
               for value in parser.robots + result["x_robots_tag"]):
            issues.append("noindex_directive")
        if not result["title"]:
            issues.append("missing_title")
        if len(parser.descriptions) != 1 or not parser.descriptions[0].strip():
            issues.append("missing_or_duplicate_description")
        if parser.h1_count != 1:
            issues.append("missing_or_multiple_h1")
        if path == "/taksong/":
            direct = ["/route-taksong/courses/yeongsan/", "/route-taksong/courses/seomjin/",
                      "/route-taksong/courses/eastcoast/", "/route-taksong/courses/nakdonggang/",
                      "/special/national-cycling-tour/"]
            result["missing_direct_course_links"] = [p for p in direct if p not in parser.links]
            if result["missing_direct_course_links"]:
                issues.append("missing_direct_course_links")
        # Verify the deployed 24-hour discovery journey, not only the local PR test.
        required_links = {
            "/special/24-hour-service/": ["/daeri/", "/service/long-distance-daeri/"],
            "/daeri/": ["/service/long-distance-daeri/"],
        }.get(path)
        if required_links:
            live_links = normalized_followable_links(raw.decode("utf-8"), path)
            result["missing_direct_service_links"] = [p for p in required_links if p not in live_links]
            if result["missing_direct_service_links"]:
                issues.append("missing_direct_service_links")
            if path == "/special/24-hour-service/":
                legacy = {"/special/nationwide-daeri/", "/service/daeri/"}
                result["legacy_service_links"] = sorted(legacy & live_links)
                if result["legacy_service_links"]:
                    issues.append("legacy_service_links")
            result["telephone_link_present"] = "tel:18114294" in parser.links
            if not result["telephone_link_present"]:
                issues.append("missing_telephone_link")
        if path in REGIONAL_CONTACT_PATHS:
            result["regional_contact_present"] = "regional-contact-price-20261230" in parser.ids
            result["telephone_link_present"] = "tel:18114294" in parser.links
            result["regional_quote_form_present"] = "regional-direct-route-quote-20261107" in parser.ids
            if not all(result[key] for key in ("regional_contact_present", "telephone_link_present", "regional_quote_form_present")):
                issues.append("regional_contact_or_quote_missing")
            if path == "/taksong/gyeongnam/changwon-si/":
                if not all(term in result["title"] for term in ("창원탁송", "비용", "전화번호", "실제 운행후기")):
                    issues.append("changwon_contact_title_missing")
                if not result["description"] or not all(term in result["description"] for term in ("1811-4294", "예상요금", "전화번호")):
                    issues.append("changwon_contact_description_missing")
        if "/coast/" in path:
            result["telephone_link_present"] = "tel:18114294" in parser.links
            if not result["telephone_link_present"]:
                issues.append("missing_coastal_telephone_link")
        if path in SPECIAL_SERVICE_PATHS:
            result["telephone_link_present"] = "tel:18114294" in parser.links
            if not result["telephone_link_present"]:
                issues.append("missing_telephone_link")
            if path == "/service/heavy-truck-taksong/":
                result["truck_type_options"] = parser.select_options.get("truck-filter-type")
                result["truck_tonnage_options"] = parser.select_options.get("truck-filter-ton")
                if (result["truck_type_options"], result["truck_tonnage_options"]) != (66, 42):
                    issues.append("truck_filter_options_missing_or_mismatch")
                if "truck-type-tonnage-table" not in parser.ids:
                    issues.append("truck_catalog_missing")
                if "truck-inspection-tuning-20261223" not in parser.ids:
                    issues.append("truck_inspection_section_missing")
            if path == "/service/taksong-purpose/":
                if not all(term in result["title"] for term in ("자동차검사대행", "구조변경검사대행")):
                    issues.append("inspection_title_missing_keywords")
                if "vehicle-inspection-tuning-20261215" not in parser.ids:
                    issues.append("inspection_section_missing")
            if path == "/business/used-car/":
                result["used_truck_section_present"] = "used-truck-dealer-20261215" in parser.ids
            if path == "/business/":
                result["corporate_truck_section_present"] = "corporate-trucks" in parser.ids
                if not result["corporate_truck_section_present"]:
                    issues.append("corporate_truck_section_missing")
            if path == "/service/card-daeri/" and "카드대리운전" not in result["title"]:
                issues.append("card_driver_title_missing_keyword")
        result["issues"] = issues
        result["technical_status"] = "REVIEW" if issues else "PASS"
    except urllib.error.HTTPError as error:
        result.update(http_status=error.code, technical_status="REVIEW", error=str(error))
    except Exception as error:
        result["error"] = str(error)
    result["elapsed_s"] = round(time.monotonic() - started, 3)
    return result

# Cover every URL in the owner's Dec 4 Search Advisor top-ten document report.
# These probes describe discoverability, not actual Naver collection or indexing.
DISCOVERY_PARENTS = {
    "/daeri/gangwon/gangreung-si/": ["/daeri/gangwon/", "/daeri/"],
    "/daeri/": ["/"],
    "/service/taksong/": ["/taksong/", "/"],
    "/taksong/gangwon/gangreung-si/": ["/taksong/gangwon/", "/taksong/"],
    "/service/corporate/": ["/daeri/", "/"],
    "/": ["/daeri/", "/taksong/"],
    "/taksong/": ["/"],
    "/route-taksong/": ["/taksong/", "/"],
    "/service/long-distance-taksong/": ["/taksong/", "/"],
    "/service/long-distance-daeri/": ["/daeri/", "/"],
    # High-priority cycling discovery: exact canonical course, not a query variant.
    "/route-taksong/courses/nakdonggang/": ["/taksong/", "/route-taksong/", "/route-taksong/centers/", "/special/national-cycling-tour/", "/special/cycling-trail-transport/"],
    "/route-taksong/centers/": ["/route-taksong/", "/special/national-cycling-tour/"],
    "/special/national-cycling-tour/": ["/route-taksong/", "/route-taksong/centers/", "/taksong/"],
}

def read_public(path, max_bytes=4_000_000):
    request = urllib.request.Request(BASE + quote(path), headers={
        "User-Agent": "Smart24-Public-URL-Diagnostic/1.0", "Cache-Control": "no-cache"})
    with urllib.request.urlopen(request, timeout=15) as response:
        if response.status != 200 or unquote(response.geturl()) != BASE + path:
            raise ValueError("Unexpected HTTP status or final URL: " + path)
        raw = response.read(max_bytes + 1)
        if len(raw) > max_bytes:
            raise ValueError("Response exceeds diagnostic size limit: " + path)
        return raw.decode("utf-8")

def normalized_followable_links(html, parent):
    parser = Metadata()
    parser.feed(html)
    if any("nofollow" in value.lower().replace(",", " ").split() or
           "none" in value.lower().replace(",", " ").split() for value in parser.robots):
        return set()
    result = set()
    for link in parser.followable_links:
        parts = urlsplit(urljoin(BASE + parent, link))
        if parts.scheme == "https" and parts.netloc == urlsplit(BASE).netloc and not parts.query:
            result.add(unquote(parts.path))
    return result

def sitemap_occurrences(xml, target):
    root = ElementTree.fromstring(xml)
    ns = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
    if root.tag != ns + "urlset":
        raise ValueError("Expected a URL sitemap, not an index")
    return sum(unquote(loc.text or "") == BASE + target
               for loc in root.findall(ns + "url/" + ns + "loc"))

def inspect_discovery(owners, fetch=read_public):
    paths = {"/robots.txt"}
    for target, parents in DISCOVERY_PARENTS.items():
        paths.update(parents)
        if owners.get(target):
            paths.add(owners[target])
    cache, errors = {}, {}
    def load(path):
        try:
            return path, fetch(path), None
        except Exception as error:
            return path, None, str(error)
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
        for path, body, error in pool.map(load, sorted(paths)):
            if error is None:
                cache[path] = body
            else:
                errors[path] = error
    robots = None
    if "/robots.txt" in cache:
        robots = RobotFileParser()
        robots.parse(cache["/robots.txt"].splitlines())
    links = {}
    for parent in {p for group in DISCOVERY_PARENTS.values() for p in group}:
        if parent in cache:
            try:
                links[parent] = normalized_followable_links(cache[parent], parent)
            except Exception as error:
                errors[parent] = str(error)
    rows = []
    for target, parents in DISCOVERY_PARENTS.items():
        owner = owners.get(target)
        count = None
        if owner in cache:
            try:
                count = sitemap_occurrences(cache[owner], target)
            except Exception as error:
                errors[owner] = str(error)
        matching = [p for p in parents if target in links.get(p, set())]
        unknown = [p for p in parents if p not in links]
        allowed = robots.can_fetch("Yeti", BASE + quote(target)) if robots is not None else None
        issues = []
        if count is not None and count != 1:
            issues.append("expected_sitemap_occurrence_not_one")
        if not owner:
            issues.append("missing_source_sitemap_owner")
        if allowed is False:
            issues.append("robots_rules_disallow_yeti")
        if not matching and not unknown:
            issues.append("no_followable_link_in_sampled_parents")
        incomplete = count is None or allowed is None or (not matching and bool(unknown))
        rows.append({"path": target, "expected_sitemap": owner,
                     "sitemap_occurrences": count, "robots_rules_allow_yeti": allowed,
                     "sampled_parent_links": matching, "unverified_parents": unknown,
                     "technical_status": "REVIEW" if issues else "UNKNOWN" if incomplete else "PASS",
                     "issues": issues, "naver_collection": None, "naver_index": None})
    return {"scope": "sampled public discovery paths; robots rules are a simulation, not verified Yeti traffic",
            "results": rows, "fetch_errors": errors}


# Representative existing canonical regional service pages, not a full mobile
# rendering or actual telephone-call test. Never click a tel link.
REGIONAL_PHONE_SAMPLE = [
    "/daeri/seoul/gangnam-gu/", "/daeri/busan/haeundae-gu/",
    "/daeri/daegu/suseong-gu/", "/daeri/incheon/geomdan-gu/",
    "/daeri/gangwon/gangreung-si/", "/daeri/gyeonggi/gunpo-si/sanbon-dong/",
    "/taksong/daejeon/daedeok-gu/eupnae-dong/",
    "/taksong/chungbuk/goesan-gun/yeonpung-myeon/",
    "/taksong/jeju/", "/taksong/jeju/jeju-si/",
]

class RegionalPhoneMarkup(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.in_header = False
        self.header_links = []
        self.in_mobile_nav = False
        self.mobile_links = []
        self.header_cta_present = False
        self.header_first_cta = False
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "header":
            self.in_header = True
        if self.in_header and a.get("id") == "regional-header-consult-20261203":
            self.header_cta_present = True
            self.header_first_cta = not self.header_links
        if tag == "nav" and "regional-mobile-consult" in (a.get("class") or "").split():
            self.in_mobile_nav = True
        if tag == "a":
            href = a.get("href") or ""
            if self.in_header:
                self.header_links.append(href)
            if self.in_mobile_nav:
                self.mobile_links.append(href)
    def handle_endtag(self, tag):
        if tag == "header":
            self.in_header = False
        if tag == "nav":
            self.in_mobile_nav = False

def inspect_regional_phone_markup(path, html):
    expected = "tel:18775245" if path.startswith("/taksong/jeju/") else "tel:18114294"
    p = RegionalPhoneMarkup()
    p.feed(html)
    issues = []
    if not p.header_cta_present or not p.header_first_cta:
        issues.append("header_consult_not_before_navigation")
    if not p.header_links or p.header_links[0] != expected:
        issues.append("first_header_link_wrong_or_missing")
    if expected not in p.mobile_links:
        issues.append("mobile_sticky_phone_wrong_or_missing")
    return {"path": path, "expected_phone_href": expected,
            "technical_status": "REVIEW" if issues else "PASS",
            "issues": issues}

def inspect_regional_phone_sample(owners, fetch=read_public):
    def check(path):
        if path not in owners:
            return {"path": path, "technical_status": "UNKNOWN",
                    "issues": ["missing_source_sitemap_owner"]}
        try:
            return inspect_regional_phone_markup(path, fetch(path))
        except Exception:
            return {"path": path, "technical_status": "UNKNOWN",
                    "issues": ["public_fetch_or_parse_failed"]}
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
        rows = list(pool.map(check, REGIONAL_PHONE_SAMPLE))
    return {"scope": "HTML order and tel href only; no visual viewport or actual call verification",
            "results": rows}

# Known source-only backlog examples, not a request to publish or index them.
OFF_SITEMAP_POLICY_SAMPLE = [
    "/daeri/daegu/dong-gu/pyeonggwang-dong/",
    "/taksong/daegu/dong-gu/pyeonggwang-dong/",
    "/daeri/seoul/dongdaemun-gu/jegi-dong/",
    "/taksong/incheon/yeongjong-gu/nambuk-dong/",
    "/daeri/gyeonggi/gapyeong-gun/buk-myeon/mokdong-ri/",
    "/taksong/gyeonggi/gapyeong-gun/buk-myeon/mokdong-ri/",
    "/daeri/gangwon/samcheok-si/dogye-eup/jeom-ri/",
    "/taksong/jeju/jeju-si/gujwa-eup/dongbok-ri/",
    "/taksong/gyeonggi/gwacheon-si/munwon-dong/",
    "/taksong/jeonbuk/namwon-si/inwol-myeon/",
    "/daeri/gyeonggi/gwangmyeong-si/soha-dong/",
    "/daeri/gyeonggi/yongin-si/cheoin-gu/namsa-eup/",
    "/daeri/gangwon/yeongwol-gun/nam-myeon/",
]

def classify_off_sitemap_policy(row):
    status = row.get("http_status")
    issues = row.get("issues", [])
    if status is None:
        return "UNKNOWN"
    if status != 200:
        return "NON_200"
    if "redirect_or_final_url_mismatch" in issues:
        return "REDIRECTED"
    if row.get("error") or "not_html" in issues or row.get("technical_status") == "UNKNOWN":
        return "UNKNOWN"
    if "noindex_directive" in issues:
        return "NOINDEX_DIRECTIVE"
    if "canonical_missing_duplicate_or_mismatch" in issues:
        return "CANONICAL_REVIEW"
    if row.get("technical_status") == "PASS":
        return "SELF_CANONICAL_NO_NOINDEX_OBSERVED"
    return "OTHER_METADATA_REVIEW"

def inspect_off_sitemap_policy(owners, probe=inspect):
    def check(path):
        if path in owners:
            return {"path": path, "source_owner": owners[path],
                    "observed_policy": "NOW_SOURCE_OWNED", "naver_index": None}
        try:
            row = probe(path)
            return {"path": path, "source_owner": None,
                    "observed_policy": classify_off_sitemap_policy(row),
                    "http_status": row.get("http_status"),
                    "issues": row.get("issues", []),
                    "naver_index": None}
        except Exception:
            return {"path": path, "source_owner": None,
                    "observed_policy": "UNKNOWN", "naver_index": None}
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(check, OFF_SITEMAP_POLICY_SAMPLE))
    return {"scope": "Thirteen source-registry samples only; no live sitemap completeness, crawler authentication, actual Naver index or publication claim",
            "results": results}

def inspect_off_sitemap_parent_discovery(policy, fetch=read_public):
    """Only inspect immediate parent HTML for observed indexable source-unowned pages."""
    candidates = [r for r in policy["results"]
                  if r.get("source_owner") is None
                  and r.get("observed_policy") == "SELF_CANONICAL_NO_NOINDEX_OBSERVED"]
    parents = sorted({r["path"].rstrip("/").rsplit("/", 1)[0] + "/" for r in candidates})
    def load(parent):
        try:
            return parent, normalized_followable_links(fetch(parent), parent)
        except Exception:
            return parent, None
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        links = dict(pool.map(load, parents))
    results = []
    for row in policy["results"]:
        path = row["path"]
        parent = path.rstrip("/").rsplit("/", 1)[0] + "/"
        if row not in candidates:
            status = "NOT_ELIGIBLE_FOR_SAMPLE"
            linked = None
        elif links.get(parent) is None:
            status = "UNKNOWN"
            linked = None
        else:
            linked = path in links[parent]
            status = "PARENT_HTML_LINK_PRESENT" if linked else "PARENT_HTML_LINK_MISSING"
        results.append({"path": path, "parent": parent,
                        "observed_policy": row.get("observed_policy"),
                        "parent_html_followable_link": linked,
                        "status": status, "naver_index": None})
    return {"scope": "Immediate parent HTML link sample only; no parent HTTP robots header, sitewide orphan, sitemap eligibility or official index claim",
            "results": results}

# Verify source-to-render visibility on nine reviewed pages, including three recent driver guides.
# Keep the report bounded: only booleans and known public route IDs, never HTML.
REGIONAL_GUIDANCE_SAMPLE = [
    ("/daeri/seoul/dongdaemun-gu/jegi-dong/", "twenty-first-daeri", 2811),
    ("/daeri/daegu/dong-gu/pyeonggwang-dong/", "twenty-first-daeri", 2845),
    ("/taksong/daegu/dong-gu/pyeonggwang-dong/", "twenty-first-taksong", 2745),
    ("/taksong/incheon/yeongjong-gu/nambuk-dong/", "fifteenth-taksong", 1532),
    ("/taksong/gyeonggi/gwacheon-si/munwon-dong/", "seventeenth-taksong", 1961),
    ("/taksong/jeonbuk/namwon-si/inwol-myeon/", "nineteenth-taksong", 2381),
    ("/daeri/gyeonggi/gwangmyeong-si/soha-dong/", "twenty-first-daeri", 2823),
    ("/daeri/gyeonggi/yongin-si/cheoin-gu/namsa-eup/", "eighteenth-daeri", 2228),
    ("/daeri/gangwon/yeongwol-gun/nam-myeon/", "twentieth-daeri", 2666),
]

class VisibleGuideText(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.hidden = []
        self.in_answer = False
        self.section_depth = 0
        self.text = []
        self.answer_text = []
    def handle_starttag(self, tag, attrs):
        if tag in ("head", "script", "style", "template", "noscript"):
            self.hidden.append(tag)
        if tag == "section":
            if self.in_answer:
                self.section_depth += 1
            elif dict(attrs).get("id") == "regional-direct-answer":
                self.in_answer = True
                self.section_depth = 1
    def handle_endtag(self, tag):
        if self.hidden and tag == self.hidden[-1]:
            self.hidden.pop()
        if tag == "section" and self.in_answer:
            self.section_depth -= 1
            if not self.section_depth:
                self.in_answer = False
    def handle_data(self, data):
        if not self.hidden:
            self.text.append(data)
            if self.in_answer:
                self.answer_text.append(data)

def check_visible_guidance(html, row):
    guide = row.get("bookingBody") or row
    pickup, handover = guide.get("pickup"), guide.get("handover")
    if not isinstance(pickup, str) or not pickup.strip() or not isinstance(handover, str) or not handover.strip():
        raise ValueError("Missing source guidance")
    parser = VisibleGuideText()
    parser.feed(html)
    def norm(value):
        return " ".join(value.split())
    full = norm(" ".join(parser.text))
    direct = norm(" ".join(parser.answer_text))
    result = {"pickup_in_visible_html": norm(pickup) in full,
              "pickup_in_answer_section": norm(pickup) in direct,
              "handover_in_visible_html": norm(handover) in full}
    result["status"] = "BOTH_GUIDANCE_PARAGRAPHS_OBSERVED" if result["pickup_in_visible_html"] and result["handover_in_visible_html"] else "REVIEW_RENDERED_GUIDANCE"
    return result

def inspect_regional_guidance_sample(fetch=read_public, source_root=None):
    root = source_root or Path(__file__).resolve().parent.parent
    def check(item):
        route, stem, record_id = item
        row = {"path": route, "source_id": record_id, "naver_index": None}
        try:
            source = json.loads((root / "data" / ("naver-regional-focus-" + stem + "-100.json")).read_text(encoding="utf-8"))
            matches = [x for x in source["priority"] if x["id"] == record_id]
            if len(matches) != 1:
                raise ValueError("Source identity not unique")
            row.update(check_visible_guidance(fetch(route), matches[0]))
        except Exception:
            row["status"] = "UNKNOWN"
        return row
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(check, REGIONAL_GUIDANCE_SAMPLE))
    return {"scope": "Source text in parsed public HTML only; not browser viewport, customer call, dispatch or index verification",
            "results": results}

def main():
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
        rows = list(pool.map(inspect, PATHS))
    for key in ("title", "description"):
        groups = {}
        for row in rows:
            if row.get(key):
                groups.setdefault(row[key].strip(), []).append(row)
        for group in groups.values():
            if len(group) > 1:
                for row in group:
                    row.setdefault("issues", []).append("duplicate_" + key + "_in_priority_sample")
                    row["technical_status"] = "REVIEW"
    report = {"scope": "public HTTP/HTML technical diagnostic only",
              "commit": os.environ.get("GITHUB_SHA"),
              "naver_official_status": "NOT_INSPECTED",
              "results": rows}
    owners = json.loads((Path(__file__).resolve().parent.parent / "data/sitemap-url-owners.json").read_text(encoding="utf-8"))
    report["priority_discovery"] = inspect_discovery(owners)
    report["regional_phone_markup"] = inspect_regional_phone_sample(owners)
    report["off_sitemap_policy"] = inspect_off_sitemap_policy(owners)
    report["off_sitemap_parent_discovery"] = inspect_off_sitemap_parent_discovery(report["off_sitemap_policy"])
    report["regional_guidance_visibility"] = inspect_regional_guidance_sample()
    out = Path("priority-live-url-report.json")
    out.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    summary = os.environ.get("GITHUB_STEP_SUMMARY")
    lines = ["### Priority public URL diagnostics (not Naver indexing)",
             "| URL | HTTP | Technical status | Issues |", "|---|---:|---|---|"]
    for row in rows:
        lines.append("| {} | {} | {} | {} |".format(
            row["url"], row["http_status"] or "unknown", row["technical_status"],
            ", ".join(row.get("issues", [])) or ("request error" if row.get("error") else "—")))
    lines.extend(["", "### Search Advisor top-ten and priority cycling public discovery sample", "| URL | Expected sitemap occurrences | Robots rule allows Yeti | Sampled parent links | Status |", "|---|---:|---|---|---|"])
    for row in report["priority_discovery"]["results"]:
        lines.append("| {} | {} | {} | {} | {} |".format(row["path"], row["sitemap_occurrences"], row["robots_rules_allow_yeti"], ", ".join(row["sampled_parent_links"]) or "—", row["technical_status"]))
    lines.extend(["", "### Regional header phone markup sample (no call placed)", "| URL | Expected phone href | Status |", "|---|---|---|"])
    for row in report["regional_phone_markup"]["results"]:
        lines.append("| {} | {} | {} |".format(row["path"], row.get("expected_phone_href", "unknown"), row["technical_status"]))
    lines.append("Naver collection and index status are unknown until checked in Search Advisor.")
    if summary:
        with open(summary, "a", encoding="utf-8") as fp:
            fp.write("\n" + "\n".join(lines) + "\n")
    print(json.dumps(report, ensure_ascii=False))
if __name__ == "__main__":
    main()
