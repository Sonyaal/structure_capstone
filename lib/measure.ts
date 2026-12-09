// Deterministic measurement parsing used by the verifier (no LLM involved).

const FRACTION = (s: string) => {
  const m = s.match(/(\d+)\s*\/\s*(\d+)/);
  return m ? Number(m[1]) / Number(m[2]) : 0;
};

/** All numeric measurements in a snippet, normalised to inches or percent. */
export function parseMeasures(text: string): { value: number; unit: "in" | "%" | "raw"; source: string }[] {
  const out: { value: number; unit: "in" | "%" | "raw"; source: string }[] = [];
  const t = text.replace(/[”″]/g, '"').replace(/[’′]/g, "'");
  let rest = t;

  // feet-inches: 2'-8", 2' 8 1/2", 7'-0"
  for (const m of t.matchAll(/(\d+)\s*'\s*-?\s*(\d+)?(?:\s+(\d+\s*\/\s*\d+))?\s*"?/g)) {
    const inches = Number(m[1]) * 12 + (m[2] ? Number(m[2]) : 0) + (m[3] ? FRACTION(m[3]) : 0);
    out.push({ value: Number(inches.toFixed(3)), unit: "in", source: m[0] });
    rest = rest.replace(m[0], " ");
  }
  // slope ratios 1:12 -> 8.33 %
  for (const m of rest.matchAll(/\b1\s*:\s*(\d+(?:\.\d+)?)\b/g)) {
    out.push({ value: Number((100 / Number(m[1])).toFixed(2)), unit: "%", source: m[0] });
    rest = rest.replace(m[0], " ");
  }
  // percentages
  for (const m of rest.matchAll(/(\d+(?:\.\d+)?)\s*%/g)) {
    out.push({ value: Number(m[1]), unit: "%", source: m[0] });
    rest = rest.replace(m[0], " ");
  }
  // inches with optional fraction: 32", 33 1/2 in, 34 inches
  for (const m of rest.matchAll(/(\d+(?:\.\d+)?)(?:\s+(\d+\s*\/\s*\d+))?\s*(?:"|in\b|inch(?:es)?\b)/gi)) {
    out.push({ value: Number(m[1]) + (m[2] ? FRACTION(m[2]) : 0), unit: "in", source: m[0] });
    rest = rest.replace(m[0], " ");
  }
  // bare numbers last (e.g. "5 lbf", "5.7 sq ft")
  for (const m of rest.matchAll(/(\d+(?:\.\d+)?)/g)) out.push({ value: Number(m[1]), unit: "raw", source: m[0] });
  return out;
}

const APPROX = /\b(approx\.?|approximately|about|nominal|nom\.|\+\/-|±|to be verified|tbv|verify in field|v\.?i\.?f\.?|tbd|varies)\b/i;
export const looksApproximate = (s: string) => APPROX.test(s);

/** True if the value violates the rule. */
export function violatesRule(rule: { op: string; value?: number; min?: number; max?: number }, v: number) {
  const eps = 0.01;
  if (rule.op === "min") return v < (rule.value ?? 0) - eps;
  if (rule.op === "max") return v > (rule.value ?? 0) + eps;
  if (rule.op === "range") return v < (rule.min ?? -Infinity) - eps || v > (rule.max ?? Infinity) + eps;
  return false;
}

/** Normalise whitespace/quotes so "evidence appears in document" is not defeated by line breaks. */
export const norm = (s: string) =>
  s.toLowerCase().replace(/[”″“]/g, '"').replace(/[’′‘]/g, "'").replace(/\s+/g, " ").trim();

/** Share of the quote's tokens that appear in order-insensitive form in the document (0..1). */
export function quoteSupport(quote: string, doc: string): number {
  const q = norm(quote);
  const d = norm(doc);
  if (!q) return 0;
  if (d.includes(q)) return 1;
  const qt = q.split(" ").filter(Boolean);
  const dt = new Set(d.split(" "));
  return qt.filter(t => dt.has(t)).length / qt.length;
}
