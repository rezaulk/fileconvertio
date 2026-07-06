/**
 * Document conversion - runs entirely in the browser.
 * Supports PDF, DOCX, HTML, TXT, MD.
 */

import * as pdfjsLib from "pdfjs-dist";
import mammoth from "mammoth";
import { jsPDF } from "jspdf";
import { Document, Packer, Paragraph } from "docx";

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url,
).toString();

// ----------------- Extraction helpers -----------------

async function extractTextFromPdf(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
  const pages: string[] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const text = content.items.map((item: any) => item.str).join(" ");
    pages.push(text);
  }
  return pages.join("\n\n");
}

async function extractHtmlFromDocx(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const result = await mammoth.convertToHtml(
    { arrayBuffer: buffer },
    {
      // Inline images as data URIs - otherwise mammoth drops them and the
      // PDF/HTML output is silently missing content.
      convertImage: mammoth.images.imgElement((image) =>
        image.read("base64").then((data) => ({
          src: `data:${image.contentType};base64,${data}`,
        })),
      ),
    },
  );
  return result.value;
}

async function extractTextFromDocx(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer: buffer });
  return result.value;
}

function htmlToText(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  return doc.body.textContent?.trim() || "";
}

function textToHtml(text: string): string {
  const escaped = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return escaped
    .split(/\n{2,}/)
    .map((p) => `<p>${p.replace(/\n/g, "<br>")}</p>`)
    .join("\n");
}

// Minimal markdown <-> html (headings, bold, italic, links, lists, paragraphs)
function markdownToHtml(md: string): string {
  const lines = md.split("\n");
  const out: string[] = [];
  let inList = false;

  const inline = (s: string) =>
    s
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/\*(.+?)\*/g, "<em>$1</em>")
      .replace(/`(.+?)`/g, "<code>$1</code>")
      .replace(/\[(.+?)\]\((.+?)\)/g, '<a href="$2">$1</a>');

  for (const line of lines) {
    const heading = /^(#{1,6})\s+(.*)/.exec(line);
    const listItem = /^[-*]\s+(.*)/.exec(line);

    if (heading) {
      if (inList) {
        out.push("</ul>");
        inList = false;
      }
      const level = heading[1].length;
      out.push(`<h${level}>${inline(heading[2])}</h${level}>`);
    } else if (listItem) {
      if (!inList) {
        out.push("<ul>");
        inList = true;
      }
      out.push(`<li>${inline(listItem[1])}</li>`);
    } else {
      if (inList) {
        out.push("</ul>");
        inList = false;
      }
      if (line.trim()) out.push(`<p>${inline(line)}</p>`);
    }
  }
  if (inList) out.push("</ul>");
  return out.join("\n");
}

function htmlToMarkdown(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const lines: string[] = [];

  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) return;
    const el = node as HTMLElement;
    const tag = el.tagName?.toLowerCase();
    const text = el.textContent?.trim() || "";
    if (!text) return;

    if (/^h[1-6]$/.test(tag)) {
      lines.push(`${"#".repeat(Number(tag[1]))} ${text}`);
    } else if (tag === "li") {
      lines.push(`- ${text}`);
    } else if (tag === "p" || tag === "div") {
      lines.push(text);
    } else if (!el.children?.length) {
      lines.push(text);
    } else {
      Array.from(el.children).forEach(walk);
      return;
    }
  };

  Array.from(doc.body.children).forEach(walk);
  return lines.join("\n\n");
}

function markdownToText(md: string): string {
  return md
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/\*(.+?)\*/g, "$1")
    .replace(/`(.+?)`/g, "$1")
    .replace(/\[(.+?)\]\(.+?\)/g, "$1")
    .replace(/^[-*]\s+/gm, "- ");
}

// ----------------- Output builders -----------------

function textToPdf(text: string): Blob {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const margin = 40;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const lines = doc.splitTextToSize(text || " ", pageWidth - margin * 2);

  let y = margin;
  const lineHeight = 14;
  for (const line of lines) {
    if (y > pageHeight - margin) {
      doc.addPage();
      y = margin;
    }
    doc.text(line, margin, y);
    y += lineHeight;
  }
  return doc.output("blob");
}

// Base styling applied before rendering - mammoth/markdown output has no
// inline styles, so without this jsPDF/html2canvas renders unstyled raw
// HTML (huge default heading sizes, no spacing, no table borders).
const PDF_RENDER_STYLES = `
  body, div { font-family: Helvetica, Arial, sans-serif; }
  * { box-sizing: border-box; }
  h1, h2, h3, h4, h5, h6 { font-weight: 600; margin: 16px 0 8px; line-height: 1.25; color: #111; }
  h1 { font-size: 22px; } h2 { font-size: 19px; } h3 { font-size: 16px; }
  h4 { font-size: 14px; } h5 { font-size: 13px; } h6 { font-size: 12px; }
  p { font-size: 12px; line-height: 1.5; margin: 0 0 10px; color: #222; }
  ul, ol { font-size: 12px; line-height: 1.5; margin: 0 0 10px; padding-left: 22px; }
  li { margin-bottom: 4px; }
  a { color: #2563eb; }
  strong { font-weight: 600; }
  table { border-collapse: collapse; width: 100%; margin: 0 0 12px; font-size: 12px; }
  table, th, td { border: 1px solid #ccc; }
  th, td { padding: 6px 8px; text-align: left; }
  img { max-width: 100%; height: auto; }
  pre, code { font-family: "Courier New", monospace; font-size: 11px; background: #f4f4f4; }
  pre { padding: 8px; white-space: pre-wrap; }
`;

const PDF_PAGE_WIDTH_PX = 600;
const PDF_CONTENT_WIDTH_PT = 555;

async function htmlToPdf(html: string): Promise<Blob> {
  const container = document.createElement("div");
  container.style.position = "fixed";
  container.style.left = "-9999px";
  container.style.top = "0";
  container.style.width = `${PDF_PAGE_WIDTH_PX}px`;
  container.style.background = "#ffffff";
  container.innerHTML = `<style>${PDF_RENDER_STYLES}</style><div>${html}</div>`;
  document.body.appendChild(container);

  try {
    const doc = new jsPDF({ unit: "pt", format: "a4" });
    await new Promise<void>((resolve, reject) => {
      doc.html(container, {
        callback: () => resolve(),
        x: 20,
        y: 20,
        width: PDF_CONTENT_WIDTH_PT,
        windowWidth: PDF_PAGE_WIDTH_PX,
        autoPaging: "text",
        html2canvas: { backgroundColor: "#ffffff", scale: 0.96 },
      });
      setTimeout(() => reject(new Error("HTML to PDF rendering timed out")), 30000);
    });
    return doc.output("blob");
  } finally {
    document.body.removeChild(container);
  }
}

async function textToDocx(text: string): Promise<Blob> {
  const doc = new Document({
    sections: [
      {
        children: text
          .split(/\n+/)
          .map((line) => new Paragraph(line)),
      },
    ],
  });
  return Packer.toBlob(doc);
}

// ----------------- Server-backed conversion (DocConverterApi + LibreOffice) -----------------
// PDF/DOCX/HTML/TXT/RTF/ODT pairs are converted through a real document
// engine (LibreOffice headless, called from the ASP.NET Core backend in
// server/DocConverterApi) instead of the lossy in-browser HTML-rasterization
// path. This is what gives accurate fonts, page breaks, and tables.

const DOC_API_URL = import.meta.env.VITE_DOC_API_URL || "http://localhost:5206";
const SERVER_FORMATS = new Set(["PDF", "DOCX", "DOC", "HTML", "HTM", "TXT", "RTF", "ODT"]);

async function convertViaServer(
  file: File,
  targetFormat: string,
  onProgress?: (percent: number) => void,
): Promise<Blob> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("targetFormat", targetFormat.toLowerCase());

  onProgress?.(20);
  let response: Response;
  try {
    response = await fetch(`${DOC_API_URL}/api/convert/document`, {
      method: "POST",
      body: formData,
    });
  } catch {
    throw new Error(
      `Could not reach the document conversion server at ${DOC_API_URL}. Make sure the DocConverterApi backend (server/DocConverterApi) is running.`,
    );
  }

  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.error || `Document conversion server error (${response.status})`);
  }

  onProgress?.(90);
  const blob = await response.blob();
  onProgress?.(100);
  return blob;
}

// ----------------- Main dispatch -----------------

export async function convertDocument(
  file: File,
  targetFormat: string,
  onProgress?: (percent: number) => void,
): Promise<Blob> {
  const ext = file.name.split(".").pop()?.toUpperCase() || "";
  const format = targetFormat.toUpperCase();

  // MD has no LibreOffice filter, so markdown conversions always stay
  // client-side. TXT↔HTML are also trivially handled browser-side via
  // DOMParser/textToHtml — routing them through LibreOffice adds nothing
  // and breaks when the server isn't reachable.
  const trivialBrowserPair =
    (ext === "TXT" && format === "HTML") ||
    (ext === "HTML" && format === "TXT");

  if (!trivialBrowserPair && format !== "MD" && ext !== "MD" && SERVER_FORMATS.has(format) && SERVER_FORMATS.has(ext) && format !== ext) {
    return convertViaServer(file, format, onProgress);
  }

  onProgress?.(10);

  // Resolve the source content to a normalized form (html + plain text)
  let html = "";
  let text = "";

  if (ext === "PDF") {
    text = await extractTextFromPdf(file);
    html = textToHtml(text);
  } else if (ext === "DOCX" || ext === "DOC") {
    html = await extractHtmlFromDocx(file);
    text = await extractTextFromDocx(file);
  } else if (ext === "HTML" || ext === "HTM") {
    html = await file.text();
    text = htmlToText(html);
  } else if (ext === "MD") {
    const md = await file.text();
    html = markdownToHtml(md);
    text = markdownToText(md);
  } else {
    // TXT or unknown plain text
    text = await file.text();
    html = textToHtml(text);
  }
  onProgress?.(50);

  let blob: Blob;
  switch (format) {
    case "TXT":
      blob = new Blob([text], { type: "text/plain" });
      break;
    case "MD":
      blob = new Blob([ext === "HTML" || ext === "HTM" ? htmlToMarkdown(html) : text], {
        type: "text/markdown",
      });
      break;
    case "HTML":
      blob = new Blob([html], { type: "text/html" });
      break;
    case "PDF":
      blob = ext === "DOCX" || ext === "DOC" || ext === "HTML" || ext === "HTM"
        ? await htmlToPdf(html)
        : textToPdf(text);
      break;
    case "DOCX":
      blob = await textToDocx(text);
      break;
    default:
      throw new Error(`Unsupported document target format: ${targetFormat}`);
  }

  onProgress?.(100);
  return blob;
}
