import Link from "next/link";
import { listTraces } from "../../lib/trace";

export const dynamic = "force-dynamic";

const STATUS_COLOR: Record<string, string> = {
  ok:                "bg-emerald-100 text-emerald-700",
  extraction_failed: "bg-slate-100 text-slate-500",
  not_permit:        "bg-amber-100 text-amber-700",
  llm_error:         "bg-red-100 text-red-700",
};

export default function Runs() {
  const runs = listTraces();
  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Run traces</h1>
        <p className="mt-1 text-sm text-slate-500">Every review — UI or eval — writes a full trace to <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">runs/</code>.</p>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-400">
              <th className="px-4 py-3">Run ID</th>
              <th className="px-4 py-3">File</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Score</th>
              <th className="px-4 py-3">When</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {runs.map(r => (
              <tr key={r.run_id} className="hover:bg-slate-50 transition-colors">
                <td className="px-4 py-3">
                  <Link href={`/runs/${r.run_id}`} className="font-mono text-xs text-orange-600 hover:text-orange-800 hover:underline">
                    {r.run_id}
                  </Link>
                </td>
                <td className="px-4 py-3 text-xs text-slate-600 max-w-48 truncate">{r.file ?? "—"}</td>
                <td className="px-4 py-3">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_COLOR[r.status ?? ""] ?? "bg-slate-100 text-slate-500"}`}>
                    {r.status ?? "—"}
                  </span>
                </td>
                <td className="px-4 py-3 font-semibold text-slate-700">{r.score ?? "—"}</td>
                <td className="px-4 py-3 text-xs text-slate-400">{r.created_at ? new Date(r.created_at).toLocaleString() : "—"}</td>
              </tr>
            ))}
            {!runs.length && (
              <tr><td colSpan={5} className="px-4 py-10 text-center text-sm text-slate-400">No runs yet — submit a document to get started.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
