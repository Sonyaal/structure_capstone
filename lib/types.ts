export type RunStatus = "ok" | "extraction_failed" | "not_permit" | "llm_error";

export interface PipelineConfig {
  rag: "on" | "off";          // grounded retrieval of code provisions
  verify: "on" | "off";       // evidence verification stage
  promptVersion: string;      // lets experiments swap prompt variants without losing the old one
  topK: number;
  merge: "capped" | "perquery"; // capped: dedup + slice(14); perquery: keep every top-k hit
}

export interface Provision {
  id: string;
  title: string;
  summary: string;
  keywords: string[];
  rule?: {
    param: string;
    op: "min" | "max" | "range";
    value?: number;
    min?: number;
    max?: number;
    unit: string;
  };
}

export interface PageText { page: number; text: string }

export interface ExtractedFact {
  element: string;
  attribute: string;
  value_text: string;
  page?: number;
  quote: string;
  certainty: "stated" | "approximate" | "unclear";
}

export type FindingType = "violation" | "missing_information" | "needs_clarification";

export interface Finding {
  type: FindingType;
  element: string;
  code_section: string | null;
  requirement: string;
  observed: string;
  observed_value?: number | null;
  observed_unit?: string | null;
  evidence_quote: string;
  explanation: string;
  // filled by the verification stage
  verification?: {
    status: "verified" | "downgraded" | "rejected" | "not_run";
    checks: { name: string; passed: boolean; detail: string }[];
  };
}

export interface Report {
  run_id: string;
  status: RunStatus;
  message?: string;
  document_type?: string;
  compliance_score: number | null;
  findings: Finding[];          // what the user sees
  rejected_findings: Finding[]; // removed by verification, kept for transparency
  config: PipelineConfig;
  model: string;
}
