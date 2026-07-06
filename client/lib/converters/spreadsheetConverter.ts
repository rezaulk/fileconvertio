/**
 * Spreadsheet conversion - runs entirely in the browser via SheetJS (xlsx).
 * Supports CSV, TSV, XLSX, JSON.
 */

import * as XLSX from "xlsx";

const MIME: Record<string, string> = {
  CSV: "text/csv",
  TSV: "text/tab-separated-values",
  XLSX: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  JSON: "application/json",
};

async function readWorkbook(file: File): Promise<XLSX.WorkBook> {
  const ext = file.name.split(".").pop()?.toUpperCase() || "";

  if (ext === "JSON") {
    const text = await file.text();
    const data = JSON.parse(text);
    const rows = Array.isArray(data) ? data : [data];
    const sheet = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, sheet, "Sheet1");
    return wb;
  }

  const buffer = await file.arrayBuffer();
  return XLSX.read(buffer, { type: "array" });
}

export async function convertSpreadsheet(
  file: File,
  targetFormat: string,
  onProgress?: (percent: number) => void,
): Promise<Blob> {
  onProgress?.(10);
  const workbook = await readWorkbook(file);
  const sheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  onProgress?.(50);

  const format = targetFormat.toUpperCase();
  let blob: Blob;

  switch (format) {
    case "CSV": {
      const csv = XLSX.utils.sheet_to_csv(sheet);
      blob = new Blob([csv], { type: MIME.CSV });
      break;
    }
    case "TSV": {
      const tsv = XLSX.utils.sheet_to_csv(sheet, { FS: "\t" });
      blob = new Blob([tsv], { type: MIME.TSV });
      break;
    }
    case "JSON": {
      const rows = XLSX.utils.sheet_to_json(sheet);
      blob = new Blob([JSON.stringify(rows, null, 2)], { type: MIME.JSON });
      break;
    }
    case "XLSX": {
      const out = XLSX.write(workbook, { type: "array", bookType: "xlsx" });
      blob = new Blob([out], { type: MIME.XLSX });
      break;
    }
    default:
      throw new Error(`Unsupported spreadsheet target format: ${targetFormat}`);
  }

  onProgress?.(100);
  return blob;
}
