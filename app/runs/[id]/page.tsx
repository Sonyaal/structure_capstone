import { notFound } from "next/navigation";
import Link from "next/link";
import { loadTrace } from "../../../lib/trace";

export const dynamic = "force-dynamic";

const Pre = ({ v }: { v: unknown }) => (
  <pre className="max-h-80 overflow-auto rounded-xl bg-slate-900 p-4 text-xs leading-relaxed text-slate-100">
    {typeof v === "string" ? v : JSON.stringify(v, null, 2)}
  </pre>
);

const STAGE_COLORS: Record<string, { bar: string; label: string }> = {
  "1_extract": { bar: "bg-slate-400",   label: "Extract" },
  "2_facts":   { bar: "bg-violet-500",  label: "Facts" },
  "3_retrieve":{ bar: "bg-sky-500",     label: "Retrieve" },
  "4_analyze": { bar: "bg-amber-500",   label: "Analyze" },
  "5_verify":  { bar: "bg-emerald-500", label: "Verify" },
};

export default async function TraceView({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = loadTrace(id);
  if (!t) notFound();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="mb-1 flex items-center gap-2">
            <Link href="/runs" className="text-xs text-slate-400 hover:text-slate-600 transition-colors">← Traces</Link>
          </div>
          <h1 className="font-mono text-lg font-bold text-slate-900">{t.run_id}</h1>
          <p className="mt-0.5 text-sm text-slate-500">{t.meta.filename} · {t.meta.model} · {t.created_at ? new Date(t.created_at).toLocaleString() : ""}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-mono text-slate-500 shadow-sm whitespace-nowrap">
          {JSON.stringify(t.meta.config)}
        </div>
      </div>

      {/* Stage pipeline */}
      <div>
        <h2 className="mb-3 text-sm font-semibold text-slate-700">Pipeline stages</h2>
        <div className="space-y-2">
          {t.stages.map((s: any) => {
            const meta = STAGE_COLORS[s.name];
            return (
              <details key={s.name} className="group overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                <summary className="flex cursor-pointer list-none items-center gap-3 px-5 py-3.5 hover:bg-slate-50 transition-colors">
                  <span className={`h-2 w-2 flex-shrink-0 rounded-full ${meta?.bar ?? "bg-slate-300"}`} />
                  <span className="font-mono text-sm font-semibold text-slate-700">{s.name}</span>
                  <span className="flex-1 truncate text-xs text-slate-500">{s.summary}</span>
                  <span className="text-xs text-slate-400">{s.ms} ms</span>
                  <span className="text-slate-300 transition-transform group-open:rotate-180">▾</span>
                </summary>
                <div className="border-t border-slate-100 p-4">
                  <Pre v={s.output} />
                </div>
              </details>
            );
          })}
        </div>
      </div>

      {/* LLM calls */}
      <div>
        <h2 className="mb-3 text-sm font-semibold text-slate-700">LLM calls ({t.llm_calls.length})</h2>
        <div className="space-y-3">
          {t.llm_calls.map((c: any, i: number) => (
            <div key={i} className={`overflow-hidden rounded-xl border shadow-sm ${c.parsed_ok ? "border-emerald-200 bg-emerald-50" : "border-red-200 bg-red-50"}`}>
              <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                <div className="flex items-center gap-2">
                  <span className={`h-2 w-2 rounded-full flex-shrink-0 ${c.parsed_ok ? "bg-emerald-500" : "bg-red-500"}`} />
                  <span className="font-mono text-sm font-semibold text-slate-700">{c.stage}</span>
                  <span className="text-xs text-slate-500">attempt {c.attempt}</span>
                </div>
                <div className="flex items-center gap-3 text-xs">
                  <span className={`font-semibold ${c.parsed_ok ? "text-emerald-700" : "text-red-700"}`}>
                    {c.parsed_ok ? "✓ parsed" : `✗ ${c.error ?? "error"}`}
                  </span>
                  <span className="text-slate-400">{c.ms} ms</span>
                </div>
              </div>
              <div className="border-t border-current/10 px-5 py-3 space-y-2">
                <details>
                  <summary className="cursor-pointer text-xs text-slate-500 hover:text-slate-700 transition-colors">Prompt messages</summary>
                  <div className="mt-2 space-y-2">
                    {c.messages.map((m: any, j: number) => (
                      <div key={j}>
                        <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-400">{m.role}</div>
                        <Pre v={m.content} />
                      </div>
                    ))}
                  </div>
                </details>
                <details>
                  <summary className="cursor-pointer text-xs text-slate-500 hover:text-slate-700 transition-colors">Raw model response</summary>
                  <div className="mt-2"><Pre v={c.raw_response} /></div>
                </details>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Final report */}
      <div>
        <h2 className="mb-3 text-sm font-semibold text-slate-700">Final report</h2>
        <Pre v={t.final} />
      </div>
    </div>
  );
}
