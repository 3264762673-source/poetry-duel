#!/usr/bin/env python3
"""Static and post-build validation for build_print_pdf.py outputs."""
from __future__ import annotations

import argparse
import json
import math
import struct
import sys
from pathlib import Path


MM = 72.0 / 25.4
A3_POINTS = (297.0 * MM, 420.0 * MM)
EXPECTED_BLEED = (2272, 3072)
SLOTS_PER_PAGE = 12
EXPECTED_CARDS = 288
EXPECTED_REFERENCES = 10
EXPECTED_FRONTS = EXPECTED_CARDS + EXPECTED_REFERENCES


def die(message: str) -> None:
    raise ValueError(message)


def png_size(path: Path) -> tuple[int, int]:
    with path.open("rb") as stream:
        header = stream.read(24)
    if header[:8] != b"\x89PNG\r\n\x1a\n" or header[12:16] != b"IHDR":
        die(f"不是 PNG：{path}")
    return struct.unpack(">II", header[16:24])


def check_pdf(pdf_path: Path, expected_pages: int, label: str) -> None:
    if not pdf_path.is_file():
        die(f"缺少 {label} PDF：{pdf_path}")
    try:
        from pypdf import PdfReader
    except ImportError as error:
        die("缺少 pypdf；请以已安装 pypdf 的 Python 运行：" + str(error))
    reader = PdfReader(str(pdf_path))
    if len(reader.pages) != expected_pages:
        die(f"{label}页数错误：预期 {expected_pages}，实际 {len(reader.pages)}")
    for number, page in enumerate(reader.pages, 1):
        box = page.mediabox
        width, height = float(box.width), float(box.height)
        if abs(width - A3_POINTS[0]) > 0.5 or abs(height - A3_POINTS[1]) > 0.5:
            die(f"{label}第 {number} 页不是 A3 portrait：{width:.2f} x {height:.2f} pt")
    print(f"PASS {label}: {len(reader.pages)} 页 A3 portrait")


def parse_args(argv: list[str]) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Check A3 geometry, page counts, source images, and Poppler handoff location.")
    parser.add_argument("--layout", type=Path, required=True, help="build_print_pdf.py 生成的 print-layout.json")
    parser.add_argument("--render-dir", type=Path, help="可选：已创建、供 pdftoppm 写入 PNG 的目录；本脚本不会渲染。")
    return parser.parse_args(argv)


def main(argv: list[str]) -> int:
    args = parse_args(argv)
    layout_path = args.layout.resolve()
    if not layout_path.is_file():
        die(f"缺少布局清单：{layout_path}")
    layout = json.loads(layout_path.read_text(encoding="utf-8"))
    if layout.get("schema") != "poemfight-print-5.18-layout/v1":
        die("布局清单 schema 错误")
    paper = layout.get("paper", {})
    if (paper.get("widthMm"), paper.get("heightMm")) != (297.0, 420.0):
        die("布局清单纸张不是 297 x 420 mm A3")
    grid = layout.get("grid", {})
    if (grid.get("columns"), grid.get("rows"), grid.get("slotsPerPage")) != (3, 4, SLOTS_PER_PAGE):
        die("布局清单不是 A3 3 x 4")
    if grid.get("bleedMm") != [71.0, 96.0] or grid.get("trimMm") != [65.0, 90.0]:
        die("布局清单卡牌物理尺寸错误")
    duplex = layout.get("duplex", {})
    if duplex.get("flip") != "long-edge" or duplex.get("backColumnOrder") != [2, 1, 0] or duplex.get("backRowOrder") != [0, 1, 2, 3]:
        die("双面翻转/背面镜像声明错误")
    source = layout.get("source", {})
    root = Path(source["root"])
    fronts = source.get("fronts")
    if not isinstance(fronts, list) or len(fronts) != EXPECTED_FRONTS:
        die(f"布局清单必须恰好记录 {EXPECTED_FRONTS} 张正面（{EXPECTED_CARDS} 对战卡 + {EXPECTED_REFERENCES} 参考卡）")
    card_count = sum(1 for entry in fronts if entry.get("role") == "card")
    reference_count = sum(1 for entry in fronts if entry.get("role") == "reference")
    if card_count != EXPECTED_CARDS or reference_count != EXPECTED_REFERENCES:
        die(f"布局清单必须为 {EXPECTED_CARDS} 张对战卡 + {EXPECTED_REFERENCES} 张参考卡，实际 {card_count} + {reference_count}")
    for entry in fronts:
        path = root / entry["path"]
        if png_size(path) != EXPECTED_BLEED:
            die(f"输入图尺寸错误（必须 2272x3072）：{path}")
    card_back = Path(source["cardBack"])
    if png_size(card_back) != EXPECTED_BLEED:
        die(f"卡背尺寸错误（必须 2272x3072）：{card_back}")
    expected_pages = math.ceil(len(fronts) / SLOTS_PER_PAGE)
    if expected_pages != 25:
        die(f"5.18 每版前/背应各为 25 页，实际计算 {expected_pages}")
    outputs = layout.get("outputs", {})
    if outputs.get("frontPages") != expected_pages or outputs.get("backPages") != expected_pages:
        die("布局清单页数与卡图数量不一致")
    if outputs.get("placedImagesPerFace") != len(fronts):
        die("布局清单每面图片数量不一致")
    check_pdf(Path(outputs["frontPdf"]), expected_pages, "正面")
    check_pdf(Path(outputs["backPdf"]), expected_pages, "背面")
    if args.render_dir:
        render_dir = args.render_dir.resolve()
        if not render_dir.is_dir():
            die(f"Poppler 渲染目录尚未创建：{render_dir}")
        print("POPPLER HANDOFF (not executed):")
        print(f'  pdftoppm -r 150 -png "{outputs["frontPdf"]}" "{render_dir / "front"}"')
        print(f'  pdftoppm -r 150 -png "{outputs["backPdf"]}" "{render_dir / "back"}"')
    print(f"PASS print-5.18: {card_count} cards + {len(fronts) - card_count} reference cards; {expected_pages} paired pages")
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main(sys.argv[1:]))
    except (ValueError, OSError, KeyError, json.JSONDecodeError) as error:
        print(f"[check-print-5.18] ERROR: {error}", file=sys.stderr)
        raise SystemExit(2)
