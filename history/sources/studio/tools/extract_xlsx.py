from __future__ import annotations

import json
from pathlib import Path

from openpyxl import load_workbook


root = Path(__file__).resolve().parent.parent
source = root / "贾岛诗集.xlsx"
workbook = load_workbook(source, data_only=False, read_only=False)

payload = {"source": source.name, "sheets": []}
for sheet in workbook.worksheets:
    rows = []
    for row in sheet.iter_rows():
        values = [cell.value for cell in row]
        if any(value is not None for value in values):
            rows.append(values)
    payload["sheets"].append(
        {
            "name": sheet.title,
            "max_row": sheet.max_row,
            "max_column": sheet.max_column,
            "rows": rows,
        }
    )

analysis_dir = root / "analysis"
analysis_dir.mkdir(exist_ok=True)
(analysis_dir / "jia_dao_poems.json").write_text(
    json.dumps(payload, ensure_ascii=False, indent=2, default=str) + "\n",
    encoding="utf-8",
)

for sheet in payload["sheets"]:
    print(f"\n[{sheet['name']}]")
    for row in sheet["rows"]:
        print(" | ".join("" if value is None else str(value) for value in row))
