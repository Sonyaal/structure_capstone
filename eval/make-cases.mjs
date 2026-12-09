// Generates the test PDFs from eval/cases.json (run: npm run cases)
import fs from "node:fs";
import path from "node:path";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

const root = path.dirname(new URL(import.meta.url).pathname);
const args = process.argv.slice(2);
const setArg = args[args.indexOf("--set") + 1]; // optional: only generate one set
const all = JSON.parse(fs.readFileSync(path.join(root, "cases.json"), "utf8"));
const sets = Object.entries(all).filter(([k]) => !k.startsWith("_")).map(([, v]) => v);
const cases = setArg ? (all[setArg] ?? []) : sets.flat();
const outDirs = [path.join(root, "pdfs"), path.join(root, "..", "public", "samples")];
outDirs.forEach(d => fs.mkdirSync(d, { recursive: true }));

async function textPdf(pages) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  for (const lines of pages) {
    const page = doc.addPage([792, 612]); // landscape letter, like a drawing sheet
    page.drawRectangle({ x: 18, y: 18, width: 756, height: 576, borderColor: rgb(0, 0, 0), borderWidth: 1.5 });
    page.drawRectangle({ x: 610, y: 18, width: 164, height: 60, borderColor: rgb(0, 0, 0), borderWidth: 1 });
    page.drawText("TITLE BLOCK", { x: 620, y: 60, size: 8, font: bold });
    let y = 560;
    lines.forEach((line, i) => {
      page.drawText(line, { x: 36, y, size: i === 0 ? 12 : 10, font: i === 0 ? bold : font });
      y -= i === 0 ? 22 : 16;
    });
  }
  return doc.save();
}

async function scannedPdf() {
  // Simulates a scanned drawing: only vector strokes, no text layer at all.
  const doc = await PDFDocument.create();
  const page = doc.addPage([792, 612]);
  page.drawRectangle({ x: 18, y: 18, width: 756, height: 576, borderColor: rgb(0, 0, 0), borderWidth: 1.5 });
  for (let i = 0; i < 12; i++) page.drawLine({ start: { x: 80 + i * 50, y: 120 }, end: { x: 80 + i * 50, y: 480 }, thickness: 1 });
  page.drawRectangle({ x: 120, y: 200, width: 300, height: 180, borderColor: rgb(0.2, 0.2, 0.2), borderWidth: 3 });
  page.drawCircle({ x: 520, y: 300, size: 40, borderColor: rgb(0, 0, 0), borderWidth: 1 });
  return doc.save();
}

for (const c of cases) {
  const bytes = c.scanned ? await scannedPdf() : await textPdf(c.pages);
  for (const d of outDirs) fs.writeFileSync(path.join(d, c.file), bytes);
  console.log("wrote", c.file);
}
