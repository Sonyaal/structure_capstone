import { notFound } from "next/navigation";
import { loadTrace } from "../../../lib/trace";

export const dynamic = "force-dynamic";

const Pre = ({ v }: { v: unknown }) => (
  <pre className="max-h-96 overflow-auto rounded bg-stone-900 p-3 text-xs leading-relaxed text-stone-100">
    {typeof v === "string" ? v : JSON.stringify(v, null, 2)}
  </pre>
);

const STAGE_COLORS: Record<string, string> = {
  "1_extract": "border-stone-400",
  "2_facts": "border-violet-400",
  "3_retrieve": "border-sky-400",
  "4_analyze": "border-amber-400",
  "5_verify": "border-emerald-400",
};

export default async function TraceView({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = loadTrace(id);
  if (!t) notFound();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-mono text-xl font-semibold">{t.run_id}</h1>
        <p className="text-sm text-stone-600">{t.meta.filename} | model {t.meta.model} | {t.created_at}</p>
        <p className="text-sm text-stone-600">config: {JSON.stringify(t.meta.config)}</p>
      </div>

      <section>
        <h2 className="mb-2 font-semibold">Stages</h2>
        <ol className="space-y-3">
          {t.stages.map((s: any) => (
            <li key={s.name} className={`rounded-lg border-l-4 border border-stone-200 bg-white p-4 ${STAGE_COLORS[s.name] ?? "border-l-stone-300"}`}>
              <div className="flex justify-between text-sm">
                <span className="font-mono font-semibold">{s.name}</span>
                <span className="text-stone-500">{s.ms} ms</span>
              </div>
              <p className="my-2 text-sm text-stone-700">{s.summary}</p>
              <details>
                <summary className="cursor-pointer text-xs text-stone-400 hover:text-stone-600">show output</summary>
                <div className="mt-2"><Pre v={s.output} /></div>
              </details>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <h2 className="mb-2 font-semibold">LLM calls ({t.llm_calls.length})</h2>
        <div className="space-y-3">
          {t.llm_calls.map((c: any, i: number) => (
            <div key={i} className={`rounded-lg border p-4 text-sm ${c.parsed_ok ? "border-emerald-200 bg-emerald-50" : "border-red-200 bg-red-50"}`}>
              <div className="flex flex-wrap justify-between gap-2">
                <span className="font-mono">{c.stage} / attempt {c.attempt}</span>
                <span className={`font-medium ${c.parsed_ok ? "text-emerald-700" : "text-red-700"}`}>
                  {c.parsed_ok ? "✓ parsed" : `✗ ${c.error ?? "error"}`}
                  <span className="ml-2 font-normal text-stone-500">{c.ms} ms</span>
                </span>
              </div>
              <details className="mt-2">
                <summary className="cursor-pointer text-xs text-stone-500 hover:text-stone-700">prompt messages</summary>
                <div className="mt-2 space-y-2">
                  {c.messages.map((m: any, j: number) => (
                    <div key={j}>
                      <div className="text-xs font-semibold text-stone-500 uppercase tracking-wide">{m.role}</div>
                      <Pre v={m.content} />
                    </div>
                  ))}
                </div>
              </details>
              <details className="mt-2">
                <summary className="cursor-pointer text-xs text-stone-500 hover:text-stone-700">raw model response</summary>
                <div className="mt-2"><Pre v={c.raw_response} /></div>
              </details>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-2 font-semibold">Final report</h2>
        <Pre v={t.final} />
      </section>
    </div>
  );
}
