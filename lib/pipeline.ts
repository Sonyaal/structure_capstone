import { extractPdf, documentText } from "./extract";
import { bm25, referencedSections, findProvision } from "./retrieve";
import { chatJson } from "./llm";
import { getPrompts } from "./prompts";
import { verifyFindings } from "./verify";
import { Trace } from "./trace";
import { llmEnv, defaultConfig } from "./config";
import type { ExtractedFact, Finding, PipelineConfig, Provision, Report } from "./types";

const MAX_DOC_CHARS = 14000;

export function complianceScore(findings: Finding[]) {
  const v = findings.filter(f => f.type === "violation").length;
  const other = findings.length - v;
  return Math.max(0, 100 - 20 * v - 5 * other);
}

/**
 * Orchestrated workflow:
 *  1 extract (PDF.js, deterministic) -> stop if no text layer
 *  2 facts (LLM) -> stop if not a permit document
 *  3 retrieve (BM25 over curated code corpus)        [rag=on]
 *  4 analyze (LLM, grounded in retrieved provisions)
 *  5 verify (deterministic evidence + rule checks)   [verify=on]
 *  6 report
 */
export async function runPipeline(bytes: Uint8Array, filename: string, cfg: PipelineConfig = defaultConfig(), tracePrefix = "run") {
  const trace = new Trace(tracePrefix);
  const model = llmEnv().model;
  trace.meta = { filename, bytes: bytes.length, config: cfg, model, base_url: llmEnv().baseUrl };
  const finish = (r: Omit<Report, "run_id" | "config" | "model">) => {
    const report: Report = { run_id: trace.run_id, config: cfg, model, ...r };
    trace.final = report;
    trace.save();
    return { report, trace };
  };

  // 1. Extraction
  const ex = await trace.stage("1_extract", () => extractPdf(bytes), o => (o.ok ? `${o.pages.length} page(s), ${o.chars} chars` : `FAILED: ${o.reason}`));
  if (!ex.ok) return finish({ status: "extraction_failed", message: ex.reason, compliance_score: null, findings: [], rejected_findings: [] });
  const text = documentText(ex.pages).slice(0, MAX_DOC_CHARS);
  const prompts = getPrompts(cfg.promptVersion);

  try {
    // 2. Fact extraction
    const facts = await trace.stage("2_facts", () =>
      chatJson<{ document_type?: string; is_permit_document?: boolean; facts?: ExtractedFact[] }>("facts", [
        { role: "system", content: prompts.facts },
        { role: "user", content: `<document>\n${text}\n</document>` },
      ], trace), o => `${o.facts?.length ?? 0} facts; permit=${o.is_permit_document}; type=${o.document_type}`);

    if (facts.is_permit_document === false) {
      return finish({ status: "not_permit", document_type: facts.document_type, message: "This does not appear to be a building permit or construction document, so no compliance review was performed.", compliance_score: null, findings: [], rejected_findings: [] });
    }

    // 3. Retrieval
    let provisions: (Provision & { retrieval_score?: number; retrieved_for?: string })[] = [];
    if (cfg.rag === "on") {
      provisions = await trace.stage("3_retrieve", async () => {
        const byId = new Map<string, Provision & { retrieval_score: number; retrieved_for: string }>();
        for (const fact of facts.facts ?? []) {
          const q = `${fact.element} ${fact.attribute}`;
          for (const hit of bm25(q, cfg.topK)) {
            const prev = byId.get(hit.provision.id);
            if (!prev || prev.retrieval_score < hit.score) byId.set(hit.provision.id, { ...hit.provision, retrieval_score: hit.score, retrieved_for: q });
          }
        }
        for (const ref of referencedSections(text)) {
          const p = ref.current ? findProvision(ref.current) : null;
          if (p && !byId.has(p.id)) byId.set(p.id, { ...p, retrieval_score: 99, retrieved_for: `document reference ${ref.ref}${ref.superseded ? " (superseded)" : ""}` });
        }
        const sorted = [...byId.values()].sort((a, b) => b.retrieval_score - a.retrieval_score);
        // perquery: keep every provision that ranked in any query's top-k (no global cap)
        // capped (default): dedup + slice to 14
        return cfg.merge === "perquery" ? sorted : sorted.slice(0, 14);
      }, o => `${o.length} provisions: ${o.map(p => p.id).join(", ")}`);
    }

    const refs = referencedSections(text).filter(r => r.superseded);
    const provisionBlock = cfg.rag === "on"
      ? provisions.map(p => `- ${p.id} | ${p.title}: ${p.summary}`).join("\n") +
        (refs.length ? `\n\nNote: the document cites superseded sections: ${refs.map(r => `${r.ref} -> now ${r.current}`).join("; ")}.` : "")
      : "(retrieval disabled - rely on your own knowledge of the California Building Code)";

    // 4. Analysis
    const analysis = await trace.stage("4_analyze", () =>
      chatJson<{ findings?: Finding[] }>("analyze", [
        { role: "system", content: prompts.analyze },
        { role: "user", content: `<facts>\n${JSON.stringify(facts.facts ?? [], null, 1)}\n</facts>\n\n<provisions>\n${provisionBlock}\n</provisions>\n\n<document>\n${text}\n</document>` },
      ], trace), o => `${o.findings?.length ?? 0} raw findings`);
    const raw = (analysis.findings ?? []).filter(f => f && f.type);

    // 5. Verification
    let kept = raw.map(f => ({ ...f, verification: { status: "not_run" as const, checks: [] } }));
    let rejected: Finding[] = [];
    if (cfg.verify === "on") {
      const v = await trace.stage("5_verify", async () => verifyFindings(raw, text, provisions.map(p => p.id)), o => `kept ${o.kept.length}, rejected ${o.rejected.length}`);
      kept = v.kept as typeof kept;
      rejected = v.rejected;
    }

    // 6. Report
    return finish({ status: "ok", document_type: facts.document_type, compliance_score: complianceScore(kept), findings: kept, rejected_findings: rejected });
  } catch (e) {
    return finish({ status: "llm_error", message: (e as Error).message, compliance_score: null, findings: [], rejected_findings: [] });
  }
}
