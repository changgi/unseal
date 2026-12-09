#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Unseal 아이콘·공유 카드(og.png 1200×630)를 만든다. 화면과 같은 팔레트, Pillow 만 사용.

실행: python3 scripts/make_og.py
"""
from __future__ import annotations

import pathlib

from PIL import Image, ImageDraw, ImageFont

ROOT = pathlib.Path(__file__).resolve().parents[1]
ASSETS = ROOT / "assets"

FONT_SANS = ["/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.otf", "/usr/share/fonts/truetype/nanum/NanumGothic.ttf"]
FONT_SANS_B = ["/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Bold.otf", "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.otf", "/usr/share/fonts/truetype/nanum/NanumGothicBold.ttf"]
FONT_SERIF_B = ["/usr/share/fonts/pickle-hwp/NotoSerifCJKkr-Bold.otf", "/usr/share/fonts/pickle-hwp/NotoSerifCJKkr-Regular.otf", "/usr/share/fonts/truetype/nanum/NanumMyeongjoBold.ttf"]
FONT_MONO = ["/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"]

PAPER = (243, 241, 234)
CARD = (255, 253, 246)
INK = (26, 33, 28)
INK2 = (38, 48, 42)
MUT = (71, 83, 75)
FAINT = (94, 89, 77)
RULE = (213, 209, 195)
GREEN = (35, 64, 58)
SEAL = (141, 47, 35)
MINT = (207, 220, 214)


def _font(paths, size):
    for p in paths:
        if pathlib.Path(p).exists():
            try:
                return ImageFont.truetype(p, size)
            except OSError:
                continue
    return ImageFont.load_default()


def sans(size):
    return _font(FONT_SANS, size)


def sans_b(size):
    return _font(FONT_SANS_B, size)


def serif_b(size):
    return _font(FONT_SERIF_B, size)


def mono(size):
    return _font(FONT_MONO, size)


def draw_mark(img: Image.Image, x: int, y: int, w: int, h: int, scale: float) -> None:
    """깊은 녹색 바탕 위에 종이 한 장과 봉인(주홍 원)."""
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([x, y, x + w, y + h], radius=int(13 * scale), fill=GREEN)
    pad = 16 * scale
    page = [x + pad, y + pad * 0.8, x + w - pad, y + h - pad * 1.25]
    d.rectangle(page, outline=(246, 243, 233), width=max(1, int(2 * scale)))
    for i in range(3):
        yy = page[1] + (page[3] - page[1]) * (0.28 + i * 0.2)
        d.line([page[0] + 6 * scale, yy, page[2] - 12 * scale, yy], fill=(220, 226, 220), width=max(1, int(1.4 * scale)))
    r = 11 * scale
    cx, cy = page[2] - 2 * scale, page[3] - 2 * scale
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=SEAL)


def icons() -> None:
    svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Unseal">\n'
        '<rect width="64" height="64" rx="13" fill="#23403a"/>\n'
        '<rect x="16" y="13" width="32" height="35" fill="none" stroke="#f6f3e9" stroke-width="2"/>\n'
        '<path d="M21 22h22M21 28h22M21 34h16" stroke="#dce2dc" stroke-width="1.6"/>\n'
        '<circle cx="47" cy="47" r="11" fill="#8d2f23"/>\n'
        "</svg>\n"
    )
    (ASSETS / "favicon.svg").write_text(svg, encoding="utf-8")

    for size, name in [(32, "favicon-32.png"), (180, "apple-touch-icon.png"), (192, "icon-192.png"), (512, "icon-512.png")]:
        img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        draw_mark(img, 0, 0, size, size, size / 64)
        img.save(ASSETS / name)


def og_card() -> None:
    W, H = 1200, 630
    img = Image.new("RGB", (W, H), PAPER)
    d = ImageDraw.Draw(img)
    for x in range(0, W, 40):
        d.line([x, 0, x, H], fill=(236, 233, 223), width=1)
    for y in range(0, H, 40):
        d.line([0, y, W, y], fill=(236, 233, 223), width=1)
    d.rectangle([0, 0, W, 10], fill=GREEN)

    mark = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
    draw_mark(mark, 0, 0, 64, 64, 1.0)
    img.paste(mark, (64, 54), mark)
    d.text((136, 58), "Unseal", font=serif_b(40), fill=INK)
    d.text((138, 104), "공개 재분류 심사 · disclosure review", font=sans(19), fill=MUT)

    d.text((64, 170), "30년이 지난 비공개 기록물,", font=serif_b(54), fill=INK)
    d.text((64, 238), "열 준비가 되었나", font=serif_b(54), fill=INK)
    d.text((64, 330), "30년 경과 · 5년 주기 도래 · 사유·근거 누락 ·", font=sans(23), fill=INK2)
    d.text((64, 366), "개인정보 예외 · 생산기관 의견청취를", font=sans(23), fill=INK2)
    d.text((64, 402), "행 번호와 함께 찾아 공개 판정을 만듭니다.", font=sans(23), fill=INK2)

    # 표본 카드
    d.rounded_rectangle([784, 146, 1136, 486], radius=18, fill=CARD, outline=RULE, width=2)
    d.text((816, 172), "표본 · 한빛시 기록원 2026", font=sans_b(19), fill=INK)
    d.rounded_rectangle([816, 208, 892, 288], radius=12, fill=(246, 227, 220), outline=SEAL, width=2)
    d.text((838, 226), "F", font=serif_b(42), fill=SEAL)
    d.text((912, 216), "43.5", font=serif_b(54), fill=GREEN)
    d.text((1044, 248), "/ 100", font=mono(21), fill=FAINT)
    rows = [("30년 지난 비공개", "7건"), ("5년 주기 도래", "5건"), ("사유·근거 없음", "1건")]
    y = 316
    for k, v in rows:
        d.text((816, y), k, font=sans(19), fill=INK2)
        d.text((1032, y), v, font=sans_b(19), fill=SEAL)
        d.line([816, y + 33, 1106, y + 33], fill=RULE, width=1)
        y += 46
    d.text((816, 444), "23 records · 12 findings · 2 open / 19 closed", font=mono(16), fill=MUT)

    d.text((64, 536), "changgi.github.io/unseal · MIT · no server", font=mono(19), fill=MUT)
    img.save(ROOT / "og.png")


if __name__ == "__main__":
    icons()
    og_card()
    print("icons + og.png written")
