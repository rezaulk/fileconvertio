// File: client/components/FileConverter.tsx
import { useState, useCallback, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { FileUpload } from "@/components/FileUpload";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import JSZip from "jszip";
import { toast } from "sonner";
import { detectFileCategory, performConversion } from "@/lib/converters/dispatch";
import { UnsupportedConversionError, extractArchive, extractFileFromArchive, type ArchiveEntry } from "@/lib/converters";

type Status = "uploading" | "processing" | "completed" | "queued" | "error";

interface FileItem {
  id: string;
  name: string;
  size: string;
  type: string;
  status: Status;
  progress: number;
  outputFormat?: string;
  thumbnail?: string;
  originalFile?: File;
  convertedBlob?: Blob;
  errorMessage?: string;
  archiveEntries?: ArchiveEntry[];
  extracting?: boolean;
}

// Matches the server's MultipartBodyLengthLimit (server/DocConverterApi/Program.cs)
// - rejecting oversized files client-side avoids a full upload attempt that
// only fails once it reaches the server.
const MAX_FILE_SIZE_BYTES = 100 * 1024 * 1024;

// The image/document conversion server is unreachable - distinct from a
// conversion that ran and failed, since the fix here is "start the backend",
// not "try a different file".
function isServerUnreachableError(err: unknown): boolean {
  return err instanceof Error && err.message.startsWith("Could not reach");
}

function describeConversionError(err: unknown): string {
  if (err instanceof UnsupportedConversionError) return err.message;
  if (isServerUnreachableError(err)) {
    return "Conversion service is offline. Start the backend (server/DocConverterApi) and try again.";
  }
  return err instanceof Error ? err.message : "Conversion failed";
}

const fileTypeMap: Record<string, string> = {
  "application/pdf": "📄",
  "application/msword": "📝",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "📝",
  "image/jpeg": "🖼️",
  "image/jpg": "🖼️",
  "image/png": "🖼️",
  "image/gif": "🎞️",
  "image/webp": "🖼️",
  "image/tiff": "🖼️",
  "image/svg+xml": "🎨",
  "audio/mpeg": "🎵",
  "audio/wav": "🎵",
  "video/mp4": "🎬",
  "application/zip": "📦",
  "text/plain": "📄",
};

// List of conversion targets
const formatOptions = [
  // images (8 formats)
  { value: "JPG", label: "JPG", category: "image" },
  { value: "PNG", label: "PNG", category: "image" },
  { value: "WEBP", label: "WEBP", category: "image" },
  { value: "GIF", label: "GIF", category: "image" },
  { value: "BMP", label: "BMP", category: "image" },
  { value: "ICO", label: "ICO", category: "image" },
  { value: "PSD", label: "PSD", category: "image" },
  { value: "TIFF", label: "TIFF", category: "image" },
  // audio (8 formats)
  { value: "MP3", label: "MP3", category: "audio" },
  { value: "WAV", label: "WAV", category: "audio" },
  { value: "AAC", label: "AAC", category: "audio" },
  { value: "OGG", label: "OGG", category: "audio" },
  { value: "FLAC", label: "FLAC", category: "audio" },
  { value: "OPUS", label: "OPUS", category: "audio" },
  { value: "M4A", label: "M4A", category: "audio" },
  { value: "WMA", label: "WMA", category: "audio" },
  // video (6 formats)
  { value: "MP4", label: "MP4", category: "video" },
  { value: "MOV", label: "MOV", category: "video" },
  { value: "AVI", label: "AVI", category: "video" },
  { value: "MKV", label: "MKV", category: "video" },
  { value: "WEBM", label: "WEBM", category: "video" },
  { value: "FLV", label: "FLV", category: "video" },
  // documents (8 formats)
  { value: "PDF", label: "PDF", category: "document" },
  { value: "DOCX", label: "DOCX", category: "document" },
  { value: "DOC", label: "DOC", category: "document" },
  { value: "ODT", label: "ODT", category: "document" },
  { value: "RTF", label: "RTF", category: "document" },
  { value: "HTML", label: "HTML", category: "document" },
  { value: "TXT", label: "TXT", category: "document" },
  { value: "MD", label: "Markdown", category: "document" },
  // spreadsheets (4 formats)
  { value: "CSV", label: "CSV", category: "spreadsheet" },
  { value: "XLSX", label: "XLSX", category: "spreadsheet" },
  { value: "TSV", label: "TSV", category: "spreadsheet" },
  { value: "JSON", label: "JSON", category: "spreadsheet" },
];

// ----------------- Utilities -----------------
const formatFileSize = (bytes: number) => {
  if (!bytes) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
};

const generateId = () => Math.random().toString(36).slice(2, 9);

// ----------------- The Component -----------------
export function FileConverter() {
  const [files, setFiles] = useState<FileItem[]>([]);
  const [isConverting, setIsConverting] = useState(false);
  const cancelRequested = useRef(false);

  const handleFilesSelected = useCallback((newFiles: File[]) => {
    const oversized = newFiles.filter((f) => f.size > MAX_FILE_SIZE_BYTES);
    if (oversized.length) {
      toast.error(
        oversized.length === 1
          ? `${oversized[0].name} is over the 100MB limit and was skipped.`
          : `${oversized.length} files are over the 100MB limit and were skipped.`,
      );
    }

    const accepted = newFiles.filter((f) => f.size <= MAX_FILE_SIZE_BYTES);
    const items: FileItem[] = accepted.map((f) => ({
      id: generateId(),
      name: f.name,
      size: formatFileSize(f.size),
      type: f.type || f.name.split(".").pop() || "UNKNOWN",
      status: "queued",
      progress: 0,
      thumbnail: fileTypeMap[f.type] || "📄",
      originalFile: f,
    }));
    setFiles((prev) => [...prev, ...items]);
  }, []);

  const handleFormatChange = (fileId: string, format: string) =>
    setFiles((prev) => prev.map((f) => (f.id === fileId ? { ...f, outputFormat: format } : f)));

  const handleRemoveFile = (fileId: string) => setFiles((prev) => prev.filter((f) => f.id !== fileId));

  // main convert dispatcher
  const convertFile = async (fileItem: FileItem) => {
    if (!fileItem.originalFile || !fileItem.outputFormat) return;
    setFiles((prev) => prev.map((f) => (f.id === fileItem.id ? { ...f, status: "processing", progress: 0 } : f)));

    try {
      const blob = await performConversion(fileItem.originalFile, fileItem.outputFormat, (percent) => {
        setFiles((prev) => prev.map((f) => (f.id === fileItem.id ? { ...f, progress: Math.min(percent, 99) } : f)));
      });

      setFiles((prev) =>
        prev.map((f) => (f.id === fileItem.id ? { ...f, convertedBlob: blob, status: "completed", progress: 100 } : f))
      );
    } catch (err) {
      console.error("Conversion error:", err);
      const errorMessage = describeConversionError(err);
      setFiles((prev) => prev.map((f) => (f.id === fileItem.id ? { ...f, status: "error", errorMessage } : f)));
    }
  };

  const handleConvertFile = async (fileId: string) => {
    const file = files.find((f) => f.id === fileId);
    if (!file) return;
    await convertFile(file);
  };

  const handleConvertAll = async () => {
    if (isConverting) return;
    setIsConverting(true);
    cancelRequested.current = false;
    const toConvert = files.filter((f) => f.status === "queued" && f.outputFormat);
    for (const f of toConvert) {
      if (cancelRequested.current) break;
      await convertFile(f);
    }
    setIsConverting(false);
  };

  const handleCancelConvertAll = () => {
    cancelRequested.current = true;
  };

  const handleDownloadFile = (fileId: string) => {
    const file = files.find((f) => f.id === fileId);
    if (!file || !file.convertedBlob) return toast.error("File not ready");
    const url = URL.createObjectURL(file.convertedBlob);
    const a = document.createElement("a");
    const ext = (file.outputFormat || file.name.split(".").pop() || "bin").toLowerCase();
    a.href = url;
    a.download = `${file.name.replace(/\.[^/.]+$/, "")}_converted.${ext}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleDownloadAll = async () => {
    const done = files.filter((f) => f.status === "completed" && f.convertedBlob);
    if (!done.length) return toast.error("No converted files");
    const zip = new JSZip();
    done.forEach((f) => {
      const ext = (f.outputFormat || f.name.split(".").pop() || "bin").toLowerCase();
      zip.file(`${f.name.replace(/\.[^/.]+$/, "")}_converted.${ext}`, f.convertedBlob!);
    });
    const blob = await zip.generateAsync({ type: "blob" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "converted_files.zip";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  // ZIP is the only archive format JSZip can actually read - RAR/7Z/TAR/GZ
  // stay in the "not supported" bucket below.
  const handleExtractArchive = async (fileId: string) => {
    const file = files.find((f) => f.id === fileId);
    if (!file?.originalFile) return;

    setFiles((prev) => prev.map((f) => (f.id === fileId ? { ...f, extracting: true } : f)));
    try {
      const entries = await extractArchive(file.originalFile);
      setFiles((prev) =>
        prev.map((f) => (f.id === fileId ? { ...f, archiveEntries: entries, extracting: false } : f)),
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to read archive");
      setFiles((prev) => prev.map((f) => (f.id === fileId ? { ...f, extracting: false } : f)));
    }
  };

  const handleDownloadEntry = async (fileId: string, entry: ArchiveEntry) => {
    const file = files.find((f) => f.id === fileId);
    if (!file?.originalFile) return;

    try {
      const blob = await extractFileFromArchive(file.originalFile, entry.path);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = entry.name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : `Failed to extract ${entry.name}`);
    }
  };

  const getStatusColor = (status: Status) => {
    switch (status) {
      case "completed":
        return "text-green-600";
      case "processing":
        return "text-blue-600";
      case "queued":
        return "text-orange-600";
      case "error":
        return "text-red-600";
      default:
        return "text-gray-600";
    }
  };

  const getStatusText = (s: Status, p: number) => {
    if (s === "processing") return `Converting ${p}%`;
    if (s === "completed") return `Done`;
    if (s === "queued") return `Ready`;
    if (s === "error") return `Failed`;
    return s;
  };

// Categories that don't have a working in-browser (or server) converter yet.
// Archive is here: JSZip can only read actual ZIP bytes (RAR/7Z/TAR/GZ
// sources throw "corrupted zip"), and the non-ZIP target path in
// archiveConverter.ts posts to a legacy `/api/convert` server that no
// longer exists after the DocConverterApi split.
const UNSUPPORTED_CATEGORIES = new Set(["archive"]);

const UNSUPPORTED_MESSAGE: Record<string, string> = {
  archive: "Archive conversion is not supported, but you can extract its contents below",
};

// Of the archive category, JSZip can only actually read ZIP bytes - RAR/7Z/
// TAR/GZ have no working extraction or conversion path here.
const isZipFile = (file: FileItem) =>
  (file.originalFile?.name.split(".").pop()?.toLowerCase() || "") === "zip";

const isUnsupportedFile = (file: FileItem) =>
  !!file.originalFile &&
  UNSUPPORTED_CATEGORIES.has(detectFileCategory(file.originalFile.type, file.originalFile.name));

const getUnsupportedMessage = (file: FileItem) => {
  if (!file.originalFile) return "";
  const category = detectFileCategory(file.originalFile.type, file.originalFile.name);
  return UNSUPPORTED_MESSAGE[category] || "Conversion is not supported yet";
};

const getValidFormats = (file: FileItem) => {
  if (!file.originalFile) return [];
  if (isUnsupportedFile(file)) return [];

  const category = detectFileCategory(file.originalFile.type, file.originalFile.name);
  const originalExt = file.originalFile.name.split(".").pop()?.toLowerCase() || "";
  // .tif and .tiff are the same format — exclude TIFF from targets for both.
  const normalizedExt = originalExt === "tif" ? "tiff" : originalExt;

  // Return formats for the detected category, excluding the original format
  return formatOptions.filter((f) => f.category === category && f.value.toLowerCase() !== normalizedExt);
};



  return (
    <div className="space-y-8">
      {files.length === 0 ? (
        <FileUpload onFilesSelected={handleFilesSelected} />
      ) : (
        <div className="space-y-6">
          {files.map((file) => (
            <Card key={file.id} className="border border-gray-200 hover:shadow-md transition-shadow">
              <CardContent className="p-6">
                <div className="flex items-center justify-between gap-4 flex-wrap">
                  <div className="flex items-center space-x-4 min-w-0 flex-1">
                    <div className="w-14 h-14 shrink-0 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center text-white text-xl shadow-lg">
                      {file.thumbnail}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-semibold text-gray-900 truncate" title={file.name}>
                        {file.name}
                      </h3>
                      <p className="text-sm text-gray-500 truncate">
                        {file.size} • {file.type}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center space-x-4 shrink-0 flex-wrap justify-end gap-y-2">
                    {isUnsupportedFile(file) ? (
                      <div className="flex items-center gap-2">
                        <div className="text-sm text-orange-600">{getUnsupportedMessage(file)}</div>
                        {isZipFile(file) && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleExtractArchive(file.id)}
                            disabled={file.extracting}
                          >
                            {file.extracting ? "Extracting..." : "Extract"}
                          </Button>
                        )}
                      </div>
                    ) : (
                      <>
                        <div className="text-sm text-gray-600">Convert to</div>
                        <Select value={file.outputFormat || ""} onValueChange={(v: string) => handleFormatChange(file.id, v)} disabled={file.status === "processing"}>
                          <SelectTrigger className="w-28">
                            <SelectValue placeholder="Format" />
                          </SelectTrigger>
                          <SelectContent>
                            {getValidFormats(file).map((opt) => (
                              <SelectItem key={opt.value} value={opt.value}>
                                {opt.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </>
                    )}

                    <div className="text-sm min-w-[140px]">
                      <span className="text-gray-600">Status</span>
                      <div className={`font-medium ${getStatusColor(file.status)}`}>{getStatusText(file.status, file.progress)}</div>
                      {file.status === "error" && file.errorMessage && (
                        <div className="text-xs text-red-500 mt-0.5 max-w-[220px]">{file.errorMessage}</div>
                      )}
                    </div>

                    {file.status === "processing" && (
                      <div className="w-36">
                        <Progress value={file.progress} className="h-2" />
                      </div>
                    )}

                    {file.status === "queued" && file.outputFormat && (
                      <Button size="sm" onClick={() => handleConvertFile(file.id)} className="bg-blue-600 hover:bg-blue-700">
                        Convert
                      </Button>
                    )}

                    {file.status === "error" && file.outputFormat && (
                      <Button size="sm" onClick={() => handleConvertFile(file.id)} variant="outline">
                        Retry
                      </Button>
                    )}

                    {file.status === "completed" && (
                      <Button size="sm" onClick={() => handleDownloadFile(file.id)} className="bg-green-600 hover:bg-green-700">
                        Download
                      </Button>
                    )}

                    <Button variant="ghost" size="sm" onClick={() => handleRemoveFile(file.id)} className="text-gray-400 hover:text-red-500" disabled={file.status === "processing"}>
                      Remove
                    </Button>
                  </div>
                </div>

                {file.archiveEntries && (
                  <div className="mt-4 border-t border-gray-100 pt-4">
                    <p className="text-sm text-gray-600 mb-2">
                      {file.archiveEntries.filter((e) => !e.isDirectory).length} file(s) in archive
                    </p>
                    <ul className="space-y-1 max-h-48 overflow-y-auto">
                      {file.archiveEntries
                        .filter((e) => !e.isDirectory)
                        .map((entry) => (
                          <li key={entry.path} className="flex items-center justify-between text-sm gap-2">
                            <span className="text-gray-700 truncate" title={entry.path}>
                              {entry.path}
                            </span>
                            <Button size="sm" variant="ghost" onClick={() => handleDownloadEntry(file.id, entry)}>
                              Download
                            </Button>
                          </li>
                        ))}
                    </ul>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}

          <FileUpload onFilesSelected={handleFilesSelected} />

          <div className="flex justify-center space-x-4">
            <Button onClick={handleConvertAll} disabled={isConverting} className="bg-blue-600 hover:bg-blue-700 px-8">
              {isConverting ? "Converting..." : "Convert All Files"}
            </Button>

            {isConverting && (
              <Button onClick={handleCancelConvertAll} variant="outline" className="px-8">
                Cancel
              </Button>
            )}

            <Button onClick={handleDownloadAll} variant="outline" className="px-8 border-green-600 text-green-600 hover:bg-green-600 hover:text-white">
              Download All
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
