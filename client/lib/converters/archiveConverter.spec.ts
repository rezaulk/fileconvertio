import { describe, it, expect } from "vitest";
import JSZip from "jszip";
import {
  convertToArchive,
  convertArchiveFormat,
  detectArchiveFormat,
  extractArchive,
  extractFileFromArchive,
  extractAllFromArchive,
  getArchiveMetadata,
  getArchiveFormatInfo,
} from "./archiveConverter";

async function makeZipFile(entries: Record<string, string>, name = "test.zip"): Promise<File> {
  const zip = new JSZip();
  for (const [path, content] of Object.entries(entries)) {
    zip.file(path, content);
  }
  const buffer = await zip.generateAsync({ type: "arraybuffer" });
  return new File([buffer], name, { type: "application/zip" });
}

describe("detectArchiveFormat", () => {
  it("detects known extensions", () => {
    expect(detectArchiveFormat("a.zip")).toBe("ZIP");
    expect(detectArchiveFormat("a.rar")).toBe("RAR");
    expect(detectArchiveFormat("a.7z")).toBe("7Z");
    expect(detectArchiveFormat("a.tar")).toBe("TAR");
    expect(detectArchiveFormat("a.gz")).toBe("GZ");
    expect(detectArchiveFormat("a.tgz")).toBe("TAR");
  });

  it("falls back to ZIP for unknown extensions", () => {
    expect(detectArchiveFormat("a.unknown")).toBe("ZIP");
  });
});

describe("getArchiveFormatInfo", () => {
  it("flags ZIP as browser-supported and others as not", () => {
    expect(getArchiveFormatInfo("ZIP").supportedInBrowser).toBe(true);
    expect(getArchiveFormatInfo("RAR").supportedInBrowser).toBe(false);
    expect(getArchiveFormatInfo("7Z").supportedInBrowser).toBe(false);
  });
});

describe("convertToArchive", () => {
  it("bundles multiple files into a ZIP readable by JSZip", async () => {
    const files = [
      new File(["hello"], "a.txt", { type: "text/plain" }),
      new File(["world"], "b.txt", { type: "text/plain" }),
    ];
    const blob = await convertToArchive(files, "ZIP");
    const zip = await JSZip.loadAsync(await blob.arrayBuffer());
    expect(await zip.file("a.txt")!.async("string")).toBe("hello");
    expect(await zip.file("b.txt")!.async("string")).toBe("world");
  });

  it("reports progress while zipping", async () => {
    const progress: number[] = [];
    const files = [new File(["hello"], "a.txt", { type: "text/plain" })];
    await convertToArchive(files, "ZIP", (p) => progress.push(p));
    expect(progress[progress.length - 1]).toBe(100);
  });
});

describe("convertArchiveFormat", () => {
  it("re-zips a ZIP source when target is ZIP", async () => {
    const sourceFile = await makeZipFile({ "file.txt": "content" });
    const blob = await convertArchiveFormat(sourceFile, "ZIP");
    const zip = await JSZip.loadAsync(await blob.arrayBuffer());
    expect(await zip.file("file.txt")!.async("string")).toBe("content");
  });

  it("rejects a non-ZIP source for ZIP target since JSZip cannot parse it", async () => {
    const fakeRar = new File(["not actually a zip"], "data.rar", { type: "application/x-rar" });
    await expect(convertArchiveFormat(fakeRar, "ZIP")).rejects.toThrow(/Archive conversion failed/);
  });
});

describe("extractArchive / extractAllFromArchive", () => {
  it("lists files and directories in a ZIP", async () => {
    const file = await makeZipFile({ "dir/nested.txt": "nested", "top.txt": "top" });
    const entries = await extractArchive(file);
    const names = entries.map((e) => e.path).sort();
    expect(names).toEqual(["dir/", "dir/nested.txt", "top.txt"]);

    const allEntries = await extractAllFromArchive(file);
    expect(allEntries).toEqual(entries);
  });
});

describe("extractFileFromArchive", () => {
  it("extracts the content of a single entry", async () => {
    const file = await makeZipFile({ "only.txt": "only-content" });
    const blob = await extractFileFromArchive(file, "only.txt");
    expect(await blob.text()).toBe("only-content");
  });

  it("throws when the entry does not exist", async () => {
    const file = await makeZipFile({ "only.txt": "only-content" });
    await expect(extractFileFromArchive(file, "missing.txt")).rejects.toThrow(/not found in archive/);
  });
});

describe("getArchiveMetadata", () => {
  it("counts files (not directories) in a ZIP", async () => {
    const file = await makeZipFile({ "dir/nested.txt": "nested", "top.txt": "top" });
    const meta = await getArchiveMetadata(file);
    expect(meta.fileCount).toBe(2);
    expect(meta.format).toBe("ZIP");
    expect(meta.compressedSize).toBe(file.size);
  });

  it("returns an Unknown-format fallback for invalid ZIP bytes", async () => {
    const file = new File(["not a zip"], "broken.zip", { type: "application/zip" });
    const meta = await getArchiveMetadata(file);
    expect(meta.format).toBe("Unknown");
    expect(meta.fileCount).toBe(0);
  });
});
