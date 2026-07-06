/**
 * Audio/video transcoding - delegated to the ffmpeg-backed .NET API
 * (server/DocConverterApi). Real codec work needs a native ffmpeg binary;
 * ffmpeg.wasm in the browser can't handle real-world files at usable speed.
 */

const DOC_API_URL = import.meta.env.VITE_DOC_API_URL || "http://localhost:5206";

export class UnsupportedConversionError extends Error {}

export async function convertAudioVideo(
  file: File,
  targetFormat: string,
  _options: Record<string, unknown> = {},
  onProgress?: (percent: number) => void,
): Promise<Blob> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("targetFormat", targetFormat.toLowerCase());

  onProgress?.(20);
  let response: Response;
  try {
    response = await fetch(`${DOC_API_URL}/api/convert/audio-video`, {
      method: "POST",
      body: formData,
    });
  } catch {
    throw new Error(
      `Could not reach the conversion server at ${DOC_API_URL}. Make sure the DocConverterApi backend (server/DocConverterApi) is running.`,
    );
  }

  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.error || body?.detail || `Audio/video conversion server error (${response.status})`);
  }

  onProgress?.(90);
  const blob = await response.blob();
  onProgress?.(100);
  return blob;
}
