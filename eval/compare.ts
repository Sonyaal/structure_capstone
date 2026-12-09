/**
 * Builds the memo's comparison table from saved results.
 *   npm run compare -- baseline exp1 exp2
 * Cases a later experiment did not rerun show "Not retested".
 */
import fs from "node:fs";
import path from "node:path";

const root = path.dirname(new URL(import.meta.url).pathname);
const labels = process.argv.slice(2);
if (!labels.length) { console.error("usage: npm run compare -- baseline exp1 exp2"); process.exit(1); }
const runs = labels.map(l => JSON.parse(fs.readFileSync(path.join(root, "results", `${l}.json`), "utf8")));
const base = runs[0];

const cell = (run: any, id: string) => {
  const r = run.results.find((x: any) => x.case.id === id);
  if (!r) return "Not retested";
  const v = [...r.score.tp, ...r.score.fp];
  return `${r.score.pass ? "PASS" : "FAIL"} (${r.score.status}${v.length ? `; ${v.length} viol.` : ""}${r.score.fp.length ? `, ${r.score.fp.length} FP` : ""})`;
};

const lines = [
  `| Test case | Expected behavior | ${labels.map(l => l).join(" | ")} |`,
  `|---|---|${labels.map(() => "---").join("|")}|`,
  ...base.results.map((r: any) => `| ${r.case.id} ${r.case.title} | ${r.case.success_criteria.replace(/\|/g, "/")} | ${runs.map(run => cell(run, r.case.id)).join(" | ")} |`),
  `| **Aggregate** | pass / precision / recall / FP | ${runs.map(run => `${run.aggregate.passed}/${run.aggregate.total}, P=${run.aggregate.precision ?? "n/a"}, R=${run.aggregate.recall ?? "n/a"}, FP=${run.aggregate.false_positives}`).join(" | ")} |`,
  "",
  ...runs.map(run => `- **${run.label}**: model \`${run.model}\`, rag=${run.config.rag}, verify=${run.config.verify}, prompt=${run.config.promptVersion}, ran ${run.ran_at}`),
];
const out = lines.join("\n");
fs.writeFileSync(path.join(root, "results", `compare-${labels.join("-")}.md`), out);
console.log(out);
