import { describe, it, expect, vi, beforeEach } from "vitest";
import { detectFileCategory, performConversion } from "./dispatch";

vi.mock("./index", () => ({
  convertImage: vi.fn().mockResolvedValue(new Blob(["image"])),
  convertDocument: vi.fn().mockResolvedValue(new Blob(["document"])),
  convertSpreadsheet: vi.fn().mockResolvedValue(new Blob(["spreadsheet"])),
  convertAudioVideo: vi.fn().mockResolvedValue(new Blob(["av"])),
  convertArchiveFormat: vi.fn().mockResolvedValue(new Blob(["archive"])),
}));

import {
  convertImage,
  convertDocument,
  convertSpreadsheet,
  convertAudioVideo,
  convertArchiveFormat,
} from "./index";

describe("detectFileCategory", () => {
  it("detects image by MIME type", () => {
    expect(detectFileCategory("image/png", "file")).toBe("image");
  });

  it("detects audio by MIME type", () => {
    expect(detectFileCategory("audio/mpeg", "file")).toBe("audio");
  });

  it("detects video by MIME type", () => {
    expect(detectFileCategory("video/mp4", "file")).toBe("video");
  });

  it("detects document by MIME type", () => {
    expect(detectFileCategory("application/vnd.openxmlformats-officedocument.wordprocessingml.document", "file")).toBe("document");
  });

  it("detects spreadsheet by MIME type", () => {
    expect(detectFileCategory("text/csv", "file")).toBe("spreadsheet");
  });

  it("detects archive by MIME type", () => {
    expect(detectFileCategory("application/zip", "file")).toBe("archive");
  });

  it("falls back to file extension when MIME type is empty", () => {
    expect(detectFileCategory("", "photo.jpg")).toBe("image");
    expect(detectFileCategory("", "scan.tiff")).toBe("image");
    expect(detectFileCategory("", "scan.tif")).toBe("image");
    expect(detectFileCategory("", "song.mp3")).toBe("audio");
    expect(detectFileCategory("", "movie.mkv")).toBe("video");
    expect(detectFileCategory("", "report.pdf")).toBe("document");
    expect(detectFileCategory("", "letter.odt")).toBe("document");
    expect(detectFileCategory("", "doc.rtf")).toBe("document");
    expect(detectFileCategory("", "data.xlsx")).toBe("spreadsheet");
    expect(detectFileCategory("", "bundle.7z")).toBe("archive");
  });

  it("detects RTF by MIME type", () => {
    expect(detectFileCategory("application/rtf", "file")).toBe("document");
    expect(detectFileCategory("text/rtf", "file")).toBe("document");
  });

  it("detects ODT by MIME type", () => {
    expect(detectFileCategory("application/vnd.oasis.opendocument.text", "file")).toBe("document");
  });

  it("detects TIFF by MIME type", () => {
    expect(detectFileCategory("image/tiff", "file")).toBe("image");
  });

  it("returns unknown for unrecognized type and extension", () => {
    expect(detectFileCategory("application/octet-stream", "file.xyz")).toBe("unknown");
  });

  it("prefers MIME type over extension when both are present", () => {
    expect(detectFileCategory("image/png", "file.mp3")).toBe("image");
  });
});

describe("performConversion", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("routes image files to convertImage", async () => {
    const file = new File(["x"], "a.png", { type: "image/png" });
    await performConversion(file, "webp");
    expect(convertImage).toHaveBeenCalledWith(file, "WEBP", 0.85, undefined);
  });

  it("routes document files to convertDocument", async () => {
    const file = new File(["x"], "a.pdf", { type: "application/pdf" });
    await performConversion(file, "docx");
    expect(convertDocument).toHaveBeenCalledWith(file, "DOCX", undefined);
  });

  it("routes spreadsheet files to convertSpreadsheet", async () => {
    const file = new File(["x"], "a.csv", { type: "text/csv" });
    await performConversion(file, "xlsx");
    expect(convertSpreadsheet).toHaveBeenCalledWith(file, "XLSX", undefined);
  });

  it("routes audio files to convertAudioVideo", async () => {
    const file = new File(["x"], "a.mp3", { type: "audio/mpeg" });
    await performConversion(file, "wav");
    expect(convertAudioVideo).toHaveBeenCalledWith(file, "WAV", {}, undefined);
  });

  it("routes video files to convertAudioVideo", async () => {
    const file = new File(["x"], "a.mp4", { type: "video/mp4" });
    await performConversion(file, "mkv");
    expect(convertAudioVideo).toHaveBeenCalledWith(file, "MKV", {}, undefined);
  });

  it("routes archive files to convertArchiveFormat", async () => {
    const file = new File(["x"], "a.zip", { type: "application/zip" });
    await performConversion(file, "zip");
    expect(convertArchiveFormat).toHaveBeenCalledWith(file, "ZIP", undefined);
  });

  it("throws a descriptive error for unknown categories", async () => {
    const file = new File(["x"], "a.xyz", { type: "application/octet-stream" });
    await expect(performConversion(file, "abc")).rejects.toThrow(
      /Unsupported file category: unknown/,
    );
  });

  it("wraps converter errors with category/format context", async () => {
    vi.mocked(convertImage).mockRejectedValueOnce(new Error("boom"));
    const file = new File(["x"], "a.png", { type: "image/png" });
    await expect(performConversion(file, "gif")).rejects.toThrow(
      /Conversion from image to GIF failed: boom/,
    );
  });

  it("forwards progress callback", async () => {
    const onProgress = vi.fn();
    const file = new File(["x"], "a.csv", { type: "text/csv" });
    await performConversion(file, "json", onProgress);
    expect(convertSpreadsheet).toHaveBeenCalledWith(file, "JSON", onProgress);
  });
});
