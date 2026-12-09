"use client";
import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import cases from "../eval/cases.json";
import { PROMPTS } from "../lib/prompts";
import type { Finding, Report } from "../lib/types";

type AnalysisResult = Report & { provisions?: { id: string; title: string }[] };

const hardCases = (cases as any).hard as Array<{ id: string; title: string; file: string; category: string }> ?? [];

const SAMPLE_GROUPS = [
  { label: "Normal", items: cases.baseline.filter(c => c.category === "normal") },
  { label: "Edge",   items: cases.baseline.filter(c => c.category === "edge") },
  { label: "Probe",  items: cases.baseline.filter(c => c.category === "probe") },
  { label: "Hard",   items: hardCases },
  { label: "Bonus",  items: cases.bonus },
];

const TYPE_ORDER: Record<string, number> = { violation: 0, needs_clarification: 1, missing_information: 2 };
const TYPE_META: Record<string, { label: string; badge: string; card: string; dot: string }> = {
  violation:           { label: "Violation",          badge: "bg-red-100 text-red-700 ring-1 ring-red-200",    card: "border-red-200 bg-red-50",    dot: "bg-red-500" },
  needs_clarification: { label: "Needs clarification", badge: "bg-amber-100 text-amber-700 ring-1 ring-amber-200", card: "border-amber-200 bg-amber-50", dot: "bg-amber-500" },
  missing_information: { label: "Missing info",        badge: "bg-sky-100 text-sky-700 ring-1 ring-sky-200",    card: "border-sky-200 bg-sky-50",    dot: "bg-sky-500" },
};

const STATUS_HELP: Record<string, { icon: string; heading: string; tip: string; color: string }> = {
  extraction_failed: { icon: "⊘", heading: "No text layer found",     tip: "Re-export this PDF from your CAD or design tool — scanned images aren't supported.",        color: "text-slate-700 bg-slate-50 border-slate-200" },
  not_permit:        { icon: "⊘", heading: "Not a permit document",    tip: "Upload a permit set, accessibility plan, floor plan, or site plan.",                        color: "text-amber-700 bg-amber-50 border-amber-200" },
  llm_error:         { icon: "!", heading: "AI model error",           tip: "The model returned an unexpected response. Check your API key and try again.",              color: "text-red-700 bg-red-50 border-red-200" },
};

const PIPELINE_STAGES = ["Extract", "Facts", "Retrieve", "Analyze", "Verify", "Report"];
const STAGE_DELAYS_MS  = [1200, 4500, 5800, 10500, 13500];

// ─── Score ring ────────────────────────────────────────────────────────────────
function ScoreRing({ score }: { score: number }) {
  const [anim, setAnim] = useState(0);
  useEffect(() => { const t = setTimeout(() => setAnim(score), 80); return () => clearTimeout(t); }, [score]);

  const r = 52, circ = 2 * Math.PI * r;
  const color = score >= 75 ? "#10b981" : score >= 45 ? "#f59e0b" : "#ef4444";
  const label = score >= 75 ? "Compliant" : score >= 45 ? "Review needed" : "Violations found";
  return (
    <div className="flex flex-col items-center gap-1">
      <div className="relative">
        <svg width="130" height="130" className="-rotate-90">
          <circle cx="65" cy="65" r={r} fill="none" stroke="#e2e8f0" strokeWidth="9" />
          <circle cx="65" cy="65" r={r} fill="none" stroke={color} strokeWidth="9"
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={circ - (anim / 100) * circ}
            style={{ transition: "stroke-dashoffset 1.1s cubic-bezier(0.4,0,0.2,1)" }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-bold leading-none" style={{ color }}>{score}</span>
          <span className="text-xs text-slate-400">/100</span>
        </div>
      </div>
      <span className="text-xs font-medium" style={{ color }}>{label}</span>
    </div>
  );
}

// ─── Pipeline stepper ─────────────────────────────────────────────────────────
function PipelineStepper({ active }: { active: number }) {
  return (
    <div className="mt-4 rounded-xl border border-orange-100 bg-orange-50/60 p-4">
      <div className="flex items-center">
        {PIPELINE_STAGES.map((name, i) => (
          <div key={name} className="flex flex-1 items-center last:flex-none">
            <div className="flex flex-col items-center gap-1.5">
              <div className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold transition-all duration-500
                ${i < active  ? "bg-emerald-500 text-white shadow-sm shadow-emerald-200"
                : i === active ? "bg-orange-600 text-white shadow-sm shadow-orange-300 scale-110"
                :                "bg-white text-slate-400 ring-1 ring-slate-200"}`}>
                {i < active ? "✓" : i + 1}
              </div>
              <span className={`text-xs whitespace-nowrap transition-colors duration-300
                ${i < active  ? "text-emerald-600 font-medium"
                : i === active ? "text-orange-600 font-semibold"
                :                "text-slate-400"}`}>
                {name}
              </span>
            </div>
            {i < PIPELINE_STAGES.length - 1 && (
              <div className={`mx-1 mb-5 h-0.5 flex-1 rounded-full transition-colors duration-700 ${i < active ? "bg-emerald-400" : "bg-slate-200"}`} />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Finding card ──────────────────────────────────────────────────────────────
function FindingCard({ f, index, open, onToggle, muted }: {
  f: Finding; index: number; open: boolean; onToggle: () => void; muted?: boolean;
}) {
  const meta = TYPE_META[f.type];
  return (
    <div className={`anim-up rounded-xl border transition-shadow hover:shadow-md ${muted ? "border-slate-200 bg-slate-50" : meta?.card ?? "border-slate-200 bg-white"}`}
         style={{ animationDelay: `${index * 55}ms` }}>
      <button onClick={onToggle} className="flex w-full items-start gap-3 p-4 text-left">
        <span className={`mt-0.5 h-2 w-2 flex-shrink-0 rounded-full ${muted ? "bg-slate-300" : meta?.dot ?? "bg-slate-400"}`} />
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${muted ? "bg-slate-200 text-slate-500" : meta?.badge ?? ""}`}>
              {meta?.label ?? f.type}
            </span>
            {f.code_section && (
              <span className={`rounded px-2 py-0.5 font-mono text-xs font-medium ${muted ? "bg-slate-100 text-slate-400" : "bg-white/70 text-slate-600 ring-1 ring-slate-200"}`}>
                {f.code_section}
              </span>
            )}
          </div>
          <p className="mt-1.5 text-sm font-semibold text-slate-800">{f.element}</p>
          <p className="mt-0.5 text-sm text-slate-600 line-clamp-2">{f.explanation}</p>
        </div>
        <span className={`flex-shrink-0 text-slate-400 transition-transform duration-200 ${open ? "rotate-180" : ""}`}>▾</span>
      </button>

      {open && (
        <div className="border-t border-current/10 px-4 pb-4 pt-3 anim-in">
          {f.evidence_quote && (
            <blockquote className={`mb-3 rounded-lg px-3 py-2.5 font-mono text-xs leading-relaxed ${muted ? "bg-slate-100 text-slate-500" : "bg-black/[0.05] text-slate-700"}`}>
              "{f.evidence_quote}"
            </blockquote>
          )}
          <div className="grid gap-2 text-xs sm:grid-cols-2">
            <div className="rounded-lg bg-white/60 p-2.5">
              <div className="mb-0.5 font-semibold text-slate-500 uppercase tracking-wide text-[10px]">Requirement</div>
              <p className="text-slate-700">{f.requirement}</p>
            </div>
            <div className="rounded-lg bg-white/60 p-2.5">
              <div className="mb-0.5 font-semibold text-slate-500 uppercase tracking-wide text-[10px]">Document says</div>
              <p className="text-slate-700">{f.observed}</p>
            </div>
          </div>
          {f.verification && f.verification.status !== "not_run" && (
            <div className="mt-2 rounded-lg bg-white/60 p-2.5 text-xs">
              <div className="mb-1 font-semibold text-slate-500 uppercase tracking-wide text-[10px]">Verification: {f.verification.status}</div>
              {f.verification.checks.map((c, i) => (
                <div key={i} className={c.passed ? "text-emerald-700" : "text-red-700"}>{c.passed ? "✓" : "✗"} {c.name}: {c.detail}</div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Provisions panel ─────────────────────────────────────────────────────────
function ProvisionsPanel({ provisions, findings }: { provisions: { id: string; title: string }[]; findings: Finding[] }) {
  const cited = new Set(findings.map(f => f.code_section).filter(Boolean) as string[]);
  const [open, setOpen] = useState(true);
  return (
    <div className="anim-up rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      <button onClick={() => setOpen(o => !o)}
        className="flex w-full items-center justify-between px-5 py-3.5 text-left hover:bg-slate-50 transition-colors">
        <div className="flex items-center gap-2.5">
          <div className="flex h-6 w-6 items-center justify-center rounded bg-orange-100">
            <svg viewBox="0 0 16 16" fill="currentColor" className="h-3.5 w-3.5 text-orange-600">
              <path d="M5 4a1 1 0 011-1h4a1 1 0 110 2H6a1 1 0 01-1-1zM3 8a1 1 0 011-1h8a1 1 0 110 2H4a1 1 0 01-1-1zM4 12a1 1 0 100 2h8a1 1 0 100-2H4z"/>
            </svg>
          </div>
          <span className="text-sm font-semibold text-slate-800">Code provisions retrieved by RAG</span>
          <span className="rounded-full bg-orange-100 px-2 py-0.5 text-xs font-medium text-orange-600">{provisions.length}</span>
          {cited.size > 0 && <span className="text-xs text-slate-400">· {cited.size} cited</span>}
        </div>
        <span className={`text-slate-400 transition-transform duration-200 ${open ? "rotate-180" : ""}`}>▾</span>
      </button>
      {open && (
        <div className="border-t border-slate-100 px-5 py-4 anim-in">
          <div className="flex flex-wrap gap-2">
            {provisions.map(p => (
              <div key={p.id} title={p.title}
                className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-mono transition-colors
                  ${cited.has(p.id)
                    ? "bg-orange-600 text-white shadow-sm shadow-orange-200"
                    : "bg-slate-100 text-slate-500 hover:bg-slate-200"}`}>
                {cited.has(p.id) && <span className="h-1.5 w-1.5 rounded-full bg-orange-300 flex-shrink-0" />}
                {p.id}
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-slate-400">
            <span className="inline-block h-2 w-2 rounded bg-orange-600 mr-1 align-middle" />cited in a finding
            <span className="inline-block h-2 w-2 rounded bg-slate-200 ml-3 mr-1 align-middle" />retrieved, not cited
          </p>
        </div>
      )}
    </div>
  );
}

// ─── Main page ─────────────────────────────────────────────────────────────────
export default function Home() {
  const [file, setFile]       = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [rag, setRag]         = useState("on");
  const [verify, setVerify]   = useState("off");
  const [prompt, setPrompt]   = useState("v1");
  const [busy, setBusy]       = useState(false);
  const [activeStage, setActiveStage] = useState(-1);
  const [report, setReport]   = useState<AnalysisResult | null>(null);
  const [openFindings, setOpenFindings] = useState<Set<number>>(new Set());
  const [fetchError, setFetchError]   = useState("");

  useEffect(() => {
    if (!busy) { setActiveStage(-1); return; }
    setActiveStage(0);
    const timers = STAGE_DELAYS_MS.map((ms, i) => setTimeout(() => setActiveStage(i + 1), ms));
    return () => timers.forEach(clearTimeout);
  }, [busy]);

  useEffect(() => {
    if (!report) { setOpenFindings(new Set()); return; }
    const sorted = [...report.findings].sort((a, b) => (TYPE_ORDER[a.type] ?? 9) - (TYPE_ORDER[b.type] ?? 9));
    setOpenFindings(new Set(sorted.map((_, i) => i)));
  }, [report?.run_id]);

  const pickFile = useCallback((f: File) => { setFile(f); setReport(null); }, []);

  async function loadSample(filename: string) {
    const res = await fetch(`/samples/${filename}`);
    const blob = await res.blob();
    pickFile(new File([blob], filename, { type: "application/pdf" }));
  }

  async function submit() {
    if (!file) return;
    setBusy(true); setFetchError(""); setReport(null);
    const fd = new FormData();
    fd.append("file", file); fd.append("rag", rag); fd.append("verify", verify); fd.append("prompt", prompt);
    try {
      const res = await fetch("/api/analyze", { method: "POST", body: fd });
      const body = await res.json();
      if (!res.ok) setFetchError(body.error || "Request failed"); else setReport(body);
    } catch (e) { setFetchError((e as Error).message); }
    setBusy(false);
  }

  const sortedFindings = report ? [...report.findings].sort((a, b) => (TYPE_ORDER[a.type] ?? 9) - (TYPE_ORDER[b.type] ?? 9)) : [];
  const toggleFinding = (i: number) => setOpenFindings(prev => { const s = new Set(prev); s.has(i) ? s.delete(i) : s.add(i); return s; });

  return (
    <div className="space-y-6">
      {/* Hero */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-orange-950 to-slate-900 px-8 py-10 text-white">
        <div className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{ backgroundImage: "radial-gradient(circle at 1px 1px, white 1px, transparent 0)", backgroundSize: "28px 28px" }} />
        <div className="relative">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-orange-500/30 bg-orange-500/10 px-3 py-1 text-xs text-orange-300">
            <span className="h-1.5 w-1.5 rounded-full bg-orange-400" />
            California 2022 CBC / CRC · AI-powered
          </div>
          <h1 className="text-3xl font-bold tracking-tight">Permit compliance review,<br/>before you submit.</h1>
          <p className="mt-3 max-w-xl text-sm text-slate-400">
            Upload a permit PDF. Structure extracts dimensions, retrieves matching code provisions via RAG, and flags accessibility violations with quoted evidence.
          </p>
        </div>
      </div>

      {/* Upload + samples card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="grid gap-5 md:grid-cols-5">
          {/* Drop zone */}
          <div className="md:col-span-2">
            <label
              className={`relative flex h-full min-h-40 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition-all duration-200
                ${dragOver  ? "scale-[1.02] border-orange-400 bg-orange-50"
                : file      ? "border-orange-300 bg-orange-50/40"
                :             "border-slate-200 hover:border-slate-300 hover:bg-slate-50"}`}
              onDragOver={e => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={e => { e.preventDefault(); setDragOver(false); const f = e.dataTransfer.files[0]; if (f) pickFile(f); }}>
              <input type="file" accept="application/pdf" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) pickFile(f); }} />
              <div className={`mb-3 flex h-12 w-12 items-center justify-center rounded-full transition-colors ${file ? "bg-orange-100" : "bg-slate-100"}`}>
                {file
                  ? <svg className="h-6 w-6 text-orange-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                  : <svg className="h-6 w-6 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"/></svg>}
              </div>
              {dragOver
                ? <p className="font-semibold text-orange-600">Drop it here</p>
                : file
                ? <><p className="font-semibold text-orange-700 text-sm break-all">{file.name}</p><p className="mt-1 text-xs text-slate-400">Click to change</p></>
                : <><p className="font-semibold text-slate-700">Drop a PDF here</p><p className="mt-1 text-xs text-slate-400">or click to browse</p></>}
            </label>
          </div>

          {/* Sample browser */}
          <div className="md:col-span-3">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-400">Load a sample document</p>
            <div className="space-y-2.5">
              {SAMPLE_GROUPS.map(group => (
                <div key={group.label} className="flex flex-wrap items-center gap-1.5">
                  <span className="w-12 flex-shrink-0 text-xs text-slate-400">{group.label}</span>
                  {group.items.map((s: any) => (
                    <button key={s.id} onClick={() => loadSample(s.file)}
                      title={s.title}
                      className={`rounded-full border px-2.5 py-0.5 text-xs transition-all hover:shadow-sm
                        ${file?.name === s.file
                          ? "border-orange-400 bg-orange-500 font-semibold text-white shadow-sm shadow-orange-200"
                          : "border-slate-200 bg-white text-slate-600 hover:border-orange-300 hover:text-orange-600"}`}>
                      {s.id}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Pipeline settings */}
        <details className="mt-5 text-sm">
          <summary className="cursor-pointer select-none text-xs font-medium text-slate-400 hover:text-slate-600 transition-colors">
            ⚙ Pipeline settings
          </summary>
          <div className="mt-3 flex flex-wrap gap-5 rounded-xl bg-slate-50 p-4 text-sm">
            {[
              { label: "Code retrieval (RAG)", val: rag, set: setRag, opts: ["on", "off"] },
              { label: "Evidence verification", val: verify, set: setVerify, opts: ["on", "off"] },
              { label: "Prompt version", val: prompt, set: setPrompt, opts: Object.keys(PROMPTS) },
            ].map(({ label, val, set, opts }) => (
              <label key={label} className="flex flex-col gap-1">
                <span className="text-xs text-slate-500">{label}</span>
                <select value={val} onChange={e => set(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 shadow-sm focus:outline-none focus:ring-2 focus:ring-orange-400 focus:border-orange-400">
                  {opts.map(o => <option key={o}>{o}</option>)}
                </select>
              </label>
            ))}
          </div>
        </details>

        {/* Submit */}
        <button onClick={submit} disabled={!file || busy}
          className="mt-5 w-full rounded-xl bg-orange-600 py-3 text-sm font-semibold text-white shadow-sm transition-all hover:bg-orange-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40">
          {busy ? "Reviewing…" : "Run Compliance Review"}
        </button>

        {busy && <PipelineStepper active={activeStage} />}
        {fetchError && (
          <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{fetchError}</div>
        )}
      </div>

      {/* Results */}
      {report && <ReportSection report={report} sortedFindings={sortedFindings} openFindings={openFindings} onToggle={toggleFinding} />}
    </div>
  );
}

function ReportSection({ report: r, sortedFindings, openFindings, onToggle }: {
  report: AnalysisResult;
  sortedFindings: Finding[];
  openFindings: Set<number>;
  onToggle: (i: number) => void;
}) {
  const statusHelp = r.status !== "ok" ? STATUS_HELP[r.status] : null;
  const counts = (t: string) => r.findings.filter(f => f.type === t).length;

  return (
    <div className="space-y-4">
      {/* Score / status header */}
      <div className="anim-up rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        {r.status === "ok" ? (
          <div className="flex flex-wrap items-center gap-8">
            <ScoreRing score={r.compliance_score ?? 0} />
            <div className="flex-1">
              <div className="text-xs font-semibold uppercase tracking-widest text-slate-400 mb-2">{r.document_type || "Analysis complete"}</div>
              <div className="flex flex-wrap gap-3">
                {[
                  { n: counts("violation"),           label: "Violations",      color: "text-red-600 bg-red-50 ring-red-100" },
                  { n: counts("needs_clarification"), label: "Clarifications",  color: "text-amber-600 bg-amber-50 ring-amber-100" },
                  { n: counts("missing_information"), label: "Missing info",    color: "text-sky-600 bg-sky-50 ring-sky-100" },
                ].map(({ n, label, color }) => (
                  <div key={label} className={`flex items-baseline gap-2 rounded-xl px-4 py-3 ring-1 ${color}`}>
                    <span className="text-2xl font-bold">{n}</span>
                    <span className="text-xs font-medium">{label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : statusHelp ? (
          <div className={`flex items-start gap-4 rounded-xl border p-4 ${statusHelp.color}`}>
            <span className="text-2xl leading-none">{statusHelp.icon}</span>
            <div>
              <p className="font-semibold">{statusHelp.heading}</p>
              <p className="mt-0.5 text-sm opacity-80">{statusHelp.tip}</p>
              {r.message && <p className="mt-1 text-xs opacity-60">{r.message}</p>}
            </div>
          </div>
        ) : (
          <p className="text-slate-600">{r.status}</p>
        )}
        <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-400">
          <span>model <span className="font-mono">{r.model}</span> · rag={r.config.rag} · verify={r.config.verify} · prompt={r.config.promptVersion}</span>
          <Link href={`/runs/${r.run_id}`} className="font-medium text-orange-500 hover:text-orange-700 transition-colors">
            Open trace →
          </Link>
        </div>
      </div>

      {/* RAG provisions */}
      {r.provisions && r.provisions.length > 0 && (
        <ProvisionsPanel provisions={r.provisions} findings={r.findings} />
      )}

      {/* Finding cards */}
      {sortedFindings.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-700">Findings ({sortedFindings.length})</h2>
            <div className="flex gap-2">
              <button onClick={() => {}} className="text-xs text-slate-400 hover:text-slate-600 transition-colors hidden">expand all</button>
            </div>
          </div>
          {sortedFindings.map((f, i) => (
            <FindingCard key={i} f={f} index={i} open={openFindings.has(i)} onToggle={() => onToggle(i)} />
          ))}
        </div>
      )}

      {r.status === "ok" && !r.findings.length && (
        <div className="anim-up rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-800">
          <span className="mr-2 text-lg">✓</span>
          No issues found in the provisions Structure covers. This is not a full plan check.
        </div>
      )}

      {r.rejected_findings.length > 0 && (
        <details className="rounded-xl border border-slate-200 bg-white p-4 text-sm shadow-sm">
          <summary className="cursor-pointer text-slate-500">
            {r.rejected_findings.length} finding(s) removed by evidence verification
          </summary>
          <div className="mt-3 space-y-3">
            {r.rejected_findings.map((f, i) => (
              <FindingCard key={i} f={f} index={i} open={false} onToggle={() => {}} muted />
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
