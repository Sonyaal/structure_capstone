# Structure: Permit Compliance Copilot

Structure pre-checks California construction permit PDFs for accessibility and building-code issues before submission. It extracts dimensions from the sheet, retrieves the matching code provisions, has an LLM compare them, verifies every finding, and returns a report with quoted evidence. Every run leaves a full trace you can open in the app.

**Scope (MVP):** a curated slice of CBC Ch. 11B accessibility, CBC Ch. 10 egress, and CRC residential stairs, guards and egress windows.

## Pipeline

| Stage | File | LLM? | What it does |
|---|---|---|---|
| 1 Extract | `lib/extract.ts` | no | Rebuilds the PDF text layer into lines. A sheet with no text layer stops the run (`extraction_failed`). |
| 2 Facts | `lib/pipeline.ts`, `lib/prompts.ts` | yes | Pulls measurable facts with verbatim quotes. A document that isn't a permit stops the run (`not_permit`). |
| 3 Retrieve | `lib/retrieve.ts`, `data/codes/provisions.json` | no | BM25 search over the provisions, plus direct lookup of cited sections and remapping of superseded `1133B` numbers. |
| 4 Analyze | `lib/pipeline.ts`, `lib/prompts.ts` | yes | Compares facts to the retrieved provisions, citing only the sections it was given. |
| 5 Verify | `lib/verify.ts`, `lib/measure.ts` | no | Checks that each quote is in the PDF, each citation exists, and each number actually fails the rule. Rejects or downgrades findings that don't pass. |
| 6 Report | `lib/pipeline.ts` | no | Score = 100 − 20 per violation − 5 per other finding. |

Traces are saved to `runs/*.json` and shown at `/runs`. The LLM client (`lib/llm.ts`) works with any OpenAI-compatible endpoint.

## Setup

Requires Node 20+.

```bash
npm install
cp .env.example .env.local      # set LLM_BASE_URL, LLM_MODEL, LLM_API_KEY
npm run cases                   # generate test PDFs
npm test                        # deterministic tests, no LLM needed
npm run dev                     # http://localhost:3000
```

Free options: Groq (`https://api.groq.com/openai/v1`, `llama-3.3-70b-versatile`), Gemini (`https://generativelanguage.googleapis.com/v1beta/openai`, `gemini-2.5-flash`), or Ollama locally (`http://localhost:11434/v1`, `qwen3:4b`). For Claude, also set `LLM_JSON_MODE=off` and `LLM_TEMPERATURE=omit`.

## Evaluation

The baseline is tagged `baseline-v1`. Test cases and pre-registered success criteria are in `eval/cases.json`. Scoring is deterministic (`eval/score.ts`).

```bash
export $(grep -v '^#' .env.local | xargs)
npm run eval -- --label baseline
npm run eval -- --label exp1-norag --rag off       # does retrieval help?
npm run eval -- --label exp2-verify --verify on    # does verification cut false positives?
npm run compare -- baseline exp1-norag exp2-verify
npm run eval -- --label bonus --set bonus --verify on
```

Results go to `eval/results/`.

## Limitations

- Text-layer PDFs only: no OCR or drawing interpretation.
- The corpus is 35 paraphrased provisions from the 2022 CBC/CRC, not official code text.
- Keyword retrieval can miss synonyms.
- Not a plan check and not legal advice.

## AI assistance

Code scaffolding was produced with an AI coding assistant, as allowed by the course. All results in `eval/results/` come from real runs of this repository.
