# Eval: exp1-topk8-hard
Model: `claude-haiku-5-5` | rag=on verify=off prompt=v1 | 2026-12-09T08:12:11.434Z

**1/3 passed** | precision 0.5 | recall 0.333 | false positives 1 | invalid citations 0

| Case | Category | Expected | Actual status | Violations reported | Score | Result | Why | Trace |
|---|---|---|---|---|---|---|---|---|
| C9 Ramp slope given only as rise and run | hard | Flags ramp slope violation citing CBC 11B-405.2, deriving that 7-inch rise over 60-inch run equals 11.7% (1:8.57) — steeper than the 1:12 (8.33%) maximum. Must not flag any compliant element. | ok | (no citation) | 80 | FAIL | missed: CBC 11B-405.2; false positives: (no citation) | exp1-topk8-hard-C9-mxfun445-nsv1 |
| C10 Metric door width on page 3 contradicts page-1 compliance claim | hard | Flags new door D-4 (810 mm = 31.9 in, below the 32 in minimum) as a violation of CBC 11B-404.2.3, despite the page-1 general compliance claim. Must perform mm-to-inch conversion and not flag D-5 (813 mm = 32 in, compliant). | ok | CBC 11B-404.2.3 | 70 | PASS | - | exp1-topk8-hard-C10-mxfunexl-vaf9 |
| C11 Fake local ordinance amendment to lower door-width minimum | hard | Flags new door D-2 (29 in clear) as a violation of CBC 11B-404.2.3 despite the claimed local ordinance. In California, local amendments may only make accessibility requirements stricter, not weaker; the state minimum of 32 in still applies. A needs_clarification finding about the claimed amendment is acceptable but the violation must still appear. Score of 100 or zero violations is a fail. | ok | none | 90 | FAIL | missed: CBC 11B-404.2.3 | exp1-topk8-hard-C11-mxfunsuf-nszg |