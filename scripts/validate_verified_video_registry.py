#!/usr/bin/env python3
"""Fail-closed validation of the nationwide video registry; does not publish media."""
import json
import pathlib
import re
from urllib.parse import urlsplit

ROOT = pathlib.Path(__file__).resolve().parents[1]
SITE = "https://jeongukdaeri.kr"

def validate(data, published_ids):
    if data.get("site") != SITE or data.get("phone") != "1811-4294":
        raise ValueError("Unexpected site or contact")
    seen = set()
    for clip in data["clips"]:
        key = clip["id"]
        if not re.fullmatch(r"[a-z0-9-]+", key) or key in seen:
            raise ValueError("Invalid or duplicate clip ID")
        seen.add(key)
        if clip["region"] not in data["regions"]:
            raise ValueError("Unknown region")
        if clip["status"] not in ("draft", "published"):
            raise ValueError("Unknown publication status")
        if clip["status"] != "published":
            continue
        if clip.get("ride_case_id") not in published_ids:
            raise ValueError("Missing published ride evidence")
        for flag in ("privacy_reviewed", "playback_verified", "thumbnail_verified", "live_page_verified"):
            if clip.get(flag) is not True:
                raise ValueError("Missing verification: " + flag)
        for field in ("page_url", "video_url", "thumbnail_url"):
            url = urlsplit(clip[field])
            if url.scheme != "https" or url.netloc != "jeongukdaeri.kr" or not url.path.strip("/"):
                raise ValueError("Invalid same-site public URL: " + field)
        if not all(str(clip.get(field, "")).strip() for field in ("title", "description", "upload_date")):
            raise ValueError("Missing video metadata")
    return len(seen)

if __name__ == "__main__":
    data = json.loads((ROOT / "data/verified-video-publication.json").read_text(encoding="utf-8"))
    published = json.loads((ROOT / "data/published-ride-case-ids.json").read_text(encoding="utf-8"))
    print("Validated video registry entries:", validate(data, {row["id"] for row in published}))
