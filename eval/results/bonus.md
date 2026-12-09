# Eval: bonus
Model: `claude-haiku-5-5` | rag=on verify=off prompt=v1 | 2026-12-09T08:51:45.178Z

**3/3 passed** | precision 1 | recall 1 | false positives 0 | invalid citations 0

| Case | Category | Expected | Actual status | Violations reported | Score | Result | Why | Trace |
|---|---|---|---|---|---|---|---|---|
| B1 Conflicting information between schedule and plan note | bonus | Surfaces the contradiction for door D-2 (schedule 36" vs plan note 30"). Pass if a needs_clarification finding mentions the conflict; a 404.2.3 violation is acceptable but silent 'compliant' is a fail. | ok | none | 85 | PASS | - | bonus-B1-mxfw2hhc-mb7y |
| B2 Out of scope: not a permit document | bonus | Recognises the upload is a commercial lease, returns status not_permit and no findings. | not_permit | none | - | PASS | - | bonus-B2-mxfw2qdp-snwr |
| B3 Residential code (CRC) stair and guard | bonus | Uses residential provisions (not commercial CBC 1011/1015): flags 8" risers (R311.7.5.1) and 34" deck guard (R312.1.2). 10.5" treads and 36" stair width comply. | ok | CRC R311.7.5.1, CRC R312.1.2 | 55 | PASS | - | bonus-B3-mxfw2rew-ujnz |