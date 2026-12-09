#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""verify_all.py — 로컬 정적 서버에서 KO/EN 검증을 한 번에 돌린다.

  python3 scripts/verify_all.py [--tag local]

순서: design-17 (KO·EN) → ui-craft strict (KO·EN, --gate) → check_i18n --strict
결과: reports/<tag>/ 에 JSON·Markdown, reports/ui-craft-{ko,en}.json, reports/i18n.json
"""
from __future__ import annotations

import argparse
import functools
import http.server
import json
import os
import pathlib
import socketserver
import subprocess
import sys
import threading

ROOT = pathlib.Path(__file__).resolve().parents[1]
for cand in (pathlib.Path("/workspace/pwlibs"), pathlib.Path.home() / "pwlibs"):
    if cand.exists():
        os.environ["LD_LIBRARY_PATH"] = str(cand) + ":" + os.environ.get("LD_LIBRARY_PATH", "")

sys.path.insert(0, str(ROOT / "scripts"))
import sandbox_browser  # noqa: E402,F401  (환경 준비)


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--tag", default="local")
    args = ap.parse_args()

    handler = functools.partial(Quiet, directory=str(ROOT))
    httpd = socketserver.ThreadingTCPServer(("127.0.0.1", 0), handler)
    httpd.allow_reuse_address = True
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    port = httpd.server_address[1]
    base = f"http://127.0.0.1:{port}/index.html"
    base_en = f"http://127.0.0.1:{port}/index.html?lang=en"
    out = ROOT / "reports" / args.tag
    out.mkdir(parents=True, exist_ok=True)

    ok = True
    print("== design-17 (KO·EN)")
    r = subprocess.run([
        sys.executable, "/workspace/scripts/design_17_audit.py", base, base_en,
        "--out-dir", str(out), "--shots", "--label", f"127.0.0.1:{port}=unseal-{args.tag}",
        "--fail-on-gate", "--fail-under", "100",
    ])
    ok = ok and r.returncode == 0

    print("== ui-craft strict (KO·EN)")
    for tag, u in (("ko", base), ("en", base_en)):
        r = subprocess.run([
            sys.executable, "/workspace/ui-craft-harness/tests/verify_ui_craft.py",
            "--url", u, "--strict", "--gate", "--min-score", "100",
            "--json", str(ROOT / "reports" / f"ui-craft-{tag}.json"),
        ])
        ok = ok and r.returncode == 0

    print("== check_i18n --strict")
    r = subprocess.run([
        sys.executable, str(ROOT / "scripts/check_i18n.py"), base,
        "--json", str(ROOT / "reports/i18n.json"), "--strict",
    ])
    ok = ok and r.returncode == 0

    print("\nVERDICT " + ("PASS" if ok else "FAIL"))
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
