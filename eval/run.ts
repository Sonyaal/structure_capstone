/**
 * Eval runner.  Examples:
 *   npm run eval -- --label baseline
 *   npm run eval -- --label exp1 --verify on
 *   npm run eval -- --label exp1 --cases C1,C4,C8
 *   npm run eval -- --label bonus --set bonus
 * Writes eval/results/<label>.json and eval/results/<label>.md. Traces go to runs/.
 */
import fs from "node:fs";
import path from "node:path";
import { runPipeline } from "../lib/pipeline";
import { defaultConfig, llmEnv } from "../lib/config";
import { scoreCase, aggregate, type CaseDef } from "./score";
import type { PipelineConfig } from "../lib/types";

const args = Object.fromEntries(process.argv.slice(2).join(" ").split("--").filter(Boolean).map(s => { const [k, ...v] = s.trim().split(/\s+/); return [k, v.join(" ") || "true"]; }));
const label = args.label || `run-${Date.now()}`;
const root = path.dirname(new URL(import.meta.url).pathname);
const all = JSON.parse(fs.readFileSync(path.join(root, "cases.json"), "utf8"));
let cases: (CaseDef & { file: string })[] = all[args.set || "baseline"];
if (args.cases) { const want = args.cases.split(","); cases = cases.filter(c => want.includes(c.id)); }

const cfg: PipelineConfig = { ...defaultConfig(), ...(args.rag ? { rag: args.rag as "on" | "off" } : {}), ...(args.verify ? { verify: args.verify as "on" | "off" } : {}), ...(args.prompt ? { promptVersion: args.prompt } : {}) };

const results = [];
for (const c of cases) {
  const bytes = new Uint8Array(fs.readFileSync(path.join(root, "pdfs", c.file)));
  process.stdout.write(`${c.id} ${c.title} ... `);
  const t0 = Date.now();
  const { report } = await runPipeline(bytes, c.file, cfg, `${label}-${c.id}`);
  const s = scoreCase(c, report);
  console.log(`${s.pass ? "PASS" : "FAIL"} (${((Date.now() - t0) / 1000).toFixed(1)}s) ${s.reasons.join("; ")}`);
  results.push({ case: { id: c.id, category: c.category, title: c.title, success_criteria: c.success_criteria, expected: c.expected }, score: s, report });
}

const agg = aggregate(results.map(r => r.score));
const out = { label, ran_at: new Date().toISOString(), model: llmEnv().model, base_url: llmEnv().baseUrl, config: cfg, aggregate: agg, results };
fs.mkdirSync(path.join(root, "results"), { recursive: true });
fs.writeFileSync(path.join(root, "results", `${label}.json`), JSON.stringify(out, null, 2));

const md = [
  `# Eval: ${label}`,
  `Model: \`${out.model}\` | rag=${cfg.rag} verify=${cfg.verify} prompt=${cfg.promptVersion} | ${out.ran_at}`,
  "",
  `**${agg.passed}/${agg.total} passed** | precision ${agg.precision ?? "n/a"} | recall ${agg.recall ?? "n/a"} | false positives ${agg.false_positives} | invalid citations ${agg.invalid_citations}`,
  "",
  "| Case | Category | Expected | Actual status | Violations reported | Score | Result | Why | Trace |",
  "|---|---|---|---|---|---|---|---|---|",
  ...results.map(r => `| ${r.case.id} ${r.case.title} | ${r.case.category} | ${r.case.success_criteria.replace(/\|/g, "/")} | ${r.score.status} | ${[...r.score.tp, ...r.score.fp].join(", ") || "none"} | ${r.score.score ?? "-"} | ${r.score.pass ? "PASS" : "FAIL"} | ${r.score.reasons.join("; ") || "-"} | ${r.score.run_id} |`),
].join("\n");
fs.writeFileSync(path.join(root, "results", `${label}.md`), md);
console.log(`\n${agg.passed}/${agg.total} passed. precision=${agg.precision} recall=${agg.recall} FP=${agg.false_positives}\nSaved eval/results/${label}.json and .md`);
