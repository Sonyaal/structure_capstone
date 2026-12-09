// Orchestration / loop-behaviour tests using a STUB OpenAI-compatible server.
// The stub returns canned JSON; this checks wiring, stop rules and retries only.
// It says nothing about model quality - that is what `npm run eval` measures.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

let server: http.Server;
let script: { status: number; body: string }[] = [];
let calls = 0;

before(async () => {
  server = http.createServer((req, res) => {
    let b = ""; req.on("data", d => (b += d)); req.on("end", () => {
      calls++;
      const next = script.shift() ?? { status: 500, body: "no scripted response" };
      res.writeHead(next.status, { "content-type": "application/json" }); res.end(next.body);
    });
  });
  await new Promise<void>(r => server.listen(0, r));
  process.env.LLM_BASE_URL = `http://127.0.0.1:${(server.address() as any).port}/v1`;
  process.env.LLM_MODEL = "stub";
  process.env.STRUCTURE_RUNS_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "runs-"));
});
after(() => server.close());

const reply = (obj: unknown) => ({ status: 200, body: JSON.stringify({ choices: [{ message: { content: typeof obj === "string" ? obj : JSON.stringify(obj) } }] }) });
const pdf = (f: string) => new Uint8Array(fs.readFileSync(path.join("eval", "pdfs", f)));
const cfg = { rag: "on" as const, verify: "on" as const, promptVersion: "v1", topK: 4 };

test("scanned PDF stops before any LLM call", async () => {
  const { runPipeline } = await import("../lib/pipeline");
  calls = 0;
  const { report, trace } = await runPipeline(pdf("C7_scanned_no_text.pdf"), "C7", cfg, "t");
  assert.equal(report.status, "extraction_failed");
  assert.equal(calls, 0);
  assert.equal(trace.llm_calls.length, 0);
  assert.ok(fs.existsSync(path.join(process.env.STRUCTURE_RUNS_DIR!, `${trace.run_id}.json`)));
});

test("non-permit classification stops after the facts stage", async () => {
  const { runPipeline } = await import("../lib/pipeline");
  script = [reply({ document_type: "lease", is_permit_document: false, facts: [] })];
  const { report, trace } = await runPipeline(pdf("B2_not_a_permit.pdf"), "B2", cfg, "t");
  assert.equal(report.status, "not_permit");
  assert.equal(trace.llm_calls.length, 1);
});

test("429 is retried, invalid JSON gets one corrective retry, verifier runs", async () => {
  const { runPipeline } = await import("../lib/pipeline");
  script = [
    { status: 429, body: "rate limited" },
    reply({ document_type: "TI", is_permit_document: true, facts: [{ element: "Restroom door D-2", attribute: "clear opening", value_text: '30"', quote: 'D-2 Restroom door: 30" clear opening', certainty: "stated" }] }),
    reply("not json at all"),
    reply({ findings: [
      { type: "violation", element: "D-2", code_section: "CBC 11B-404.2.3", requirement: "32 in min", observed: '30"', observed_value: 30, observed_unit: "in", evidence_quote: 'D-2 Restroom door: 30" clear opening', explanation: "too narrow" },
      { type: "violation", element: "Lavatory", code_section: "CBC 11B-606.3", requirement: "34 max", observed: '34"', observed_value: 34, observed_unit: "in", evidence_quote: 'Lavatory rim 34" AFF', explanation: "stub false positive" },
    ] }),
  ];
  const { report, trace } = await runPipeline(pdf("C2_door_too_narrow.pdf"), "C2", cfg, "t");
  assert.equal(report.status, "ok");
  assert.deepEqual(trace.llm_calls.map(c => c.parsed_ok), [false, true, false, true]);
  assert.equal(report.findings.length, 1);
  assert.equal(report.rejected_findings.length, 1);
  assert.equal(report.compliance_score, 80);
  assert.ok(trace.stages.some(s => s.name === "3_retrieve" && /11B-404\.2\.3/.test(s.summary)));
});
