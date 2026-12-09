import { notFound } from "next/navigation";
import { loadTrace } from "../../../lib/trace";

export const dynamic = "force-dynamic";

const Pre = ({ v }: { v: unknown }) => (
  <pre className="max-h-96 overflow-auto rounded bg-stone-900 p-3 text-xs leading-relaxed text-stone-100">{typeof v === "string" ? v : JSON.stringify(v, null, 2)}</pre>
);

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
            <li key={s.name} className="rounded-lg border border-stone-300 bg-white p-4">
              <div className="flex justify-between text-sm"><span className="font-mono font-semibold">{s.name}</span><span className="text-stone-500">{s.ms} ms</span></div>
              <p className="my-2 text-sm">{s.summary}</p>
              <details><summary className="cursor-pointer text-xs text-stone-500">stage output</summary><Pre v={s.output} /></details>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <h2 className="mb-2 font-semibold">LLM calls ({t.llm_calls.length})</h2>
        {t.llm_calls.map((c: any, i: number) => (
          <div key={i} className="mb-3 rounded-lg border border-stone-300 bg-white p-4 text-sm">
            <div className="flex justify-between"><span className="font-mono">{c.stage} / attempt {c.attempt}</span><span className={c.parsed_ok ? "text-emerald-700" : "text-red-700"}>{c.parsed_ok ? "parsed" : c.error} | {c.ms} ms</span></div>
            <details className="mt-2"><summary className="cursor-pointer text-xs text-stone-500">prompt messages</summary>{c.messages.map((m: any, j: number) => <div key={j}><div className="mt-2 text-xs font-semibold">{m.role}</div><Pre v={m.content} /></div>)}</details>
            <details className="mt-2"><summary className="cursor-pointer text-xs text-stone-500">raw model response</summary><Pre v={c.raw_response} /></details>
          </div>
        ))}
      </section>

      <section>
        <h2 className="mb-2 font-semibold">Final report</h2>
        <Pre v={t.final} />
      </section>
    </div>
  );
}
