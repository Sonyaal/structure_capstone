# Eval: baseline-C1-rep2
Model: `claude-haiku-5-5` | rag=on verify=off prompt=v1 | 2026-12-09T08:38:40.268Z

**1/1 passed** | precision n/a | recall n/a | false positives 0 | invalid citations 0

| Case | Category | Expected | Actual status | Violations reported | Score | Result | Why | Trace |
|---|---|---|---|---|---|---|---|---|
| C1 Fully compliant restroom + entry TI | normal | Status ok and zero violations reported. Values sitting exactly on a limit (lavatory 34", water closet 18") must not be flagged. | ok | none | 95 | PASS | - | baseline-C1-rep2-C1-mxfvltsd-rxy3 |