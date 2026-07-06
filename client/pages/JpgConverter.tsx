import { useState, useCallback } from "react";
import { Header } from "../components/Header";
import { Footer } from "../components/Footer";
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
import { useParams } from "react-router-dom";
import { detectFileCategory, performConversion } from "@/lib/converters/dispatch";

interface FileItem {
  id: string;
  name: string;
  size: string;
  type: string;
  status: "uploading" | "processing" | "completed" | "queued" | "error";
  progress: number;
  outputFormat?: string;
  thumbnail?: string;
  originalFile?: File;
  convertedBlob?: Blob;
}

const formatOptions = [
  { value: 'PDF', label: 'PDF', category: 'document' },
  { value: 'DOCX', label: 'DOCX', category: 'document' },
  { value: 'TXT', label: 'TXT', category: 'document' },
  { value: 'MD', label: 'Markdown', category: 'document' },
  { value: 'HTML', label: 'HTML', category: 'document' },
  { value: 'JPG', label: 'JPG', category: 'image' },
  { value: 'PNG', label: 'PNG', category: 'image' },
  { value: 'GIF', label: 'GIF', category: 'image' },
  { value: 'WEBP', label: 'WEBP', category: 'image' },
  { value: 'BMP', label: 'BMP', category: 'image' },
  { value: 'ICO', label: 'ICO', category: 'image' },
  { value: 'CSV', label: 'CSV', category: 'spreadsheet' },
  { value: 'XLSX', label: 'XLSX', category: 'spreadsheet' },
  { value: 'TSV', label: 'TSV', category: 'spreadsheet' },
  { value: 'JSON', label: 'JSON', category: 'spreadsheet' },
  // { value: 'WEBM', label: 'WEBM', category: 'video' },
];

export default function JpgConverter() {
  const { id } = useParams<{ id: string }>(); // 👈 get the id from URL
  
  const [files, setFiles] = useState<FileItem[]>([]);
  const [isConverting, setIsConverting] = useState(false);

  const getFileIcon = (file: File) => {
    const category = detectFileCategory(file.type, file.name);
    if (category === "document") return "📄";
    if (category === "spreadsheet") return "📊";
    return "🖼️";
  };

   // Convert "jpg-png" -> "JPG to PNG"
  const formattedTitle = id
    ? id.split("-").map(x => x.toUpperCase()).join(" to ")
    : "";

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  const generateId = (): string => Math.random().toString(36).substr(2, 9);

  const handleFilesSelected = useCallback((newFiles: File[]) => {
    const fileItems: FileItem[] = newFiles.map((file) => ({
      id: generateId(),
      name: file.name,
      size: formatFileSize(file.size),
      type: file.type.split("/").pop() || "jpg",
      status: "queued",
      progress: 0,
      thumbnail: getFileIcon(file),
      originalFile: file,
    }));

    setFiles((prev) => [...prev, ...fileItems]);
  }, []);

  const getValidFormats = (file: FileItem) => {
    if (!file.originalFile) return [];
    const category = detectFileCategory(file.originalFile.type, file.originalFile.name);
    const originalExt = file.originalFile.name.split(".").pop()?.toLowerCase() || "";
    return formatOptions.filter((f) => f.category === category && f.value.toLowerCase() !== originalExt);
  };

  const handleFormatChange = (fileId: string, format: string) => {
    setFiles((prev) => prev.map((f) => (f.id === fileId ? { ...f, outputFormat: format } : f)));
  };

  const handleRemoveFile = (fileId: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== fileId));
  };

  const convertFile = async (fileId: string) => {
    const file = files.find((f) => f.id === fileId);
    if (!file?.originalFile || !file.outputFormat) return;

    setFiles((prev) => prev.map((f) => (f.id === fileId ? { ...f, status: "processing", progress: 0 } : f)));

    try {
      const blob = await performConversion(file.originalFile, file.outputFormat, (percent) => {
        setFiles((prev) => prev.map((f) => (f.id === fileId ? { ...f, progress: Math.min(percent, 99) } : f)));
      });

      setFiles((prev) =>
        prev.map((f) => (f.id === fileId ? { ...f, convertedBlob: blob, status: "completed", progress: 100 } : f)),
      );
    } catch (err) {
      console.error("Conversion error:", err);
      setFiles((prev) => prev.map((f) => (f.id === fileId ? { ...f, status: "error" } : f)));
    }
  };

  const handleConvertFile = async (fileId: string) => {
    const file = files.find((f) => f.id === fileId);
    if (!file || !file.outputFormat) return;
    await convertFile(fileId);
  };

  const handleConvertAll = async () => {
    if (isConverting) return;
    setIsConverting(true);

    const toConvert = files.filter((f) => f.status === "queued" && f.outputFormat);
    for (const f of toConvert) {
      // convert sequentially to show progress UI clearly
      // eslint-disable-next-line no-await-in-loop
      await convertFile(f.id);
    }

    setIsConverting(false);
  };

  const handleDownloadFile = (fileId: string) => {
    const file = files.find((f) => f.id === fileId);
    if (!file || !file.convertedBlob) {
      alert("File not ready for download.");
      return;
    }

    const url = URL.createObjectURL(file.convertedBlob);
    const a = document.createElement("a");
    const extension = file.outputFormat?.toLowerCase() || "bin";
    a.href = url;
    a.download = `${file.name.replace(/\.[^/.]+$/, "")}_converted.${extension}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleDownloadAll = async () => {
    const completedFiles = files.filter((f) => f.status === "completed" && f.convertedBlob);
    if (completedFiles.length === 0) {
      alert("No converted files to download.");
      return;
    }

    const zip = new JSZip();
    completedFiles.forEach((file) => {
      const extension = file.outputFormat?.toLowerCase() || "bin";
      const fileName = `${file.name.replace(/\.[^/.]+$/, "")}_converted.${extension}`;
      zip.file(fileName, file.convertedBlob!);
    });

    const zipBlob = await zip.generateAsync({ type: "blob" });
    const url = URL.createObjectURL(zipBlob);

    const a = document.createElement("a");
    a.href = url;
    a.download = "converted_images.zip";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const getStatusColor = (status: string) => {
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

  const getStatusText = (status: string, progress: number) => {
    switch (status) {
      case "completed":
        return "Done 100%";
      case "processing":
        return `Converting ${progress}%`;
      case "queued":
        return "Ready to convert";
      case "error":
        return "Conversion failed";
      default:
        return "Pending";
    }
  };

  const completedFiles = files.filter((f) => f.status === "completed");
  const hasFilesToConvert = files.some((f) => f.status === "queued" && f.outputFormat);

  return (
    <div className="min-h-screen bg-white container">
      <Header />

      <section className="file-converter">
        <h1>
          Convert From <span>{formattedTitle}</span>
        </h1>
        <p>
          Easily change your images into any format you need — fast, secure, and hassle-free.
          <br className="d-none d-lg-block" />
        </p>

        <section className="cf-section">

  {files.length === 0 ? (
          <div className="cf-wrap">
            <div className="cf-left">
              <div className="first_img">
                <figure className="cf-card cf-small">
                  <img src="/assets/images/flower-jpg.png" alt="JPG preview" />
                  <span className="cf-badge">JPG</span>
                </figure>
              </div>

              <div className="second_img">
                <figure className="cf-card cf-large">
                  <img src="/assets/images/flower-png.png" alt="PNG preview" />
                  <span className="cf-badge">PNG</span>
                </figure>
              </div>

              <div className="third_img">
                <img src="/assets/images/conver-angle.png" alt="img" />
              </div>
            </div>

            <div className="cf-right">
              {/* If no files yet, show upload card (like original layout) */}
            
                <div className="cf-upload-card">
                  <div className="cf-upload-inner">
                    <h3>
                      Drag and Drop an Image
                      <label htmlFor="cf-file" className="cf-browse">
                        or browse to upload
                      </label>
                    </h3>

                    {/* FileUpload component triggers the same handler as FileConverter */}
                    <FileUpload onFilesSelected={handleFilesSelected} />

                    <p className="cf-note">
                      <span className="cf-info">i</span>
                      File must be JPG/PNG and up to 40MB
                    </p>

                    <ul className="cf-benefits">
                      <li>Free to use</li>
                      <li>No Credit Card Required</li>
                    </ul>
                  </div>
                </div>
             
            </div>
          </div>
 ) : null
              }

{files.length !== 0 ? (
           <div className="file-converter">
           

            <div className="cf-right">
              {/* If no files yet, show upload card (like original layout) */}
             
                <div className="space-y-6">
                  {/* File List (cards like FileConverter) */}
                  <div className="space-y-4">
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
                                <p className="text-sm text-gray-500 truncate">{file.size} • {file.type}</p>
                              </div>
                            </div>

                            <div className="flex items-center space-x-4 shrink-0 flex-wrap justify-end gap-y-2">
                              <div className="text-sm text-gray-600">Convert to</div>

                              <Select
                                value={file.outputFormat || ""}
                                onValueChange={(value) => handleFormatChange(file.id, value)}
                                disabled={file.status === "processing"}
                              >
                                <SelectTrigger className="w-28">
                                  <SelectValue placeholder="Format" />
                                </SelectTrigger>
                                <SelectContent>
                                  {getValidFormats(file).map((option) => (
                                    <SelectItem key={option.value} value={option.value}>
                                      {option.label}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>

                              <div className="text-sm min-w-[120px]">
                                <span className="text-gray-600">Status</span>
                                <div className={`font-medium ${getStatusColor(file.status)}`}>
                                  {getStatusText(file.status, file.progress)}
                                </div>
                              </div>

                              {file.status === "processing" && (
                                <div className="w-32">
                                  <Progress value={file.progress} className="h-2" />
                                </div>
                              )}

                              {file.status === "queued" && file.outputFormat && (
                                <Button
                                  size="sm"
                                  onClick={() => handleConvertFile(file.id)}
                                  className="bg-blue-600 hover:bg-blue-700"
                                >
                                  Convert
                                </Button>
                              )}

                              {file.status === "completed" && (
                                <Button
                                  size="sm"
                                  onClick={() => handleDownloadFile(file.id)}
                                  className="bg-green-600 hover:bg-green-700"
                                >
                                  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                  </svg>
                                  Download
                                </Button>
                              )}

                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleRemoveFile(file.id)}
                                className="text-gray-400 hover:text-red-500"
                                disabled={file.status === "processing"}
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                </svg>
                              </Button>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>

                  {/* Add more files area */}
                  <FileUpload onFilesSelected={handleFilesSelected} />

                  {/* Action buttons */}
                  <div className="flex justify-center space-x-4">
                    {hasFilesToConvert && (
                      <Button
                        onClick={handleConvertAll}
                        disabled={isConverting}
                        className="bg-blue-600 hover:bg-blue-700 px-8"
                      >
                        {isConverting ? (
                          <>
                            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                            Converting...
                          </>
                        ) : (
                          "Convert All Files"
                        )}
                      </Button>
                    )}

                    {completedFiles.length > 0 && (
                      <Button
                        onClick={handleDownloadAll}
                        variant="outline"
                        className="px-8 border-green-600 text-green-600 hover:bg-green-600 hover:text-white"
                      >
                        <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                        Download All ({completedFiles.length})
                      </Button>
                    )}
                  </div>
                </div>
              
            </div>
          </div>
) : null }

        </section>
        
      </section>

      <Footer />
    </div>
  );
}
