import type { PipelineConfig } from "./types";

// LLM provider: any OpenAI-compatible Chat Completions endpoint.
//   Groq (free tier):  LLM_BASE_URL=https://api.groq.com/openai/v1   LLM_MODEL=llama-3.3-70b-versatile
//   Gemini (free):     LLM_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai   LLM_MODEL=gemini-2.5-flash
//   Claude (paid):     LLM_BASE_URL=https://api.anthropic.com/v1   LLM_MODEL=claude-haiku-5-5   LLM_JSON_MODE=off   LLM_TEMPERATURE=omit
//   Ollama (local):    LLM_BASE_URL=http://localhost:11434/v1   LLM_MODEL=qwen3:4b   (no key needed)
export const llmEnv = () => ({
  baseUrl: (process.env.LLM_BASE_URL || "http://localhost:11434/v1").replace(/\/$/, ""),
  apiKey: process.env.LLM_API_KEY || "",
  model: process.env.LLM_MODEL || "qwen3:4b",
  // Claude's OpenAI-compatible endpoint rejects json_object and temperature < 1 on recent models:
  // set LLM_JSON_MODE=off and LLM_TEMPERATURE=omit for Claude.
  jsonMode: (process.env.LLM_JSON_MODE || "on") !== "off",
  temperature: process.env.LLM_TEMPERATURE === "omit" ? null : Number(process.env.LLM_TEMPERATURE ?? 0),
});

export const defaultConfig = (): PipelineConfig => ({
  rag: (process.env.STRUCTURE_RAG as "on" | "off") || "on",
  verify: (process.env.STRUCTURE_VERIFY as "on" | "off") || "off",
  promptVersion: process.env.STRUCTURE_PROMPT || "v1",
  topK: Number(process.env.STRUCTURE_TOPK || 4),
  merge: (process.env.STRUCTURE_MERGE as "capped" | "perquery") || "capped",
});
