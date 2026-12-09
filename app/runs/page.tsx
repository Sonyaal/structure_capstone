import Link from "next/link";
import { listTraces } from "../../lib/trace";

export const dynamic = "force-dynamic";

export default function Runs() {
  const runs = listTraces();
  return (
    <div>
      <h1 className="text-2xl font-semibold">Run traces</h1>
      <p className="mt-1 text-sm text-stone-600">Every review (UI or eval) writes a full trace to <code>runs/</code>.</p>
      <table className="mt-5 w-full overflow-hidden rounded-lg border border-stone-300 bg-white text-sm">
        <thead className="bg-stone-100 text-left"><tr><th className="p-2">Run</th><th className="p-2">File</th><th className="p-2">Status</th><th className="p-2">Score</th><th className="p-2">When</th></tr></thead>
        <tbody>
          {runs.map(r => (
            <tr key={r.run_id} className="border-t border-stone-200">
              <td className="p-2 font-mono text-xs"><Link className="underline" href={`/runs/${r.run_id}`}>{r.run_id}</Link></td>
              <td className="p-2">{r.file}</td><td className="p-2">{r.status}</td><td className="p-2">{r.score ?? "-"}</td>
              <td className="p-2 text-xs text-stone-500">{r.created_at}</td>
            </tr>
          ))}
          {!runs.length && <tr><td className="p-4 text-stone-500" colSpan={5}>No runs yet.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
