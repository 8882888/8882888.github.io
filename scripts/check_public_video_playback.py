#!/usr/bin/env python3
"""Probe published video URLs on the official Cloudtype-backed domain."""
import json
import pathlib
import subprocess
import urllib.request
from urllib.parse import urlsplit

ROOT = pathlib.Path(__file__).resolve().parents[1]
data = json.loads((ROOT / "data/verified-video-publication.json").read_text())
clips = [c for c in data["clips"] if c["status"] == "published"]
if not clips:
    print("NO_PUBLISHED_VIDEOS: playback not verified")
    raise SystemExit(0)
for c in clips:
    for field in ("page_url", "thumbnail_url", "video_url"):
        url = c[field]
        if urlsplit(url).netloc != "jeongukdaeri.kr" or urlsplit(url).scheme != "https":
            raise ValueError("Unexpected URL")
        headers = {"User-Agent": "JeongukdaeriVideoAudit/1.0"}
        if field == "video_url":
            headers["Range"] = "bytes=0-65535"
        with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=30) as response:
            if urlsplit(response.geturl()).netloc != "jeongukdaeri.kr":
                raise ValueError("Unexpected redirect")
            mime = response.headers.get_content_type()
            if not mime.startswith({"page_url":"text/html","thumbnail_url":"image/","video_url":"video/"}[field]):
                raise ValueError("Unexpected MIME: " + mime)
            if not response.read(1024):
                raise ValueError("Empty response")
    subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-xerror", "-rw_timeout", "30000000", "-i", c["video_url"], "-map", "0:v:0", "-t", "2", "-f", "null", "-"], check=True, timeout=90)
    print("PUBLIC_VIDEO_DECODE_OK", c["id"])
