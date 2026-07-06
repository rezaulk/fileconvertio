/**
 * Shared file-category detection and conversion dispatch, used by every
 * converter UI (home page, /converter/:id page) so behavior stays consistent.
 */

import {
  convertImage,
  convertDocument,
  convertSpreadsheet,
  convertAudioVideo,
  convertArchiveFormat,
} from "./index";

export type FileCategory =
  | "image"
  | "audio"
  | "video"
  | "document"
  | "spreadsheet"
  | "archive"
  | "unknown";

export function detectFileCategory(type: string, filename: string): FileCategory {
  if (type.startsWith("image/")) return "image";
  if (type.startsWith("audio/")) return "audio";
  if (type.startsWith("video/")) return "video";
  if (type.includes("word") || type.includes("document") || type.includes("rtf") || type === "text/rtf") return "document";
  if (type.includes("sheet") || type.includes("csv")) return "spreadsheet";
  if (type.includes("zip") || type.includes("x-rar") || type.includes("x-7z")) return "archive";

  const ext = filename.split(".").pop()?.toLowerCase() || "";
  const imageExts = ["jpg", "jpeg", "png", "gif", "webp", "bmp", "ico", "psd", "tiff", "tif"];
  const audioExts = ["mp3", "wav", "aac", "ogg", "flac", "opus", "m4a", "wma"];
  const videoExts = ["mp4", "mov", "avi", "mkv", "webm", "flv"];
  const docExts = ["pdf", "docx", "doc", "odt", "rtf", "html", "txt", "md"];
  const spreadExts = ["csv", "xlsx", "xls", "tsv", "json"];
  const archiveExts = ["zip", "rar", "7z", "tar", "gz"];

  if (imageExts.includes(ext)) return "image";
  if (audioExts.includes(ext)) return "audio";
  if (videoExts.includes(ext)) return "video";
  if (docExts.includes(ext)) return "document";
  if (spreadExts.includes(ext)) return "spreadsheet";
  if (archiveExts.includes(ext)) return "archive";

  return "unknown";
}

export async function performConversion(
  file: File,
  targetFormat: string,
  onProgress?: (percent: number) => void,
): Promise<Blob> {
  const category = detectFileCategory(file.type, file.name);
  const format = targetFormat.toUpperCase();

  try {
    switch (category) {
      case "image":
        return await convertImage(file, format, 0.85, onProgress);
      case "document":
        return await convertDocument(file, format, onProgress);
      case "spreadsheet":
        return await convertSpreadsheet(file, format, onProgress);
      case "audio":
      case "video":
        return await convertAudioVideo(file, format, {}, onProgress);
      case "archive":
        return await convertArchiveFormat(file, format as any, onProgress);
      default:
        throw new Error(`Unsupported file category: ${category}`);
    }
  } catch (error) {
    throw new Error(
      `Conversion from ${category} to ${format} failed: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}
