/**
 * Image conversion - delegated to the ImageMagick-backed .NET API
 * (server/DocConverterApi). Browser <canvas>/<img> decoding chokes on plenty
 * of real-world images (CMYK-tagged PNGs, odd color profiles, 16-bit
 * channels, some ICO/PSD variants) and JS encoders don't exist for ICO/PSD
 * at all - ImageMagick handles all of this natively and far more reliably.
 */

const DOC_API_URL = import.meta.env.VITE_DOC_API_URL || "http://localhost:5206";

export async function convertImage(
  file: File,
  targetFormat: string,
  quality = 0.85,
  onProgress?: (percent: number) => void,
): Promise<Blob> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("targetFormat", targetFormat.toLowerCase());
  formData.append("quality", String(Math.round(quality * 100)));

  onProgress?.(20);
  let response: Response;
  try {
    response = await fetch(`${DOC_API_URL}/api/convert/image`, {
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
    throw new Error(body?.error || body?.detail || `Image conversion server error (${response.status})`);
  }

  onProgress?.(90);
  const blob = await response.blob();
  onProgress?.(100);
  return blob;
}
