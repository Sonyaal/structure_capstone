"use client";
import { useState } from "react";
import Link from "next/link";
import cases from "../eval/cases.json";
import { PROMPTS } from "../lib/prompts";
import type { Finding, Report } from "../lib/types";

const SAMPLES = [...cases.baseline, ...cases.bonus].map(c => ({ id: c.id, title: c.title, file: c.file }));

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

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [rag, setRag] = useState("on");
  const [verify, setVerify] = useState("off");
  const [prompt, setPrompt] = useState("v1");
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState("");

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
          <label className="block rounded-md border-2 border-dashed border-stone-300 p-5 text-center text-sm hover:border-stone-500">
            <input type="file" accept="application/pdf" className="hidden" onChange={e => { setFile(e.target.files?.[0] ?? null); setReport(null); }} />
            {file ? <span className="font-medium">{file.name}</span> : <span className="text-stone-500">Click to choose a PDF</span>}
          </label>
          <div className="text-sm">
            <div className="mb-1 font-medium">Or load a sample document</div>
            <select className="w-full rounded border border-stone-300 p-2" defaultValue="" onChange={e => e.target.value && loadSample(e.target.value)}>
              <option value="">Choose a sample...</option>
              {SAMPLES.map(s => <option key={s.id} value={s.file}>{s.id} - {s.title}</option>)}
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
          {busy ? "Reviewing... (extract, retrieve, analyze, verify)" : "Run compliance review"}
        </button>
        {error && <p className="mt-3 text-sm text-red-700">{error}</p>}
      </section>

      {report && <ReportView r={report} />}
    </div>
  );
}

function ReportView({ r }: { r: Report }) {
  const counts = (t: string) => r.findings.filter(f => f.type === t).length;
  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-lg border border-stone-300 bg-white p-6">
        <div>
          <div className="text-xs uppercase tracking-wide text-stone-500">{r.document_type || "Result"}</div>
          {r.status === "ok" ? (
            <div className="mt-1 text-4xl font-semibold">{r.compliance_score}<span className="text-lg text-stone-400">/100</span></div>
          ) : (
            <div className="mt-1 text-xl font-semibold text-amber-800">{r.status === "extraction_failed" ? "Could not read this document" : r.status === "not_permit" ? "Not a permit document" : "Review failed"}</div>
          )}
          {r.message && <p className="mt-1 max-w-xl text-sm text-stone-600">{r.message}</p>}
        </div>
        <div className="flex gap-4 text-sm">
          <Stat n={counts("violation")} label="violations" />
          <Stat n={counts("needs_clarification")} label="need clarification" />
          <Stat n={counts("missing_information")} label="missing info" />
        </div>
        <div className="w-full text-xs text-stone-500">
          model {r.model} | rag={r.config.rag} verify={r.config.verify} prompt={r.config.promptVersion} |{" "}
          <Link className="underline" href={`/runs/${r.run_id}`}>open run trace {r.run_id}</Link>
        </div>
      </div>

      {r.findings.map((f, i) => <FindingCard key={i} f={f} />)}
      {r.status === "ok" && !r.findings.length && <p className="rounded-lg border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-900">No issues found in the provisions Structure covers. This is not a full plan check.</p>}

      {r.rejected_findings.length > 0 && (
        <details className="rounded-lg border border-stone-300 bg-white p-4 text-sm">
          <summary className="cursor-pointer">{r.rejected_findings.length} model finding(s) removed by evidence verification</summary>
          <div className="mt-3 space-y-3">{r.rejected_findings.map((f, i) => <FindingCard key={i} f={f} muted />)}</div>
        </details>
      )}
    </section>
  );
}

const Stat = ({ n, label }: { n: number; label: string }) => (
  <div className="text-center"><div className="text-2xl font-semibold">{n}</div><div className="text-stone-500">{label}</div></div>
);

function FindingCard({ f, muted }: { f: Finding; muted?: boolean }) {
  return (
    <div className={`rounded-lg border p-4 text-sm ${muted ? "border-stone-200 bg-stone-50 text-stone-600" : TYPE_STYLE[f.type] || ""}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="font-semibold">{TYPE_LABEL[f.type] || f.type}: {f.element}</div>
        <div className="font-mono text-xs">{f.code_section || "no citation"}</div>
      </div>
      <p className="mt-1">{f.explanation}</p>
      <div className="mt-2 grid gap-1 text-xs md:grid-cols-2">
        <div><span className="font-medium">Requirement:</span> {f.requirement}</div>
        <div><span className="font-medium">Document says:</span> {f.observed}</div>
      </div>
      {f.evidence_quote && <blockquote className="mt-2 border-l-2 border-current pl-3 font-mono text-xs opacity-80">"{f.evidence_quote}"</blockquote>}
      {f.verification && f.verification.status !== "not_run" && (
        <ul className="mt-2 space-y-0.5 text-xs opacity-80">
          <li className="font-medium">Verification: {f.verification.status}</li>
          {f.verification.checks.map((c, i) => <li key={i}>{c.passed ? "pass" : "fail"} - {c.name}: {c.detail}</li>)}
        </ul>
      )}
    </div>
  );
}
