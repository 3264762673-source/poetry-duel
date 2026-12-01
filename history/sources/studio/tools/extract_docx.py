from __future__ import annotations

import json
from pathlib import Path

from docx import Document


def repair_legacy_text(text: str) -> str:
    if not text:
        return text
    for legacy_codec in ("cp1252", "latin-1"):
        try:
            repaired = text.encode(legacy_codec).decode("gbk")
            if repaired:
                return repaired
        except (UnicodeEncodeError, UnicodeDecodeError):
            pass
    return text


root = Path(__file__).resolve().parent.parent
source = root / "对战规则书.docx"
document = Document(source)

paragraphs = []
for index, paragraph in enumerate(document.paragraphs):
    text = repair_legacy_text(paragraph.text.strip())
    if text:
        paragraphs.append(
            {
                "index": index,
                "style": paragraph.style.name if paragraph.style else "",
                "text": text,
            }
        )

tables = []
for table_index, table in enumerate(document.tables):
    rows = []
    for row in table.rows:
        rows.append([repair_legacy_text(cell.text.strip()) for cell in row.cells])
    tables.append({"index": table_index, "rows": rows})

payload = {
    "source": source.name,
    "paragraph_count": len(paragraphs),
    "table_count": len(tables),
    "paragraphs": paragraphs,
    "tables": tables,
}

analysis_dir = root / "analysis"
analysis_dir.mkdir(exist_ok=True)
(analysis_dir / "rules_docx.json").write_text(
    json.dumps(payload, ensure_ascii=False, indent=2) + "\n",
    encoding="utf-8",
)

for paragraph in paragraphs:
    print(f"[{paragraph['style']}] {paragraph['text']}")
for table in tables:
    print(f"\n[TABLE {table['index']}]")
    for row in table["rows"]:
        print(" | ".join(row))
