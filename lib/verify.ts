import type { Finding, Provision } from "./types";
import { findProvision, SUPERSEDED, normalizeSection } from "./retrieve";
import { parseMeasures, looksApproximate, violatesRule, quoteSupport } from "./measure";

/**
 * Stage 5 (deterministic): check each model finding against the document and the corpus.
 * Nothing here calls an LLM, so every decision is reproducible and explainable.
 */
export function verifyFindings(findings: Finding[], docText: string, retrievedIds: string[]) {
  const kept: Finding[] = [];
  const rejected: Finding[] = [];

  for (const f0 of findings) {
    const f: Finding = { ...f0 };
    const checks: { name: string; passed: boolean; detail: string }[] = [];
    let status: "verified" | "downgraded" | "rejected" = "verified";

    // 1. citation exists in the curated corpus (superseded refs are remapped)
    let prov: Provision | null = findProvision(f.code_section);
    const sup = SUPERSEDED.find(s => normalizeSection(s.old) === normalizeSection(f.code_section));
    if (!prov && sup) {
      prov = findProvision(sup.current);
      checks.push({ name: "citation_valid", passed: true, detail: `${f.code_section} is superseded; remapped to ${sup.current}` });
      f.code_section = sup.current;
    } else {
      checks.push({ name: "citation_valid", passed: !!prov, detail: prov ? `${prov.id} found in corpus` : `"${f.code_section ?? "none"}" is not in the curated corpus` });
    }
    if (prov) {
      const inRetrieved = retrievedIds.includes(prov.id);
      checks.push({ name: "citation_was_retrieved", passed: inRetrieved, detail: inRetrieved ? "cited provision was in the retrieved context" : "model cited a provision it was not given (informational)" });
    }

    if (f.type === "missing_information") {
      // Missing info cannot be quoted; only make sure it is not dressed up as a violation.
      f.verification = { status, checks };
      kept.push(f);
      continue;
    }

    // 2. evidence quote really appears in the document
    const support = quoteSupport(f.evidence_quote || "", docText);
    const evidenceOk = support >= 0.9;
    checks.push({ name: "evidence_in_document", passed: evidenceOk, detail: `${Math.round(support * 100)}% of quote tokens found in extracted text` });
    if (!evidenceOk) status = "rejected";

    if (f.type === "violation" && status !== "rejected") {
      // 3. no supporting provision -> cannot assert a violation
      if (!prov) status = "downgraded";

      // 4. approximate / nominal values cannot support a definite violation
      if (looksApproximate(f.evidence_quote) || looksApproximate(f.observed || "")) {
        checks.push({ name: "value_is_definite", passed: false, detail: "evidence uses approximate/nominal/TBV language" });
        status = "downgraded";
      }

      // 5. re-check the number against the machine-readable rule
      if (prov?.rule && status === "verified") {
        const unit = prov.rule.unit === "%" ? "%" : prov.rule.unit === "in" ? "in" : "raw";
        const measures = parseMeasures(f.evidence_quote).filter(m => m.unit === unit || m.unit === "raw");
        const v = typeof f.observed_value === "number" ? f.observed_value : null;
        const matching = v !== null ? measures.find(m => Math.abs(m.value - v) < 0.06) : measures.length === 1 ? measures[0] : undefined;
        if (!matching) {
          checks.push({ name: "value_in_evidence", passed: false, detail: `observed_value ${v ?? "n/a"} not found among measurements in quote [${measures.map(m => m.source.trim()).join(", ")}]` });
          status = "downgraded";
        } else {
          checks.push({ name: "value_in_evidence", passed: true, detail: `${matching.source.trim()} = ${matching.value}${unit === "raw" ? "" : unit}` });
          const fails = violatesRule(prov.rule, matching.value);
          checks.push({ name: "rule_recheck", passed: fails, detail: fails ? `${matching.value} fails ${prov.rule.op} rule of ${prov.id}` : `${matching.value} actually complies with ${prov.id} (${prov.rule.op} ${prov.rule.value ?? `${prov.rule.min}-${prov.rule.max}`}) - false positive` });
          if (!fails) status = "rejected";
        }
      }
    }

    if (status === "downgraded" && f.type === "violation") {
      f.type = "needs_clarification";
      f.explanation = `[Downgraded by verifier] ${f.explanation}`;
    }
    f.verification = { status, checks };
    (status === "rejected" ? rejected : kept).push(f);
  }
  return { kept, rejected };
}
