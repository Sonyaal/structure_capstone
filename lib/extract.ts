import type { PageText } from "./types";

export interface ExtractionResult {
  ok: boolean;
  reason?: string;
  pages: PageText[];
  chars: number;
}

const MIN_CHARS = 40; // below this we assume no usable text layer

/** Stage 1 (deterministic): pull the text layer out of a PDF with PDF.js. */
export async function extractPdf(bytes: Uint8Array): Promise<ExtractionResult> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  let doc;
  try {
    doc = await pdfjs.getDocument({ data: bytes, isEvalSupported: false, disableFontFace: true, verbosity: 0 }).promise;
  } catch (e) {
    return { ok: false, reason: `PDF could not be opened (${(e as Error).message}). The file may be corrupted or not a PDF.`, pages: [], chars: 0 };
  }
  const pages: PageText[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    // Rebuild lines using the y coordinate so tables/notes stay readable.
    const rows = new Map<number, { x: number; s: string }[]>();
    for (const item of content.items as { str: string; transform: number[] }[]) {
      if (!item.str?.trim()) continue;
      const y = Math.round(item.transform[5]);
      if (!rows.has(y)) rows.set(y, []);
      rows.get(y)!.push({ x: item.transform[4], s: item.str });
    }
    const text = [...rows.entries()]
      .sort((a, b) => b[0] - a[0])
      .map(([, parts]) => parts.sort((a, b) => a.x - b.x).map(p => p.s).join(" "))
      .join("\n");
    pages.push({ page: i, text });
  }
  const chars = pages.reduce((n, p) => n + p.text.replace(/\s/g, "").length, 0);
  if (chars < MIN_CHARS) {
    return { ok: false, reason: `Only ${chars} characters of text found across ${doc.numPages} page(s). The PDF appears to be a scanned image or drawing without a text layer; OCR is not supported, so no findings were generated.`, pages, chars };
  }
  return { ok: true, pages, chars };
}

export const documentText = (pages: PageText[]) => pages.map(p => `[Page ${p.page}]\n${p.text}`).join("\n\n");
