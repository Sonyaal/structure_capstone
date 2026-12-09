import { NextResponse } from "next/server";
import { runPipeline } from "../../../lib/pipeline";
import { defaultConfig } from "../../../lib/config";
import type { PipelineConfig } from "../../../lib/types";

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
  const { report } = await runPipeline(bytes, file.name, cfg, "ui");
  return NextResponse.json(report);
}
