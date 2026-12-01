import fs from "node:fs/promises";
import path from "node:path";
import { FileBlob, SpreadsheetFile } from "@oai/artifact-tool";

const root = path.resolve(import.meta.dirname, "..");
const inputPath = path.join(root, "贾岛诗集.xlsx");
const input = await FileBlob.load(inputPath);
const workbook = await SpreadsheetFile.importXlsx(input);

function repairUtf8Mojibake(text) {
  return String(text)
    .split("\n")
    .map((line) => Buffer.from(line, "latin1").toString("utf8"))
    .join("\n");
}

const summary = await workbook.inspect({
  kind: "workbook,sheet,table",
  maxChars: 20000,
  tableMaxRows: 100,
  tableMaxCols: 30,
  tableMaxCellChars: 500,
});

const sheetList = await workbook.inspect({
  kind: "sheet",
  include: "id,name",
  maxChars: 5000,
});

const outputDir = path.join(root, "analysis");
await fs.mkdir(outputDir, { recursive: true });
const fixedSummary = repairUtf8Mojibake(summary.ndjson);
const fixedSheets = repairUtf8Mojibake(sheetList.ndjson);
await fs.writeFile(path.join(outputDir, "workbook_summary.ndjson"), fixedSummary, "utf8");
await fs.writeFile(path.join(outputDir, "workbook_sheets.ndjson"), fixedSheets, "utf8");
console.log(fixedSummary);
