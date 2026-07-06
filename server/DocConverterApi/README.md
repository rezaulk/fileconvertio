# DocConverterApi

ASP.NET Core API backing three frontend converters:

- **Documents** (PDF, DOCX, DOC, HTML, TXT, RTF, ODT) via LibreOffice
  headless, called from `client/lib/converters/documentConverter.ts` for any
  pair where both formats are in that list (Markdown stays client-side since
  LibreOffice has no markdown filter).
- **Images** (JPG, PNG, WEBP, GIF, BMP, ICO, PSD, TIFF) via ImageMagick
  (Magick.NET), called from `client/lib/converters/imageConverter.ts`.
- **Audio/video** (MP3, WAV, AAC, OGG, FLAC, OPUS, M4A, WMA, MP4, MOV, AVI,
  MKV, WEBM, FLV) via a native `ffmpeg` binary, called from
  `client/lib/converters/audioVideoConverter.ts`.

## Run with Docker (recommended - bundles LibreOffice)

```bash
docker build -t doc-converter-api .
docker run -d -p 5206:8080 --name doc-converter-api doc-converter-api
curl http://localhost:5206/health
```

## Run locally without Docker

Requires the **official LibreOffice build from libreoffice.org** (not your
distro's packaged version - see note below) installed, with `soffice` on
PATH or `SOFFICE_PATH` set to the full binary path (e.g.
`C:\Program Files\LibreOffice\program\soffice.exe` on Windows, where the
official Windows/Mac installers already include the PDF-import filter).

Also requires **ffmpeg** installed, with `ffmpeg` on PATH or `FFMPEG_PATH`
set to the full binary path.

```bash
dotnet run
```

### Why the official build, not `apt install libreoffice`

Debian/Ubuntu's packaged LibreOffice ships without the PDF-import filter
(it needs pdfium, which isn't bundled for licensing/build reasons), so any
conversion with a PDF source fails with "source file could not be loaded".
The Dockerfile downloads the official TDF `.deb` build instead, which
includes it. If you set up a non-Docker Linux host yourself, install
LibreOffice the same way (download from
https://www.libreoffice.org/download, not `apt`/`yum`).

## Frontend configuration

Set `VITE_DOC_API_URL` in the Vite app's `.env` if the API isn't running at
the default `http://localhost:5206`.

## Endpoints

All take multipart/form-data with a `file` field and return the converted
file as a binary response.

- `POST /api/convert/document` - `targetFormat` one of `pdf`, `docx`, `doc`,
  `odt`, `html`, `txt`, `rtf`.
- `POST /api/convert/image` - `targetFormat` one of `jpg`, `jpeg`, `png`,
  `webp`, `gif`, `bmp`, `ico`, `psd`, `tiff`; optional `quality` (1-100, JPG
  only).
- `POST /api/convert/audio-video` - `targetFormat` one of `mp3`, `wav`,
  `aac`, `ogg`, `flac`, `opus`, `m4a`, `wma`, `mp4`, `mov`, `avi`, `mkv`,
  `webm`, `flv`. Audio sources can only target audio formats.
