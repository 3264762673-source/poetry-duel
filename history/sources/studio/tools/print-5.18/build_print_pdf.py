#!/usr/bin/env python3
"""Build duplex-ready A3 print PDFs for one Poemfight 5.18 card edition.

This script deliberately does not render cards.  Its only inputs are final PNG
exports produced by the card pipeline.  It refuses sample-sized or malformed
input before creating either PDF.
"""
from __future__ import annotations

import argparse
import json
import math
import struct
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Iterable


PROJECT_ROOT = Path(__file__).resolve().parents[2]
MM = 72.0 / 25.4
A3_W_MM, A3_H_MM = 297.0, 420.0
BLEED_W_MM, BLEED_H_MM = 71.0, 96.0
TRIM_INSET_MM, TRIM_W_MM, TRIM_H_MM = 3.0, 65.0, 90.0
COLS, ROWS = 3, 4
SLOTS_PER_PAGE = COLS * ROWS
EXPECTED_BLEED_SIZE = (2272, 3072)


@dataclass(frozen=True)
class CardImage:
    path: Path
    role: str  # card or reference


def die(message: str) -> "None":
    raise ValueError(message)


def natural_key(path: Path) -> list[object]:
    import re
    return [int(part) if part.isdigit() else part.casefold() for part in re.split(r"(\d+)", path.as_posix())]


def png_size(path: Path) -> tuple[int, int]:
    """Read PNG dimensions without relying on Pillow or the system Python setup."""
    with path.open("rb") as stream:
        header = stream.read(24)
    if header[:8] != b"\x89PNG\r\n\x1a\n" or header[12:16] != b"IHDR":
        die(f"不是可用的 PNG：{path}")
    return struct.unpack(">II", header[16:24])


def pngs_in(directory: Path, label: str) -> list[Path]:
    if not directory.is_dir():
        die(f"{label}目录不存在：{directory}")
    files = sorted((item for item in directory.rglob("*.png") if item.is_file()), key=natural_key)
    if not files:
        die(f"{label}目录没有 PNG：{directory}")
    return files


def discover_card_back(root: Path) -> Path:
    candidates = sorted(
        (path for path in root.rglob("*.png") if path.is_file() and "back" in path.stem.casefold()),
        key=natural_key,
    )
    if len(candidates) != 1:
        die("未能唯一发现卡背；请用 --card-back 明确指定（文件名应含 back）：" + str(root))
    return candidates[0]


def load_manifest(path: Path) -> dict:
    if not path.is_file():
        die(f"缺少 manifest：{path}")
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as error:
        die(f"manifest 不是 JSON：{path} ({error})")
    if not isinstance(data, dict):
        die(f"manifest 顶层必须是对象：{path}")
    return data


def manifest_card_count(manifest: dict) -> int | None:
    cards = manifest.get("cards")
    if isinstance(cards, list):
        return len(cards)
    for key in ("cardCount", "card_count"):
        value = manifest.get(key)
        if isinstance(value, int):
            return value
    counts = manifest.get("counts")
    if isinstance(counts, dict):
        value = counts.get("cards")
        if isinstance(value, int):
            return value
    return None


def validate_manifest_edition(manifest: dict, edition: str, path: Path) -> None:
    """Reject an explicit, contradictory profile/version label without guessing schemas."""
    candidates: list[str] = []
    for key in ("edition", "profileId", "version"):
        value = manifest.get(key)
        if isinstance(value, str):
            candidates.append(value)
    profile = manifest.get("profile")
    if isinstance(profile, dict):
        for key in ("id", "edition", "versionCode"):
            value = profile.get(key)
            if isinstance(value, str):
                candidates.append(value)
    for value in candidates:
        lowered = value.casefold()
        if "original" in lowered and edition != "original":
            die(f"manifest 明确标为 original，却要求印刷 {edition}：{path}")
        if "balanced" in lowered and edition != "balanced":
            die(f"manifest 明确标为 balanced，却要求印刷 {edition}：{path}")


def validate_image(path: Path, expected: tuple[int, int], label: str) -> None:
    size = png_size(path)
    if size != expected:
        die(f"{label}尺寸必须为 {expected[0]}x{expected[1]}，实际为 {size[0]}x{size[1]}：{path}")


def page_origin(column: int, row: int) -> tuple[float, float]:
    # ReportLab's origin is bottom-left.  The grid is centered on A3 with no
    # inter-card gap: adjacent 3 mm bleeds meet, while crop marks stay inside it.
    grid_w = COLS * BLEED_W_MM
    grid_h = ROWS * BLEED_H_MM
    x_mm = (A3_W_MM - grid_w) / 2.0 + column * BLEED_W_MM
    y_mm = (A3_H_MM - grid_h) / 2.0 + (ROWS - 1 - row) * BLEED_H_MM
    return x_mm * MM, y_mm * MM


def draw_crop_marks(canvas, x: float, y: float) -> None:
    inset, trim_w, trim_h = TRIM_INSET_MM * MM, TRIM_W_MM * MM, TRIM_H_MM * MM
    length, gap = 2.25 * MM, 0.35 * MM
    left, bottom = x + inset, y + inset
    right, top = left + trim_w, bottom + trim_h
    canvas.setLineWidth(0.28)
    canvas.setStrokeColorRGB(0.0, 0.0, 0.0)
    for px, py, sx, sy in ((left, bottom, -1, -1), (right, bottom, 1, -1), (left, top, -1, 1), (right, top, 1, 1)):
        canvas.line(px + sx * gap, py, px + sx * (gap + length), py)
        canvas.line(px, py + sy * gap, px, py + sy * (gap + length))


def draw_footer(canvas, edition: str, face: str, page_number: int, page_total: int) -> None:
    canvas.setFillColorRGB(0.0, 0.0, 0.0)
    canvas.setFont("Helvetica-Bold", 7)
    canvas.drawString(12 * MM, 413.3 * MM, f"POEMFIGHT 5.18 - {edition.upper()} - {face.upper()}")
    canvas.setFont("Helvetica", 6.5)
    canvas.drawRightString(285 * MM, 413.3 * MM, f"PAGE {page_number}/{page_total} - DO NOT MIX EDITIONS")
    canvas.drawCentredString(148.5 * MM, 7.0 * MM, "A3 portrait - 71 x 96 mm bleed / 65 x 90 mm trim - duplex: flip on long edge")


def make_pdf(output: Path, images: list[CardImage], edition: str, face: str, mirrored_columns: bool) -> int:
    try:
        from reportlab.lib.utils import ImageReader
        from reportlab.pdfgen import canvas
    except ImportError as error:
        die("缺少 ReportLab。请以已安装 reportlab 的 Python 运行本脚本：" + str(error))
    from reportlab.lib.pagesizes import A3

    if output.exists():
        die(f"为防止覆盖，输出 PDF 必须不存在：{output}")
    output.parent.mkdir(parents=True, exist_ok=True)
    page_total = math.ceil(len(images) / SLOTS_PER_PAGE)
    pdf = canvas.Canvas(str(output), pagesize=A3, pageCompression=1)
    pdf.setTitle(f"Poemfight 5.18 {edition} {face} print sheets")
    pdf.setAuthor("Poemfight print-5.18 pipeline")
    pdf.setSubject("A3 portrait, 3x4, 71x96mm bleed cards")
    pdf.setKeywords(json.dumps({"edition": edition, "face": face, "cards": len(images), "slotsPerPage": SLOTS_PER_PAGE}, separators=(",", ":")))
    for page_index in range(page_total):
        draw_footer(pdf, edition, face, page_index + 1, page_total)
        batch = images[page_index * SLOTS_PER_PAGE : (page_index + 1) * SLOTS_PER_PAGE]
        for slot, card in enumerate(batch):
            row, column = divmod(slot, COLS)
            placement_column = COLS - 1 - column if mirrored_columns else column
            x, y = page_origin(placement_column, row)
            # Input dimensions are asserted before this point.  Equal physical
            # aspect ratio means the exact requested 71 x 96 mm placement cannot
            # stretch, crop, or resample a nonconforming input silently.
            pdf.drawImage(ImageReader(str(card.path)), x, y, width=BLEED_W_MM * MM, height=BLEED_H_MM * MM, mask="auto")
            draw_crop_marks(pdf, x, y)
        pdf.showPage()
    pdf.save()
    return page_total


def relative_paths(root: Path, items: Iterable[CardImage]) -> list[dict[str, str]]:
    paths = []
    for item in items:
        try:
            filename = item.path.relative_to(root).as_posix()
        except ValueError:
            # Reference cards may intentionally live outside the card root.
            # An absolute Path remains readable by the checker (root / absolute
            # resolves to the absolute value) without inventing a fragile relpath.
            filename = str(item.path)
        paths.append({"path": filename, "role": item.role})
    return paths


def parse_args(argv: list[str]) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Create paired A3 portrait print PDFs from final 5.18 bleed PNGs.")
    parser.add_argument("--edition", required=True, choices=("original", "balanced"))
    parser.add_argument("--input-root", type=Path, help="Default: <project>/cards-5.18-<edition>")
    parser.add_argument("--manifest", type=Path, help="Default: <input-root>/manifest.json")
    parser.add_argument("--front-dir", type=Path, help="Default: <input-root>/card-fronts/bleed-3mm")
    parser.add_argument("--reference-dir", type=Path, action="append", default=[], help="Optional reference-card PNG directory (repeatable).")
    parser.add_argument("--card-back", type=Path, help="Default: uniquely discover a PNG whose name contains 'back'.")
    parser.add_argument("--output-dir", type=Path, required=True)
    return parser.parse_args(argv)


def main(argv: list[str]) -> int:
    args = parse_args(argv)
    root = (args.input_root or PROJECT_ROOT / f"cards-5.18-{args.edition}").resolve()
    manifest_path = (args.manifest or root / "manifest.json").resolve()
    front_dir = (args.front_dir or root / "card-fronts" / "bleed-3mm").resolve()
    manifest = load_manifest(manifest_path)
    validate_manifest_edition(manifest, args.edition, manifest_path)
    front_paths = pngs_in(front_dir, "正面出血图")
    if len(front_paths) != 288:
        die(f"正面出血图必须恰好为 288 张，实际为 {len(front_paths)}：{front_dir}")
    declared_count = manifest_card_count(manifest)
    if declared_count is not None and declared_count != 288:
        die(f"manifest 的卡牌数量必须为 288，实际为 {declared_count}：{manifest_path}")
    elif declared_count is None:
        print("WARN: manifest 未声明 cards/cardCount/counts.cards；已按实际 PNG 数量校验。", file=sys.stderr)
    front_cards = [CardImage(path=path, role="card") for path in front_paths]
    reference_cards: list[CardImage] = []
    for directory in args.reference_dir:
        reference_cards.extend(CardImage(path=path, role="reference") for path in pngs_in(directory.resolve(), "参考卡"))
    if len(reference_cards) != 10:
        die(f"5.18 每版印刷件必须恰好包含 10 张参考卡，实际为 {len(reference_cards)}；请用 --reference-dir 指向最终参考卡目录")
    all_fronts = front_cards + reference_cards
    for item in all_fronts:
        validate_image(item.path, EXPECTED_BLEED_SIZE, "正面/参考卡 PNG")
    card_back = (args.card_back.resolve() if args.card_back else discover_card_back(root))
    validate_image(card_back, EXPECTED_BLEED_SIZE, "卡背 PNG")

    output_dir = args.output_dir.resolve()
    front_pdf = output_dir / f"poemfight-5.18-{args.edition}-fronts-a3.pdf"
    back_pdf = output_dir / f"poemfight-5.18-{args.edition}-backs-a3.pdf"
    layout_json = output_dir / f"poemfight-5.18-{args.edition}-print-layout.json"
    existing_outputs = [str(item) for item in (front_pdf, back_pdf, layout_json) if item.exists()]
    if existing_outputs:
        die("为防止半套覆盖，以下印刷输出必须全部不存在：\n" + "\n".join(existing_outputs))
    pages_front = make_pdf(front_pdf, all_fronts, args.edition, "fronts", mirrored_columns=False)
    # A portrait sheet flipped on its long edge swaps its physical left/right
    # columns. Mirror the back imposition once here; do not ask the driver for
    # any extra artwork mirroring.
    pages_back = make_pdf(back_pdf, [CardImage(card_back, item.role) for item in all_fronts], args.edition, "backs", mirrored_columns=True)
    layout = {
        "schema": "poemfight-print-5.18-layout/v1",
        "edition": args.edition,
        "paper": {"name": "A3 portrait", "widthMm": A3_W_MM, "heightMm": A3_H_MM},
        "grid": {"columns": COLS, "rows": ROWS, "slotsPerPage": SLOTS_PER_PAGE, "bleedMm": [BLEED_W_MM, BLEED_H_MM], "trimMm": [TRIM_W_MM, TRIM_H_MM], "bleedPerEdgeMm": TRIM_INSET_MM},
        "duplex": {"flip": "long-edge", "backColumnOrder": [2, 1, 0], "backRowOrder": [0, 1, 2, 3], "note": "Do not mix original and balanced sheets; do not mirror again in the driver."},
        "source": {"root": str(root), "manifest": str(manifest_path), "cardBack": str(card_back), "fronts": relative_paths(root, all_fronts)},
        "outputs": {"frontPdf": str(front_pdf), "backPdf": str(back_pdf), "frontPages": pages_front, "backPages": pages_back, "placedImagesPerFace": len(all_fronts)},
    }
    layout_json.write_text(json.dumps(layout, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"frontPdf": str(front_pdf), "backPdf": str(back_pdf), "layout": str(layout_json), "cards": len(front_cards), "references": len(reference_cards), "pages": pages_front}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main(sys.argv[1:]))
    except (ValueError, OSError) as error:
        print(f"[print-5.18] ERROR: {error}", file=sys.stderr)
        raise SystemExit(2)
