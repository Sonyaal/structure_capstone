import { llmEnv } from "./config";
import type { Trace } from "./trace";

type Msg = { role: "system" | "user" | "assistant"; content: string };

// Strip reasoning blocks and markdown fences some models add, then parse JSON.
export function parseJsonLoose(raw: string): unknown {
  let s = raw.replace(/<think>[\s\S]*?<\/think>/g, "").trim();
  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fence) s = fence[1].trim();
  const start = s.indexOf("{");
  const end = s.lastIndexOf("}");
  if (start >= 0 && end > start) s = s.slice(start, end + 1);
  return JSON.parse(s);
}

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

/**
 * One JSON-returning chat completion against any OpenAI-compatible endpoint.
 * Loop/stop behaviour (deliberately simple and visible in the trace):
 *  - HTTP 429/5xx: back off and retry, max 4 attempts.
 *  - Unparseable JSON: one corrective retry, then give up and throw.
 */
export async function chatJson<T>(stage: string, messages: Msg[], trace: Trace): Promise<T> {
  const { baseUrl, apiKey, model, jsonMode, temperature } = llmEnv();
  let msgs = [...messages];
  let jsonRetryUsed = false;
  let useResponseFormat = jsonMode;

  for (let attempt = 1; attempt <= 4; attempt++) {
    const t0 = Date.now();
    let raw = "";
    try {
      const res = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: { "content-type": "application/json", ...(apiKey ? { authorization: `Bearer ${apiKey}` } : {}) },
        body: JSON.stringify({
          model,
          messages: msgs,
          ...(temperature === null ? {} : { temperature }),
          ...(useResponseFormat ? { response_format: { type: "json_object" } } : {}),
        }),
      });
      raw = await res.text();
      if (res.status === 400 && useResponseFormat && /response_format/i.test(raw)) {
        useResponseFormat = false; // provider does not support JSON mode
        trace.llm_calls.push({ stage, attempt, messages: msgs, raw_response: raw, parsed_ok: false, error: "json mode unsupported; retrying without", ms: Date.now() - t0 });
        continue;
      }
      if (res.status === 429 || res.status >= 500) {
        trace.llm_calls.push({ stage, attempt, messages: msgs, raw_response: raw.slice(0, 2000), parsed_ok: false, error: `HTTP ${res.status}`, ms: Date.now() - t0 });
        await sleep(2000 * attempt * attempt);
        continue;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${raw.slice(0, 300)}`);
      const body = JSON.parse(raw);
      const content: string = body.choices?.[0]?.message?.content ?? "";
      try {
        const parsed = parseJsonLoose(content) as T;
        trace.llm_calls.push({ stage, attempt, messages: msgs, raw_response: content, parsed_ok: true, ms: Date.now() - t0, usage: body.usage });
        return parsed;
      } catch {
        trace.llm_calls.push({ stage, attempt, messages: msgs, raw_response: content, parsed_ok: false, error: "invalid JSON", ms: Date.now() - t0, usage: body.usage });
        if (jsonRetryUsed) throw new Error(`${stage}: model returned invalid JSON twice`);
        jsonRetryUsed = true;
        msgs = [...msgs, { role: "assistant", content }, { role: "user", content: "That was not valid JSON. Reply with only the JSON object described, nothing else." }];
      }
    } catch (e) {
      const err = e as Error;
      if (/invalid JSON twice/.test(err.message)) throw err;
      trace.llm_calls.push({ stage, attempt, messages: msgs, raw_response: raw.slice(0, 2000), parsed_ok: false, error: err.message, ms: Date.now() - t0 });
      if (attempt === 4) throw err;
      await sleep(1500 * attempt);
    }
  }
  throw new Error(`${stage}: LLM call failed after retries`);
}
