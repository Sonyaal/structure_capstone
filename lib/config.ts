import type { PipelineConfig } from "./types";

// LLM provider: any OpenAI-compatible Chat Completions endpoint.
//   Groq (free tier):  LLM_BASE_URL=https://api.groq.com/openai/v1   LLM_MODEL=llama-3.3-70b-versatile
//   Gemini (free):     LLM_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai   LLM_MODEL=gemini-2.5-flash
//   Ollama (local):    LLM_BASE_URL=http://localhost:11434/v1   LLM_MODEL=qwen3:4b   (no key needed)
export const llmEnv = () => ({
  baseUrl: (process.env.LLM_BASE_URL || "http://localhost:11434/v1").replace(/\/$/, ""),
  apiKey: process.env.LLM_API_KEY || "",
  model: process.env.LLM_MODEL || "qwen3:4b",
});

export const defaultConfig = (): PipelineConfig => ({
  rag: (process.env.STRUCTURE_RAG as "on" | "off") || "on",
  verify: (process.env.STRUCTURE_VERIFY as "on" | "off") || "off",
  promptVersion: process.env.STRUCTURE_PROMPT || "v1",
  topK: Number(process.env.STRUCTURE_TOPK || 4),
});
