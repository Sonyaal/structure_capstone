import { NextResponse } from "next/server";
import { runPipeline } from "../../../lib/pipeline";
import { defaultConfig } from "../../../lib/config";
import type { PipelineConfig, Provision } from "../../../lib/types";
import type { StageRecord } from "../../../lib/trace";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(req: Request) {
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Upload a PDF file." }, { status: 400 });
  if (file.size > 15 * 1024 * 1024) return NextResponse.json({ error: "File is larger than 15 MB." }, { status: 400 });

  const base = defaultConfig();
  const cfg: PipelineConfig = {
    ...base,
    rag: form.get("rag") === "off" ? "off" : form.get("rag") === "on" ? "on" : base.rag,
    verify: form.get("verify") === "on" ? "on" : form.get("verify") === "off" ? "off" : base.verify,
    promptVersion: (form.get("prompt") as string) || base.promptVersion,
  };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const { report, trace } = await runPipeline(bytes, file.name, cfg, "ui");

  // Pull the retrieved provisions from stage 3 so the UI can show the RAG step.
  const retrieveStage = trace.stages.find((s: StageRecord) => s.name === "3_retrieve");
  const provisions: Pick<Provision, "id" | "title">[] = retrieveStage
    ? (retrieveStage.output as (Provision & { retrieval_score: number })[]).map(p => ({ id: p.id, title: p.title }))
    : [];

  return NextResponse.json({ ...report, provisions });
}
