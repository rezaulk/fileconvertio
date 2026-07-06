import { describe, it, expect } from "vitest";
import { convertSpreadsheet } from "./spreadsheetConverter";

async function blobText(blob: Blob): Promise<string> {
  return await blob.text();
}

describe("convertSpreadsheet", () => {
  it("converts CSV to JSON", async () => {
    const file = new File(["name,age\nAlice,30\nBob,25"], "people.csv", { type: "text/csv" });
    const blob = await convertSpreadsheet(file, "json");
    const rows = JSON.parse(await blobText(blob));
    expect(rows).toEqual([
      { name: "Alice", age: 30 },
      { name: "Bob", age: 25 },
    ]);
  });

  it("converts CSV to TSV", async () => {
    const file = new File(["a,b\n1,2"], "data.csv", { type: "text/csv" });
    const blob = await convertSpreadsheet(file, "tsv");
    expect(await blobText(blob)).toBe("a\tb\n1\t2");
  });

  it("converts JSON to CSV", async () => {
    const file = new File([JSON.stringify([{ x: 1, y: 2 }])], "data.json", {
      type: "application/json",
    });
    const blob = await convertSpreadsheet(file, "csv");
    expect((await blobText(blob)).trim()).toBe("x,y\n1,2");
  });

  it("converts CSV to XLSX and back to CSV losslessly", async () => {
    const csvFile = new File(["a,b\n1,2\n3,4"], "data.csv", { type: "text/csv" });
    const xlsxBlob = await convertSpreadsheet(csvFile, "xlsx");
    const xlsxBuffer = await xlsxBlob.arrayBuffer();
    const xlsxFile = new File([xlsxBuffer], "data.xlsx", {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });

    const csvBlob = await convertSpreadsheet(xlsxFile, "csv");
    expect((await blobText(csvBlob)).trim()).toBe("a,b\n1,2\n3,4");
  });

  it("wraps a single JSON object as a one-row sheet", async () => {
    const file = new File([JSON.stringify({ x: 1 })], "data.json", { type: "application/json" });
    const blob = await convertSpreadsheet(file, "csv");
    expect((await blobText(blob)).trim()).toBe("x\n1");
  });

  it("throws for an unsupported target format", async () => {
    const file = new File(["a,b\n1,2"], "data.csv", { type: "text/csv" });
    await expect(convertSpreadsheet(file, "pdf")).rejects.toThrow(/Unsupported spreadsheet target format/);
  });

  it("reports progress", async () => {
    const progress: number[] = [];
    const file = new File(["a,b\n1,2"], "data.csv", { type: "text/csv" });
    await convertSpreadsheet(file, "csv", (p) => progress.push(p));
    expect(progress).toEqual([10, 50, 100]);
  });
});
