// Tests for the parts of Structure that do not call an LLM. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { extractPdf, documentText } from "../lib/extract";
import { bm25, referencedSections } from "../lib/retrieve";
import { parseMeasures, quoteSupport } from "../lib/measure";
import { verifyFindings } from "../lib/verify";
import { parseJsonLoose } from "../lib/llm";
import { scoreCase } from "../eval/score";
import type { Finding, Report } from "../lib/types";

const pdf = (f: string) => new Uint8Array(fs.readFileSync(path.join("eval", "pdfs", f)));
const cases = JSON.parse(fs.readFileSync("eval/cases.json", "utf8"));

test("extraction: every text PDF yields its key values; scanned PDF fails cleanly", async () => {
  for (const c of [...cases.baseline, ...cases.bonus]) {
    const r = await extractPdf(pdf(c.file));
    if (c.scanned) {
      assert.equal(r.ok, false, c.id);
      assert.match(r.reason!, /no text layer|scanned/i);
    } else {
      assert.equal(r.ok, true, c.id);
      const t = documentText(r.pages);
      for (const line of c.pages[0].filter((l: string) => l.trim())) assert.ok(quoteSupport(line, t) === 1, `${c.id} missing line: ${line}`);
    }
  }
});

test("extraction: corrupted bytes are reported, not thrown", async () => {
  const bytes = pdf("C2_door_too_narrow.pdf").slice(0, 300);
  const r = await extractPdf(bytes);
  assert.equal(r.ok, false);
  assert.match(r.reason!, /could not be opened|text layer/i);
});

test("retrieval: element queries hit the right provision in top 4", () => {
  const expectTop: [string, string][] = [
    ["Restroom door D-2 clear opening", "CBC 11B-404.2.3"],
    ["Entry ramp running slope", "CBC 11B-405.2"],
    ["Ramp clear width", "CBC 11B-405.5"],
    ["Handrail top of gripping surface height", "CBC 11B-505.4"],
    ["Water closet centerline from side wall", "CBC 11B-604.2"],
    ["Lavatory rim height", "CBC 11B-606.3"],
    ["Interior stair riser height dwelling", "CRC R311.7.5.1"],
    ["Deck guard height residential", "CRC R312.1.2"],
  ];
  for (const [q, id] of expectTop) {
    const ids = bm25(q, 4).map(h => h.provision.id);
    assert.ok(ids.includes(id), `${q} -> ${ids.join(", ")}`);
  }
});

test("retrieval: superseded references in the document map to current sections", () => {
  const refs = referencedSections("Ramp complies with CBC 1133B.5.3. Door per CBC 1133B.2.3.");
  assert.deepEqual(refs.map(r => r.current), ["CBC 11B-405.2", "CBC 11B-404.2.3"]);
});

test("measures: feet-inches, fractions, slopes", () => {
  const m = (s: string) => parseMeasures(s).map(x => [x.value, x.unit]);
  assert.deepEqual(m(`2'-8" nominal`)[0], [32, "in"]);
  assert.deepEqual(m(`treads 10 1/2" deep`)[0], [10.5, "in"]);
  assert.deepEqual(m("running slope 1:10")[0], [10, "%"]);
  assert.deepEqual(m("running slope 1:12")[0], [8.33, "%"]);
});

const doc = `D-2 Restroom door: 30" clear opening, lever hardware at 38" AFF\nLavatory rim height 34" AFF\nExisting entry door to remain: approx. 31" clear (verify in field).`;
const f = (o: Partial<Finding>): Finding => ({ type: "violation", element: "x", code_section: null, requirement: "", observed: "", evidence_quote: "", explanation: "", ...o });

test("verifier: keeps a real violation", () => {
  const { kept } = verifyFindings([f({ code_section: "CBC 11B-404.2.3", observed_value: 30, evidence_quote: `D-2 Restroom door: 30" clear opening` })], doc, ["CBC 11B-404.2.3"]);
  assert.equal(kept[0].verification!.status, "verified");
});

test("verifier: rejects a boundary value that actually complies (false positive)", () => {
  const { rejected } = verifyFindings([f({ code_section: "CBC 11B-606.3", observed_value: 34, evidence_quote: `Lavatory rim height 34" AFF` })], doc, []);
  assert.equal(rejected.length, 1);
  assert.ok(rejected[0].verification!.checks.some(c => c.name === "rule_recheck" && /false positive/.test(c.detail)));
});

test("verifier: rejects a quote that is not in the document (fabricated evidence)", () => {
  const { rejected } = verifyFindings([f({ code_section: "CBC 11B-404.2.3", observed_value: 28, evidence_quote: `Office door: 28" clear opening` })], doc, []);
  assert.equal(rejected.length, 1);
});

test("verifier: downgrades violations based on approximate values", () => {
  const { kept } = verifyFindings([f({ code_section: "CBC 11B-404.2.3", observed_value: 31, evidence_quote: `Existing entry door to remain: approx. 31" clear` })], doc, []);
  assert.equal(kept[0].type, "needs_clarification");
});

test("verifier: remaps superseded citations", () => {
  const { kept } = verifyFindings([f({ code_section: "CBC 1133B.2.3", observed_value: 30, evidence_quote: `D-2 Restroom door: 30" clear opening` })], doc, []);
  assert.equal(kept[0].code_section, "CBC 11B-404.2.3");
});

test("llm json parsing tolerates think blocks and fences", () => {
  assert.deepEqual(parseJsonLoose('<think>hmm</think>\n```json\n{"a":1}\n```'), { a: 1 });
});

test("scorer: pre-registered expectations", () => {
  const c2 = cases.baseline.find((c: any) => c.id === "C2");
  const rep = (findings: Partial<Finding>[]): Report => ({ run_id: "t", status: "ok", compliance_score: 80, findings: findings.map(x => f(x)), rejected_findings: [], config: { rag: "on", verify: "off", promptVersion: "v1", topK: 4 }, model: "t" });
  assert.equal(scoreCase(c2, rep([{ code_section: "CBC 11B-404.2.3" }])).pass, true);
  assert.equal(scoreCase(c2, rep([{ code_section: "CBC 11B-404.2.3" }, { code_section: "CBC 11B-606.3" }])).pass, false);
  assert.equal(scoreCase(c2, rep([])).pass, false);
});
