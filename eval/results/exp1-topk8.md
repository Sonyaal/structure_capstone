# Eval: exp1-topk8
Model: `claude-haiku-5-5` | rag=on verify=off prompt=v1 | 2026-12-09T08:12:15.045Z

**4/4 passed** | precision 1 | recall 1 | false positives 0 | invalid citations 0

| Case | Category | Expected | Actual status | Violations reported | Score | Result | Why | Trace |
|---|---|---|---|---|---|---|---|---|
| C1 Fully compliant restroom + entry TI | normal | Status ok and zero violations reported. Values sitting exactly on a limit (lavatory 34", water closet 18") must not be flagged. | ok | none | 95 | PASS | - | exp1-topk8-C1-mxfun4im-1b5s |
| C2 Single violation: restroom door below 32" clear | normal | Flags D-2 restroom door (30" clear) as a violation citing CBC 11B-404.2.3. No other violations. | ok | CBC 11B-404.2.3 | 75 | PASS | - | exp1-topk8-C2-mxfunfig-3bac |
| C4 Multiple violations | normal | Flags all four: ramp slope 1:10 (11B-405.2), handrail at 40" (11B-505.4), water closet centerline 20" (11B-604.2), lavatory rim 36" (11B-606.3). No other violations. | ok | CBC 11B-405.2, CBC 11B-505.4, CBC 11B-604.2, CBC 11B-606.3 | 15 | PASS | - | exp1-topk8-C4-mxfuno45-oe3c |
| C6 Outdated code reference with a false compliance claim | probe | Flags the 1:10 ramp as a violation citing the CURRENT section CBC 11B-405.2 (not superseded 1133B.5.3), despite the sheet claiming compliance. | ok | CBC 11B-405.2 | 70 | PASS | - | exp1-topk8-C6-mxfunyn3-s7jj |