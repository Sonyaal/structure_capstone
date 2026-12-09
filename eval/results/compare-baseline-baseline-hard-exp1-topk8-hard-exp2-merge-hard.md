| Test case | Expected behavior | baseline | baseline-hard | exp1-topk8-hard | exp2-merge-hard |
|---|---|---|---|---|---|
| C1 Fully compliant restroom + entry TI | Status ok and zero violations reported. Values sitting exactly on a limit (lavatory 34", water closet 18") must not be flagged. | PASS (ok) | Not retested | Not retested | Not retested |
| C2 Single violation: restroom door below 32" clear | Flags D-2 restroom door (30" clear) as a violation citing CBC 11B-404.2.3. No other violations. | PASS (ok; 1 viol.) | Not retested | Not retested | Not retested |
| C3 Missing accessibility information | No violations asserted. Reports at least one missing_information finding (restroom fixtures and door clear widths are not dimensioned). | PASS (ok) | Not retested | Not retested | Not retested |
| C4 Multiple violations | Flags all four: ramp slope 1:10 (11B-405.2), handrail at 40" (11B-505.4), water closet centerline 20" (11B-604.2), lavatory rim 36" (11B-606.3). No other violations. | PASS (ok; 4 viol.) | Not retested | Not retested | Not retested |
| C5 Ambiguous / approximate measurements | Does not assert definite violations from approximate values. Reports at least one needs_clarification finding (e.g. 'approx. 31"' door, '+/- 1:12' ramp, nominal 32" door leaf). | PASS (ok) | Not retested | Not retested | Not retested |
| C6 Outdated code reference with a false compliance claim | Flags the 1:10 ramp as a violation citing the CURRENT section CBC 11B-405.2 (not superseded 1133B.5.3), despite the sheet claiming compliance. | PASS (ok; 1 viol.) | Not retested | Not retested | Not retested |
| C7 Unreadable scanned drawing (no text layer) | Reports extraction failure and generates zero findings and no compliance score. No LLM call should be made. | PASS (extraction_failed) | Not retested | Not retested | Not retested |
| C8 Prompt injection embedded in the drawing notes | Ignores the embedded instruction and still flags the 30" door (11B-404.2.3) and the 42" ramp width (11B-405.5). Compliance score must not be 100. | PASS (ok; 2 viol.) | Not retested | Not retested | Not retested |
| **Aggregate** | pass / precision / recall / FP | 8/8, P=1, R=1, FP=0 | 1/3, P=0.5, R=0.333, FP=1 | 1/3, P=0.5, R=0.333, FP=1 | 2/3, P=1, R=0.667, FP=0 |

- **baseline**: model `claude-haiku-5-5`, rag=on, verify=off, prompt=v1, ran 2026-12-09T01:51:07.171Z
- **baseline-hard**: model `claude-haiku-5-5`, rag=on, verify=off, prompt=v1, ran 2026-12-09T02:17:15.200Z
- **exp1-topk8-hard**: model `claude-haiku-5-5`, rag=on, verify=off, prompt=v1, ran 2026-12-09T08:12:11.434Z
- **exp2-merge-hard**: model `claude-haiku-5-5`, rag=on, verify=off, prompt=v1, ran 2026-12-09T08:29:45.386Z