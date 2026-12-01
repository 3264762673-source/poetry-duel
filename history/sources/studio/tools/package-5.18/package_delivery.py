#!/usr/bin/env python3
"""Create the three cross-edition ZIP64 delivery packages for Poemfight 5.18.

The script only reads final inputs. It never generates cards or web files, and
it preserves every packaged source's project-relative path in the archive.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import shutil
import sys
import tempfile
import zipfile
from datetime import datetime, timezone
from pathlib import Path
from typing import Callable, Iterable
from urllib.parse import unquote


PROJECT_ROOT = Path(__file__).resolve().parents[2]
CARD_EDITIONS = ("original", "balanced")
WEB_ROOTS = ("web-5.18-portal", "web-5.18-original", "web-5.18-balanced", "web-5.18-shared")
RUNTIME_FILE = Path("web-5.17-shared/inkscroll-runtime-5.17.js")
ART_ROOT = Path("assets/art_v4")
DESIGN_ROOT = Path("docs/design-5.18")
EXCLUDED_SEGMENTS = frozenset({
    ".git", ".godot", ".cache", "cache", "__pycache__", "node_modules", "tmp", "temp",
    "samples", "sample", "preview", "previews", "stitch-previews", "render", "renders", "rendered", "failed", "failure", "failures",
    "tests", "test", "fixtures",
})
EXCLUDED_SUFFIXES = (".tmp", ".part", ".bak", ".pyc", ".log")
ALREADY_COMPRESSED_SUFFIXES = frozenset({".png", ".webp", ".jpg", ".jpeg", ".pdf", ".zip", ".woff", ".woff2"})
METADATA_FILES = {"SHA256SUMS", "DELIVERY_MANIFEST.json"}
LOCAL_REFERENCE_RE = re.compile(r"(?P<quote>['\"])(?P<url>\.\.?/[^'\"<>\\\s?#]+)")
CARD_FORMATS = {
    "trim": (Path("card-fronts/print-32px-mm"), ".png", (2080, 2880)),
    "bleed": (Path("card-fronts/bleed-3mm"), ".png", (2272, 3072)),
    "web": (Path("card-fronts/web"), ".webp", (650, 900)),
}


def die(message: str) -> None:
    raise ValueError(message)


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def excluded(relative: Path) -> bool:
    parts = [part.casefold() for part in relative.parts]
    noisy = lambda part: any(token in part for token in ("sample", "preview", "failed", "failure"))
    return any(part in EXCLUDED_SEGMENTS or noisy(part) for part in parts) or relative.name.casefold().endswith(EXCLUDED_SUFFIXES)


def project_arcname(project: Path, source: Path) -> str:
    try:
        return source.relative_to(project).as_posix()
    except ValueError:
        die(f"输入必须位于项目根目录中，以保持相对路径：{source}")


def collect_tree(project: Path, relative_root: Path, predicate: Callable[[Path], bool] | None = None) -> list[tuple[Path, str]]:
    root = project / relative_root
    if not root.is_dir():
        die(f"必需输入目录不存在：{root}")
    result: list[tuple[Path, str]] = []
    for source in sorted((item for item in root.rglob("*") if item.is_file()), key=lambda item: item.as_posix().casefold()):
        relative = source.relative_to(root)
        if excluded(relative) or (predicate is not None and not predicate(relative)):
            continue
        result.append((source, project_arcname(project, source)))
    if not result:
        die(f"输入目录在排除缓存、样张、中间/失败稿后为空：{root}")
    return result


def collect_file(project: Path, relative: Path) -> tuple[Path, str]:
    source = project / relative
    if not source.is_file():
        die(f"必需文件不存在：{source}")
    return source, project_arcname(project, source)


def image_size(path: Path) -> tuple[int, int]:
    """Read PNG/WebP dimensions from the file header without Pillow."""
    data = path.read_bytes()[:32]
    if path.suffix.casefold() == ".png":
        if len(data) < 24 or data[:8] != b"\x89PNG\r\n\x1a\n" or data[12:16] != b"IHDR":
            die(f"不是可用的 PNG：{path}")
        return int.from_bytes(data[16:20], "big"), int.from_bytes(data[20:24], "big")
    if path.suffix.casefold() == ".webp":
        if len(data) < 30 or data[:4] != b"RIFF" or data[8:12] != b"WEBP":
            die(f"不是可用的 WebP：{path}")
        tag = data[12:16]
        if tag == b"VP8X":
            return 1 + int.from_bytes(data[24:27], "little"), 1 + int.from_bytes(data[27:30], "little")
        if tag == b"VP8L":
            value = int.from_bytes(data[21:25], "little")
            return (value & 0x3FFF) + 1, ((value >> 14) & 0x3FFF) + 1
        if tag == b"VP8 " and data[23:26] == b"\x9d\x01\x2a":
            return int.from_bytes(data[26:28], "little") & 0x3FFF, int.from_bytes(data[28:30], "little") & 0x3FFF
        die(f"不支持的 WebP 头：{path}")
    die(f"不支持的图片格式：{path}")


def validate_card_root(project: Path, edition: str) -> list[tuple[Path, str]]:
    root = project / f"cards-5.18-{edition}"
    manifest = root / "manifest.json"
    if not manifest.is_file():
        die(f"{edition} 卡图根缺少 manifest.json：{root}")
    data = json.loads(manifest.read_text(encoding="utf-8"))
    cards = data.get("cards")
    if not isinstance(cards, list) or len(cards) != 288:
        die(f"{edition} manifest.cards 必须恰好为 288，实际 {len(cards) if isinstance(cards, list) else '非数组'}")
    ids = [card.get("cardId") if isinstance(card, dict) else None for card in cards]
    prefix = "P518O-" if edition == "original" else "P518B-"
    if any(not isinstance(card_id, str) or not card_id.startswith(prefix) for card_id in ids) or len(set(ids)) != 288:
        die(f"{edition} manifest cardId 非唯一或前缀不是 {prefix}")
    for label, (relative, suffix, expected_size) in CARD_FORMATS.items():
        directory = root / relative
        if not directory.is_dir():
            die(f"{edition} 卡图包缺少 {label} 目录：{directory}")
        files = sorted((item for item in directory.rglob(f"*{suffix}") if item.is_file()), key=lambda item: item.as_posix().casefold())
        if len(files) != 288:
            die(f"{edition} {label} 必须恰好为 288 张，实际 {len(files)}：{directory}")
        names = [item.stem for item in files]
        if len(set(names)) != 288 or set(names) != set(ids):
            die(f"{edition} {label} 文件名与 manifest cardId 不一致")
        for item in files:
            if image_size(item) != expected_size:
                die(f"{edition} {label} 尺寸错误（应为 {expected_size[0]}x{expected_size[1]}）：{item}")
    reference_dir = root / "reference-cards"
    references = sorted((item for item in reference_dir.rglob("*.png") if item.is_file()), key=lambda item: item.as_posix().casefold()) if reference_dir.is_dir() else []
    if len(references) != 10 or any(image_size(item) != (2272, 3072) for item in references):
        die(f"{edition} reference-cards 必须恰好含 10 张 2272x3072 PNG，实际 {len(references)}")
    backs = sorted(
        (item for item in root.rglob("*.png") if item.is_file() and "back" in item.stem.casefold() and reference_dir not in item.parents),
        key=lambda item: item.as_posix().casefold(),
    )
    if len(backs) != 1 or image_size(backs[0]) != (2272, 3072):
        die(f"{edition} 根下必须恰好含 1 张 2272x3072、文件名含 back 的卡背 PNG，实际 {len(backs)}")
    clean_root = root / "clean-art"
    clean_files = sorted((item for item in clean_root.rglob("*.webp") if item.is_file()), key=lambda item: item.as_posix().casefold()) if clean_root.is_dir() else []
    masters = [item for item in clean_files if item.name.casefold() == "master.webp"]
    slices = [item for item in clean_files if re.fullmatch(r"0[1-4]\.webp", item.name.casefold())]
    if len(clean_files) != 360 or len(masters) != 72 or len(slices) != 288:
        die(f"{edition} clean-art 必须为 72 个 master + 288 个四切片，实际 {len(masters)} + {len(slices)}（总 {len(clean_files)}）")
    for item in masters:
        if image_size(item) != (8320, 2880):
            die(f"{edition} clean-art 母卷尺寸错误：{item}")
    for item in slices:
        if image_size(item) != (2080, 2880):
            die(f"{edition} clean-art 四切片尺寸错误：{item}")
    return collect_tree(project, root.relative_to(project))


def validate_web_entrypoints(project: Path) -> None:
    required = {
        "web-5.18-portal": ("index.html", "portal-data.js", "portal.js", "portal.css"),
        "web-5.18-original": ("index.html", "app.js", "engine.js", "game-data.js", "build-info.js"),
        "web-5.18-balanced": ("index.html", "app.js", "engine.js", "game-data.js", "build-info.js"),
        "web-5.18-shared": ("edition-5.18.css", "inkscroll-512-verse-adapter.js"),
    }
    for directory, filenames in required.items():
        for filename in filenames:
            path = project / directory / filename
            if not path.is_file():
                die(f"网站关键入口不存在：{path}")
    collect_file(project, RUNTIME_FILE)
    collect_file(project, ART_ROOT / "manifest.js")
    collect_file(project, ART_ROOT / "manifest.json")
    if not (project / DESIGN_ROOT).is_dir():
        die(f"门户引用的设计文档目录不存在：{project / DESIGN_ROOT}")


def collect_web_art(project: Path) -> list[tuple[Path, str]]:
    manifests = [collect_file(project, ART_ROOT / "manifest.js"), collect_file(project, ART_ROOT / "manifest.json")]
    poems_root = project / ART_ROOT / "poems"
    web_images = sorted(
        (item for item in poems_root.rglob("*.webp") if item.is_file() and item.parent.name.casefold() == "web"),
        key=lambda item: item.as_posix().casefold(),
    )
    if len(web_images) != 72 * 4:
        die(f"网页美术必须恰好为 72 x 4 = 288 张 web WebP，实际 {len(web_images)}：{poems_root}")
    # The playable 5.18 adapter resolves the whole-poem scroll first and uses
    # the four web slices for individual cards. Keep both runtime layers in the
    # portable website package; masters and print derivatives stay out.
    runtime_images = sorted(
        (item for item in poems_root.rglob("runtime.webp") if item.is_file()),
        key=lambda item: item.as_posix().casefold(),
    )
    if len(runtime_images) != 72:
        die(f"网页连续长卷必须恰好为 72 张 runtime.webp，实际 {len(runtime_images)}：{poems_root}")
    images = web_images + runtime_images
    return manifests + [(item, project_arcname(project, item)) for item in images]


def local_references(project: Path, source: Path) -> set[Path]:
    """Return static quoted project-relative URLs from HTML/CSS/JS/JSON files."""
    try:
        text = source.read_text(encoding="utf-8")
    except UnicodeDecodeError:
        return set()
    found: set[Path] = set()
    for match in LOCAL_REFERENCE_RE.finditer(text):
        candidate = (source.parent / unquote(match.group("url"))).resolve()
        try:
            candidate.relative_to(project)
        except ValueError:
            continue
        if candidate.is_dir():
            candidate = candidate / "index.html"
        found.add(candidate)
    return found


def validate_reference_closure(project: Path, website_inputs: Iterable[tuple[Path, str]]) -> None:
    members = {arcname for _, arcname in website_inputs}
    missing: list[str] = []
    external_download_roots = (
        (project / "deliverables" / "5.18").resolve(),
        (project / "outputs" / "print-5.18").resolve(),
    )
    for source, _ in website_inputs:
        if source.suffix.casefold() not in {".html", ".js", ".css", ".json"}:
            continue
        # art_v4 manifests are typed data inventories. Their quoted paths also
        # enumerate print/master derivatives that a website neither loads nor
        # should silently balloon to include. Runtime code is still checked.
        if (
            source.parent == (project / ART_ROOT) and source.name in {"manifest.js", "manifest.json"}
        ) or source == (project / RUNTIME_FILE):
            continue
        for target in local_references(project, source):
            if any(target == root or root in target.parents for root in external_download_roots):
                # The portal deliberately exposes sibling deliverables/PDFs
                # when opened from the project. Those downloads are separate
                # artifacts, not hidden dependencies of the website ZIP.
                continue
            source_name = project_arcname(project, source)
            target_name = project_arcname(project, target)
            if not target.is_file():
                missing.append(f"{source_name} -> missing {target_name}")
            elif target_name not in members:
                missing.append(f"{source_name} -> not packaged {target_name}")
    if missing:
        unique = sorted(set(missing))
        die("网站本地依赖引用闭包不完整：\n" + "\n".join(unique[:24]) + ("\n（仅显示前 24 条）" if len(unique) > 24 else ""))


def collect_website_inputs(project: Path) -> list[tuple[Path, str]]:
    validate_web_entrypoints(project)
    result: list[tuple[Path, str]] = []
    for root in WEB_ROOTS:
        result.extend(collect_tree(project, Path(root)))
    result.append(collect_file(project, RUNTIME_FILE))
    result.extend(collect_web_art(project))
    # Portal docs use project-relative links, so retain the full referenced tree.
    result.extend(collect_tree(project, DESIGN_ROOT))
    validate_reference_closure(project, result)
    return result


def archive_records(inputs: Iterable[tuple[Path, str]]) -> list[dict[str, object]]:
    records: list[dict[str, object]] = []
    seen: set[str] = set()
    for source, arcname in inputs:
        if arcname in seen:
            die(f"归档路径冲突：{arcname}")
        if Path(arcname).name in METADATA_FILES:
            die(f"输入文件与交付元数据重名：{source}")
        seen.add(arcname)
        records.append({"path": arcname, "bytes": source.stat().st_size, "sha256": sha256_file(source)})
    if not records:
        die("待打包文件为空")
    return records


def write_force_zip64(archive: zipfile.ZipFile, source: Path, arcname: str) -> None:
    """Force ZIP64-compatible file headers even before data crosses 4 GiB."""
    info = zipfile.ZipInfo(arcname)
    # PNG/WebP/PDF are already compressed. Deflating several gigabytes of them
    # again costs a great deal of time and almost never reduces delivery size.
    info.compress_type = zipfile.ZIP_STORED if source.suffix.casefold() in ALREADY_COMPRESSED_SUFFIXES else zipfile.ZIP_DEFLATED
    with source.open("rb") as input_stream, archive.open(info, "w", force_zip64=True) as output_stream:
        shutil.copyfileobj(input_stream, output_stream, length=1024 * 1024)


def write_archive(output: Path, kind: str, inputs: list[tuple[Path, str]]) -> None:
    if output.exists():
        die(f"为防止覆盖，ZIP 必须不存在：{output}")
    output.parent.mkdir(parents=True, exist_ok=True)
    records = archive_records(inputs)
    manifest = {
        "schema": "poemfight-delivery-5.18/v2",
        "kind": kind,
        "editions": list(CARD_EDITIONS),
        "createdAtUtc": datetime.now(timezone.utc).replace(microsecond=0).isoformat(),
        "zip64": True,
        "pathPolicy": "all source files retain paths relative to the project root",
        "excluded": {"directorySegments": sorted(EXCLUDED_SEGMENTS), "suffixes": list(EXCLUDED_SUFFIXES)},
        "fileCount": len(records),
        "totalBytes": sum(int(record["bytes"]) for record in records),
        "files": records,
    }
    sums = "".join(f"{record['sha256']}  {record['path']}\n" for record in records)
    with zipfile.ZipFile(output, "x", compression=zipfile.ZIP_DEFLATED, compresslevel=9, allowZip64=True) as archive:
        for source, arcname in inputs:
            write_force_zip64(archive, source, arcname)
        archive.writestr("DELIVERY_MANIFEST.json", json.dumps(manifest, ensure_ascii=False, indent=2) + "\n")
        archive.writestr("SHA256SUMS", sums)
    print(f"BUILT {kind}: {output} ({len(records)} source files)")


def is_safe_member(name: str) -> bool:
    candidate = Path(name)
    return not candidate.is_absolute() and ".." not in candidate.parts and not name.startswith(("/", "\\"))


def smoke_archive(path: Path) -> None:
    with tempfile.TemporaryDirectory(prefix="poemfight-5.18-smoke-") as temp_name:
        destination = Path(temp_name)
        with zipfile.ZipFile(path) as archive:
            for info in archive.infolist():
                if not is_safe_member(info.filename):
                    die(f"ZIP 含不安全路径：{path} -> {info.filename}")
            archive.extractall(destination)
        manifest_path, sums_path = destination / "DELIVERY_MANIFEST.json", destination / "SHA256SUMS"
        if not manifest_path.is_file() or not sums_path.is_file():
            die(f"ZIP 解压后缺少清单：{path}")
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        if manifest.get("schema") != "poemfight-delivery-5.18/v2" or manifest.get("zip64") is not True:
            die(f"ZIP 清单 schema/ZIP64 标记错误：{path}")
        records = manifest.get("files")
        if not isinstance(records, list) or not records:
            die(f"ZIP 清单文件列表为空：{path}")
        actual_sums: list[str] = []
        for record in records:
            member = destination / record["path"]
            if not member.is_file() or member.stat().st_size != record["bytes"]:
                die(f"ZIP 解压文件缺失或大小错误：{path} -> {record['path']}")
            actual = sha256_file(member)
            if actual != record["sha256"]:
                die(f"ZIP 解压哈希错误：{path} -> {record['path']}")
            actual_sums.append(f"{actual}  {record['path']}\n")
        if sums_path.read_text(encoding="utf-8") != "".join(actual_sums):
            die(f"ZIP SHA256SUMS 与清单不一致：{path}")
    print(f"SMOKE PASS: {path}")


def parse_args(argv: list[str]) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Create cross-edition 5.18 website/card-art/optional-complete ZIP64 packages.")
    parser.add_argument("--project-root", type=Path, default=PROJECT_ROOT)
    parser.add_argument("--print-root", type=Path, help="Optional final-PDF root. When present, creates the complete-delivery ZIP.")
    parser.add_argument("--output-dir", type=Path, required=True)
    parser.add_argument("--skip-smoke", action="store_true", help="Do not extract and hash-check each newly created archive.")
    return parser.parse_args(argv)


def main(argv: list[str]) -> int:
    args = parse_args(argv)
    project = args.project_root.resolve()
    if not project.is_dir():
        die(f"项目根目录不存在：{project}")
    output_dir = args.output_dir.resolve()
    website_inputs = collect_website_inputs(project)
    card_inputs: list[tuple[Path, str]] = []
    for edition in CARD_EDITIONS:
        card_inputs.extend(validate_card_root(project, edition))
    outputs: list[tuple[Path, str, list[tuple[Path, str]]]] = [
        (output_dir / "poemfight-5.18-website.zip", "website", website_inputs),
        (output_dir / "poemfight-5.18-all-card-images.zip", "all-card-images", card_inputs),
    ]
    if args.print_root:
        print_root = args.print_root.resolve()
        try:
            print_relative = print_root.relative_to(project)
        except ValueError:
            die(f"--print-root 必须位于项目根目录中：{print_root}")
        print_inputs = collect_tree(project, print_relative)
        outputs.append((output_dir / "poemfight-5.18-complete-delivery.zip", "complete-delivery", website_inputs + card_inputs + print_inputs))
    existing = [str(path) for path, _, _ in outputs if path.exists()]
    if existing:
        die("以下输出 ZIP 已存在，拒绝覆盖：\n" + "\n".join(existing))
    for path, kind, inputs in outputs:
        write_archive(path, kind, inputs)
        if not args.skip_smoke:
            smoke_archive(path)
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main(sys.argv[1:]))
    except (ValueError, OSError, zipfile.BadZipFile, json.JSONDecodeError) as error:
        print(f"[package-5.18] ERROR: {error}", file=sys.stderr)
        raise SystemExit(2)
