import corpus from "../data/codes/provisions.json";
import type { Provision } from "./types";

export const PROVISIONS = corpus.provisions as Provision[];
export const SUPERSEDED = corpus.superseded_references as { old: string; current: string; note: string }[];

const STOP = new Set("the a an of to and or in on for with at by is are be from as per shall must min max minimum maximum".split(" "));
export const tokenize = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9.\-\s]/g, " ").split(/\s+/).map(t => t.replace(/^[.\-]+|[.\-]+$/g, "")).filter(t => t && !STOP.has(t));

const docTokens = PROVISIONS.map(p => tokenize(`${p.id} ${p.title} ${p.title} ${p.keywords.join(" ")} ${p.keywords.join(" ")} ${p.summary}`));
const avgLen = docTokens.reduce((n, d) => n + d.length, 0) / docTokens.length;
const df = new Map<string, number>();
docTokens.forEach(d => new Set(d).forEach(t => df.set(t, (df.get(t) || 0) + 1)));

/** Stage 3: BM25 keyword retrieval over the curated provision corpus. */
export function bm25(query: string, k = 4): { provision: Provision; score: number }[] {
  const q = tokenize(query);
  const N = PROVISIONS.length, k1 = 1.4, b = 0.75;
  const scored = docTokens.map((d, i) => {
    let s = 0;
    for (const t of q) {
      const f = d.filter(x => x === t).length;
      if (!f) continue;
      const idf = Math.log(1 + (N - (df.get(t) || 0) + 0.5) / ((df.get(t) || 0) + 0.5));
      s += idf * (f * (k1 + 1)) / (f + k1 * (1 - b + b * d.length / avgLen));
    }
    return { provision: PROVISIONS[i], score: Number(s.toFixed(3)) };
  });
  return scored.filter(x => x.score > 0).sort((a, b) => b.score - a.score).slice(0, k);
}

export const normalizeSection = (s: string | null | undefined) =>
  (s || "").toUpperCase().replace(/^(CBC|CRC|CA|CALIFORNIA BUILDING CODE|SECTION|SEC\.?)\s*/g, "").replace(/\s+/g, "").replace(/^§/, "");

export const findProvision = (section: string | null | undefined) =>
  PROVISIONS.find(p => normalizeSection(p.id) === normalizeSection(section)) || null;

/** Code references written in the document itself (e.g. "CBC 1133B.2.3"), mapped to current sections when superseded. */
export function referencedSections(text: string) {
  const found = new Set<string>();
  for (const m of text.matchAll(/\b(11B-\d{3}(?:\.\d+)*|1\d{3}B(?:\.\d+)+|1\d{3}\.\d+(?:\.\d+)*|R\d{3}(?:\.\d+)+)\b/g)) found.add(m[1]);
  return [...found].map(ref => {
    const sup = SUPERSEDED.find(s => normalizeSection(s.old) === normalizeSection(ref));
    return { ref, current: sup ? sup.current : findProvision(ref)?.id || null, superseded: !!sup, note: sup?.note };
  });
}
