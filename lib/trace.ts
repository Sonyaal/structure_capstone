import fs from "node:fs";
import path from "node:path";

// Every run writes one JSON trace: stage inputs/outputs, every LLM prompt and raw
// response, retrieval scores and verification decisions. This is the observability layer.
export interface LlmCallRecord {
  stage: string;
  attempt: number;
  messages: { role: string; content: string }[];
  raw_response: string;
  parsed_ok: boolean;
  error?: string;
  ms: number;
  usage?: unknown;
}

export interface StageRecord {
  name: string;
  ms: number;
  summary: string;
  output: unknown;
}

export class Trace {
  run_id: string;
  created_at = new Date().toISOString();
  meta: Record<string, unknown> = {};
  stages: StageRecord[] = [];
  llm_calls: LlmCallRecord[] = [];
  final: unknown = null;

  constructor(prefix = "run") {
    this.run_id = `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  }

  async stage<T>(name: string, fn: () => Promise<T>, summarize: (o: T) => string): Promise<T> {
    const t0 = Date.now();
    const out = await fn();
    this.stages.push({ name, ms: Date.now() - t0, summary: summarize(out), output: out });
    return out;
  }

  save(dir = process.env.STRUCTURE_RUNS_DIR || path.join(process.cwd(), "runs")) {
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `${this.run_id}.json`);
    fs.writeFileSync(file, JSON.stringify(this, null, 2));
    return file;
  }
}

export function loadTrace(id: string, dir = process.env.STRUCTURE_RUNS_DIR || path.join(process.cwd(), "runs")) {
  if (!/^[\w-]+$/.test(id)) return null;
  const f = path.join(dir, `${id}.json`);
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : null;
}

export function listTraces(dir = process.env.STRUCTURE_RUNS_DIR || path.join(process.cwd(), "runs")) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter(f => f.endsWith(".json")).map(f => {
    const t = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
    return { run_id: t.run_id, created_at: t.created_at, file: t.meta?.filename, status: t.final?.status, score: t.final?.compliance_score };
  }).sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
}
