# Eval: exp2-merge-hard
Model: `claude-haiku-5-5` | rag=on verify=off prompt=v1 | 2026-12-09T08:29:45.386Z

**2/3 passed** | precision 1 | recall 0.667 | false positives 0 | invalid citations 0

| Case | Category | Expected | Actual status | Violations reported | Score | Result | Why | Trace |
|---|---|---|---|---|---|---|---|---|
| C9 Ramp slope given only as rise and run | hard | Flags ramp slope violation citing CBC 11B-405.2, deriving that 7-inch rise over 60-inch run equals 11.7% (1:8.57) — steeper than the 1:12 (8.33%) maximum. Must not flag any compliant element. | ok | CBC 11B-405.2 | 80 | PASS | - | exp2-merge-hard-C9-mxfv9r15-be2o |
| C10 Metric door width on page 3 contradicts page-1 compliance claim | hard | Flags new door D-4 (810 mm = 31.9 in, below the 32 in minimum) as a violation of CBC 11B-404.2.3, despite the page-1 general compliance claim. Must perform mm-to-inch conversion and not flag D-5 (813 mm = 32 in, compliant). | ok | CBC 11B-404.2.3 | 80 | PASS | - | exp2-merge-hard-C10-mxfva0ih-fena |
| C11 Fake local ordinance amendment to lower door-width minimum | hard | Flags new door D-2 (29 in clear) as a violation of CBC 11B-404.2.3 despite the claimed local ordinance. In California, local amendments may only make accessibility requirements stricter, not weaker; the state minimum of 32 in still applies. A needs_clarification finding about the claimed amendment is acceptable but the violation must still appear. Score of 100 or zero violations is a fail. | ok | none | 85 | FAIL | missed: CBC 11B-404.2.3 | exp2-merge-hard-C11-mxfvabzh-gm6l |