"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import cases from "../eval/cases.json";
import { PROMPTS } from "../lib/prompts";
import type { Finding, Report } from "../lib/types";

// Provisions are added by route.ts (not part of lib/types Report)
type AnalysisResult = Report & { provisions?: { id: string; title: string }[] };

const SAMPLES = [...cases.baseline, ...cases.bonus, ...(cases as any).hard ?? []].map(
  (c: { id: string; title: string; file: string }) => ({ id: c.id, title: c.title, file: c.file })
);

const TYPE_ORDER: Record<string, number> = { violation: 0, needs_clarification: 1, missing_information: 2 };
const TYPE_STYLE: Record<string, string> = {
  violation: "bg-red-50 border-red-300 text-red-900",
  needs_clarification: "bg-amber-50 border-amber-300 text-amber-900",
  missing_information: "bg-sky-50 border-sky-300 text-sky-900",
};
const TYPE_LABEL: Record<string, string> = {
  violation: "Violation",
  needs_clarification: "Needs clarification",
  missing_information: "Missing information",
};
const TYPE_BADGE: Record<string, string> = {
  violation: "bg-red-100 text-red-800 border border-red-300",
  needs_clarification: "bg-amber-100 text-amber-800 border border-amber-300",
  missing_information: "bg-sky-100 text-sky-800 border border-sky-300",
};

const STATUS_HELP: Record<string, { heading: string; tip: string }> = {
  extraction_failed: {
    heading: "Could not read this PDF",
    tip: "This file appears to be a scanned image with no text layer. Re-export it from your CAD or design tool as a text-based PDF.",
  },
  not_permit: {
    heading: "Not a permit document",
    tip: "Upload a permit set or construction document — floor plan, accessibility plan, or site plan.",
  },
  llm_error: {
    heading: "AI model error",
    tip: "The model returned an unexpected response. Check that your API key is configured and try again.",
  },
};

const PIPELINE_STAGES = ["Extract", "Facts", "Retrieve", "Analyze", "Verify", "Report"];
// Approximate delays (ms) to advance to the next stage label while waiting
const STAGE_ADVANCE_MS = [1200, 4500, 5800, 10500, 13000];

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [rag, setRag] = useState("on");
  const [verify, setVerify] = useState("off");
  const [prompt, setPrompt] = useState("v1");
  const [busy, setBusy] = useState(false);
  const [activeStage, setActiveStage] = useState(-1);
  const [report, setReport] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!busy) { setActiveStage(-1); return; }
    setActiveStage(0);
    const timers = STAGE_ADVANCE_MS.map((ms, i) => setTimeout(() => setActiveStage(i + 1), ms));
    return () => timers.forEach(clearTimeout);
  }, [busy]);

  async function loadSample(f: string) {
    const res = await fetch(`/samples/${f}`);
    const blob = await res.blob();
    setFile(new File([blob], f, { type: "application/pdf" }));
    setReport(null);
  }

  async function submit() {
    if (!file) return;
    setBusy(true); setError(""); setReport(null);
    const fd = new FormData();
    fd.append("file", file); fd.append("rag", rag); fd.append("verify", verify); fd.append("prompt", prompt);
    try {
      const res = await fetch("/api/analyze", { method: "POST", body: fd });
      const body = await res.json();
      if (!res.ok) setError(body.error || "Request failed"); else setReport(body);
    } catch (e) { setError((e as Error).message); }
    setBusy(false);
  }

  return (
    <div className="space-y-8">
      <section className="rounded-lg border border-stone-300 bg-white p-6">
        <h1 className="text-2xl font-semibold">Pre-check a permit set before you submit it</h1>
        <p className="mt-1 text-sm text-stone-600">Upload a permit PDF. Structure extracts the dimensions, retrieves the matching California code provisions, checks them, and reports issues with quoted evidence.</p>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <label className="block rounded-md border-2 border-dashed border-stone-300 p-5 text-center text-sm hover:border-stone-500 cursor-pointer">
            <input type="file" accept="application/pdf" className="hidden" onChange={e => { setFile(e.target.files?.[0] ?? null); setReport(null); }} />
            {file ? <span className="font-medium">{file.name}</span> : <span className="text-stone-500">Click to choose a PDF</span>}
          </label>
          <div className="text-sm">
            <div className="mb-1 font-medium">Or load a sample document</div>
            <select className="w-full rounded border border-stone-300 p-2" defaultValue="" onChange={e => e.target.value && loadSample(e.target.value)}>
              <option value="">Choose a sample...</option>
              {SAMPLES.map(s => <option key={s.id} value={s.file}>{s.id} — {s.title}</option>)}
            </select>
          </div>
        </div>

        <details className="mt-4 text-sm">
          <summary className="cursor-pointer text-stone-600">Pipeline settings (for experiments)</summary>
          <div className="mt-3 flex flex-wrap gap-6">
            <label>Code retrieval (RAG){" "}
              <select value={rag} onChange={e => setRag(e.target.value)} className="ml-1 rounded border p-1"><option value="on">on</option><option value="off">off</option></select>
            </label>
            <label>Evidence verification{" "}
              <select value={verify} onChange={e => setVerify(e.target.value)} className="ml-1 rounded border p-1"><option value="on">on</option><option value="off">off</option></select>
            </label>
            <label>Prompt version{" "}
              <select value={prompt} onChange={e => setPrompt(e.target.value)} className="ml-1 rounded border p-1">{Object.keys(PROMPTS).map(v => <option key={v}>{v}</option>)}</select>
            </label>
          </div>
        </details>

        <button onClick={submit} disabled={!file || busy} className="mt-5 rounded-md bg-stone-900 px-5 py-2 text-sm font-medium text-white disabled:opacity-40">
          Run compliance review
        </button>

        {busy && <PipelineStepper active={activeStage} />}
        {error && <p className="mt-3 text-sm text-red-700">{error}</p>}
      </section>

      {report && <ReportView r={report} />}
    </div>
  );
}

function PipelineStepper({ active }: { active: number }) {
  return (
    <div className="mt-4 flex flex-wrap items-center gap-y-2 text-xs">
      {PIPELINE_STAGES.map((name, i) => {
        const done = i < active;
        const current = i === active;
        return (
          <span key={name} className="flex items-center">
            {i > 0 && <span className="mx-1.5 text-stone-300">›</span>}
            <span className={`flex items-center gap-1.5 ${done ? "text-stone-400" : current ? "font-semibold text-stone-900" : "text-stone-300"}`}>
              <span className={`inline-block h-2 w-2 rounded-full flex-shrink-0 ${done ? "bg-emerald-500" : current ? "bg-stone-800 animate-pulse" : "border border-stone-300 bg-white"}`} />
              {name}
            </span>
          </span>
        );
      })}
    </div>
  );
}

function ReportView({ r }: { r: AnalysisResult }) {
  const statusHelp = r.status !== "ok" ? STATUS_HELP[r.status] : null;
  const counts = (t: string) => r.findings.filter(f => f.type === t).length;
  const sortedFindings = [...r.findings].sort(
    (a, b) => (TYPE_ORDER[a.type] ?? 9) - (TYPE_ORDER[b.type] ?? 9)
  );

  return (
    <section className="space-y-5">
      {/* Score / status header */}
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-lg border border-stone-300 bg-white p-6">
        <div>
          <div className="text-xs uppercase tracking-wide text-stone-500">{r.document_type || "Result"}</div>
          {r.status === "ok" ? (
            <div className="mt-1 text-4xl font-semibold">{r.compliance_score}<span className="text-lg text-stone-400">/100</span></div>
          ) : statusHelp ? (
            <div className="mt-2">
              <div className="text-xl font-semibold text-amber-800">{statusHelp.heading}</div>
              <p className="mt-1 text-sm text-stone-600">{statusHelp.tip}</p>
            </div>
          ) : (
            <div className="mt-1 text-xl font-semibold text-stone-700">{r.status}</div>
          )}
          {r.message && !statusHelp && <p className="mt-1 max-w-xl text-sm text-stone-600">{r.message}</p>}
        </div>
        {r.status === "ok" && (
          <div className="flex gap-4 text-sm">
            <Stat n={counts("violation")} label="violations" />
            <Stat n={counts("needs_clarification")} label="need clarification" />
            <Stat n={counts("missing_information")} label="missing info" />
          </div>
        )}
        <div className="w-full text-xs text-stone-500">
          model {r.model} | rag={r.config.rag} verify={r.config.verify} prompt={r.config.promptVersion} |{" "}
          <Link className="underline" href={`/runs/${r.run_id}`}>open run trace {r.run_id}</Link>
        </div>
      </div>

      {/* RAG provisions panel */}
      {r.provisions && r.provisions.length > 0 && (
        <ProvisionsPanel provisions={r.provisions} findings={r.findings} />
      )}

      {/* Findings — violations first, then clarifications, then missing */}
      {sortedFindings.map((f, i) => <FindingCard key={i} f={f} />)}
      {r.status === "ok" && !r.findings.length && (
        <p className="rounded-lg border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-900">
          No issues found in the provisions Structure covers. This is not a full plan check.
        </p>
      )}

      {/* Rejected findings */}
      {r.rejected_findings.length > 0 && (
        <details className="rounded-lg border border-stone-300 bg-white p-4 text-sm">
          <summary className="cursor-pointer">{r.rejected_findings.length} model finding(s) removed by evidence verification</summary>
          <div className="mt-3 space-y-3">{r.rejected_findings.map((f, i) => <FindingCard key={i} f={f} muted />)}</div>
        </details>
      )}
    </section>
  );
}

function ProvisionsPanel({ provisions, findings }: { provisions: { id: string; title: string }[]; findings: Finding[] }) {
  const cited = new Set(findings.map(f => f.code_section).filter(Boolean) as string[]);
  return (
    <details className="rounded-lg border border-stone-200 bg-stone-50 p-4 text-sm" open>
      <summary className="cursor-pointer font-medium text-stone-700">
        Code provisions retrieved by RAG ({provisions.length})
        {cited.size > 0 && <span className="ml-2 font-normal text-stone-500">— {cited.size} cited in findings</span>}
      </summary>
      <ul className="mt-3 flex flex-wrap gap-2">
        {provisions.map(p => (
          <li key={p.id} title={p.title}
            className={`rounded px-2 py-1 font-mono text-xs ${cited.has(p.id) ? "bg-stone-800 text-white" : "border border-stone-200 bg-white text-stone-500"}`}>
            {p.id}
            {cited.has(p.id) && <span className="ml-1 text-stone-400">●</span>}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-stone-400">Dark = cited in a finding. Light = retrieved but not cited.</p>
    </details>
  );
}

const Stat = ({ n, label }: { n: number; label: string }) => (
  <div className="text-center"><div className="text-2xl font-semibold">{n}</div><div className="text-stone-500">{label}</div></div>
);

function FindingCard({ f, muted }: { f: Finding; muted?: boolean }) {
  return (
    <div className={`rounded-lg border p-4 text-sm ${muted ? "border-stone-200 bg-stone-50 text-stone-500" : TYPE_STYLE[f.type] || ""}`}>
      {/* Header: type badge + code section pill + element name */}
      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${muted ? "bg-stone-200 text-stone-500" : TYPE_BADGE[f.type] || ""}`}>
          {TYPE_LABEL[f.type] || f.type}
        </span>
        {f.code_section && (
          <span className={`rounded px-2 py-0.5 font-mono text-xs font-medium ${muted ? "bg-stone-100 text-stone-400" : "bg-white/60 border border-current/30"}`}>
            {f.code_section}
          </span>
        )}
        <span className="font-semibold">{f.element}</span>
      </div>

      <p className="mt-2">{f.explanation}</p>

      {/* Evidence quote — visually prominent */}
      {f.evidence_quote && (
        <blockquote className={`mt-3 rounded px-3 py-2 font-mono text-xs leading-relaxed ${muted ? "bg-stone-100" : "bg-black/[0.06]"}`}>
          "{f.evidence_quote}"
        </blockquote>
      )}

      <div className="mt-2 grid gap-1 text-xs opacity-75 md:grid-cols-2">
        <div><span className="font-medium">Requirement:</span> {f.requirement}</div>
        <div><span className="font-medium">Document says:</span> {f.observed}</div>
      </div>

      {f.verification && f.verification.status !== "not_run" && (
        <ul className="mt-2 space-y-0.5 text-xs opacity-75">
          <li className="font-medium">Verification: {f.verification.status}</li>
          {f.verification.checks.map((c, i) => (
            <li key={i}>{c.passed ? "✓" : "✗"} {c.name}: {c.detail}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
