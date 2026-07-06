/**
 * Archive conversion controller
 * All archive operations delegated to server for better format support
 */

import JSZip from 'jszip';

/**
 * Archive format type
 */
export type ArchiveFormat = 'ZIP' | 'TAR' | '7Z' | 'RAR' | 'GZ';

/**
 * File entry in archive
 */
export interface ArchiveEntry {
  path: string;
  name: string;
  size: number;
  isDirectory: boolean;
  date?: Date;
}

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

/**
 * Convert files to archive via server
 */
export async function convertToArchive(
  files: File[],
  targetFormat: ArchiveFormat = 'ZIP',
  onProgress?: (percent: number) => void
): Promise<Blob> {
  try {
    onProgress?.(10);

    // For ZIP, use browser  implementation (JSZip)
    if (targetFormat === 'ZIP') {
      return await createZipBrowser(files, onProgress);
    }

    // For other formats, use server
    const formData = new FormData();
    files.forEach((file) => formData.append('files', file));
    formData.append('targetFormat', targetFormat);

    onProgress?.(30);

    const response = await fetch(`${API_URL}/api/convert`, {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      throw new Error(`Server error (${response.status})`);
    }

    onProgress?.(90);
    const blob = await response.blob();
    onProgress?.(100);

    return blob;
  } catch (error) {
    throw new Error(`Archive creation failed: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/**
 * Browser-based ZIP creation
 */
async function createZipBrowser(files: File[], onProgress?: (percent: number) => void): Promise<Blob> {
  const zip = new JSZip();
  const totalSize = files.reduce((sum, f) => sum + f.size, 0);
  let processedSize = 0;

  for (const file of files) {
    const fileData = await file.arrayBuffer();
    zip.file(file.name, fileData);
    processedSize += file.size;
    const progress = 10 + (processedSize / totalSize) * 80;
    onProgress?.(progress);
  }

  onProgress?.(90);
  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  onProgress?.(100);

  return blob;
}

/**
 * Extract archive file
 */
export async function extractArchive(file: File, onProgress?: (percent: number) => void): Promise<ArchiveEntry[]> {
  try {
    onProgress?.(10);

    const zip = new JSZip();
    const arrayBuffer = await file.arrayBuffer();
    await zip.loadAsync(arrayBuffer);

    onProgress?.(50);

    const entries: ArchiveEntry[] = [];

    zip.forEach((relativePath, zipEntry) => {
      entries.push({
        path: relativePath,
        name: zipEntry.name.split('/').pop() || zipEntry.name,
        size: 0,
        isDirectory: zipEntry.dir || false,
        date: undefined,
      });
    });

    onProgress?.(100);
    return entries;
  } catch (error) {
    throw new Error(`Archive extraction failed: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/**
 * Extract single file from archive
 */
export async function extractFileFromArchive(
  archiveFile: File,
  filePath: string,
  onProgress?: (percent: number) => void
): Promise<Blob> {
  try {
    onProgress?.(10);

    const zip = new JSZip();
    const arrayBuffer = await archiveFile.arrayBuffer();
    await zip.loadAsync(arrayBuffer);

    onProgress?.(50);

    const zipEntry = zip.file(filePath);
    if (!zipEntry) {
      throw new Error(`File ${filePath} not found in archive`);
    }

    const blob = await zipEntry.async('blob');

    onProgress?.(100);
    return blob;
  } catch (error) {
    throw new Error(`File extraction failed: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/**
 * Extract all files from archive
 */
export async function extractAllFromArchive(
  file: File,
  onProgress?: (percent: number) => void
): Promise<ArchiveEntry[]> {
  return extractArchive(file, onProgress);
}

/**
 * Convert archive format
 */
export async function convertArchiveFormat(
  file: File,
  targetFormat: ArchiveFormat,
  onProgress?: (percent: number) => void
): Promise<Blob> {
  try {
    onProgress?.(10);

    if (targetFormat === 'ZIP') {
      const zip = new JSZip();
      const arrayBuffer = await file.arrayBuffer();
      await zip.loadAsync(arrayBuffer);
      onProgress?.(50);
      const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
      onProgress?.(100);
      return blob;
    }

    // Use server for other formats
    const formData = new FormData();
    formData.append('file', file);
    formData.append('targetFormat', targetFormat);

    onProgress?.(30);

    const response = await fetch(`${API_URL}/api/convert`, {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      throw new Error(`Server error (${response.status})`);
    }

    onProgress?.(90);
    const blob = await response.blob();
    onProgress?.(100);

    return blob;
  } catch (error) {
    throw new Error(`Archive conversion failed: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/**
 * Get archive metadata
 */
export async function getArchiveMetadata(
  file: File
): Promise<{ fileCount: number; totalSize: number; compressedSize: number; format: string }> {
  try {
    const zip = new JSZip();
    const arrayBuffer = await file.arrayBuffer();
    await zip.loadAsync(arrayBuffer);

    let fileCount = 0;
    let totalSize = 0;

    zip.forEach((_relativePath, zipEntry) => {
      if (!zipEntry.dir) {
        fileCount++;
      }
    });

    return {
      fileCount,
      totalSize,
      compressedSize: file.size,
      format: 'ZIP',
    };
  } catch (error) {
    return {
      fileCount: 0,
      totalSize: 0,
      compressedSize: file.size,
      format: 'Unknown',
    };
  }
}

/**
 * Detect archive format from file extension
 */
export function detectArchiveFormat(filename: string): ArchiveFormat {
  const ext = filename.split('.').pop()?.toUpperCase() || '';

  const formats: Record<string, ArchiveFormat> = {
    ZIP: 'ZIP',
    RAR: 'RAR',
    '7Z': '7Z',
    TAR: 'TAR',
    GZ: 'GZ',
    TGZ: 'TAR',
  };

  return formats[ext] || 'ZIP';
}

/**
 * Get archive format info
 */
export function getArchiveFormatInfo(format: ArchiveFormat): {
  name: string;
  extension: string;
  supportedInBrowser: boolean;
  compression: string;
} {
  const info: Record<ArchiveFormat, any> = {
    ZIP: {
      name: 'ZIP Archive',
      extension: 'zip',
      supportedInBrowser: true,
      compression: 'DEFLATE (standard)',
    },
    RAR: {
      name: 'RAR Archive',
      extension: 'rar',
      supportedInBrowser: false,
      compression: 'Proprietary',
    },
    '7Z': {
      name: '7-Zip Archive',
      extension: '7z',
      supportedInBrowser: false,
      compression: 'LZMA2',
    },
    TAR: {
      name: 'TAR Archive',
      extension: 'tar',
      supportedInBrowser: false,
      compression: 'None (commonly gzipped)',
    },
    GZ: {
      name: 'Gzip Archive',
      extension: 'gz',
      supportedInBrowser: false,
      compression: 'DEFLATE',
    },
  };

  return info[format] || info.ZIP;
}
