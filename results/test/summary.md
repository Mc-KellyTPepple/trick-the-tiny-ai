# Test-suite results (held out, pre-registered)

160 cases = 40 requests x 4 wordings (10 requests per category). Primary scoring is lenient (fixed in PREREG.md before any run); strict is shown alongside.
Intervals are 95% cluster-bootstrap intervals (resampling whole requests, not single wordings). `forced calls` = share of missing_arg + no_tool cases where the model called a tool anyway.
`requests fully right` = requests where all 4 wordings were handled correctly.

| model | precision | shots | parsable | clear | distractor | missing_arg | no_tool | overall (lenient) | overall (strict) | forced calls | requests fully right |
|---|---|---|---|---|---|---|---|---|---|---|---|
| llama3.2-1b | q4f16 | 0 | 88% | 80% [60%-95%] | 48% [25%-73%] | 3% [0%-8%] | 13% [3%-25%] | 36% [23%-49%] | 8% [4%-13%] | 69% | 9/40 |
| llama3.2-1b | q4f16 | 3 | 88% | 75% [63%-88%] | 50% [28%-73%] | 15% [8%-23%] | 30% [18%-45%] | 43% [33%-53%] | 28% [19%-38%] | 56% | 4/40 |
| qwen2.5-0.5b | q4f16 | 0 | 78% | 78% [65%-88%] | 33% [13%-55%] | 8% [0%-18%] | 13% [5%-20%] | 33% [21%-44%] | 5% [2%-9%] | 60% | 4/40 |
| qwen2.5-0.5b | q4f16 | 3 | 92% | 48% [23%-73%] | 20% [3%-43%] | 40% [20%-60%] | 50% [30%-70%] | 39% [28%-51%] | 31% [20%-43%] | 43% | 7/40 |
| qwen3-0.6b | fp32 | 0 | 100% | 95% [88%-100%] | 57% [40%-75%] | 53% [43%-63%] | 100% [100%-100%] | 76% [67%-85%] | 55% [43%-67%] | 24% | 20/40 |
| qwen3-0.6b | fp32 | 3 | 100% | 100% [100%-100%] | 65% [43%-83%] | 18% [5%-33%] | 90% [75%-100%] | 68% [55%-80%] | 55% [43%-68%] | 46% | 21/40 |
| qwen3-0.6b | q4f16 | 0 | 98% | 90% [83%-98%] | 55% [35%-73%] | 55% [40%-73%] | 90% [83%-98%] | 73% [64%-81%] | 53% [41%-64%] | 25% | 14/40 |
| qwen3-0.6b | q4f16 | 3 | 98% | 98% [93%-100%] | 63% [43%-80%] | 40% [23%-57%] | 88% [73%-100%] | 72% [61%-81%] | 64% [53%-74%] | 33% | 18/40 |
| qwen3-1.7b | q4f16 | 0 | 97% | 88% [75%-98%] | 48% [30%-65%] | 90% [78%-100%] | 88% [80%-95%] | 78% [69%-86%] | 77% [68%-86%] | 5% | 20/40 |
| qwen3-1.7b | q4f16 | 3 | 94% | 98% [93%-100%] | 80% [68%-93%] | 45% [25%-65%] | 75% [63%-88%] | 74% [65%-83%] | 74% [65%-83%] | 28% | 18/40 |
| smollm2-360m | q4f16 | 0 | 16% | 20% [0%-45%] | 8% [0%-20%] | 0% [0%-0%] | 0% [0%-0%] | 7% [1%-14%] | 1% [0%-2%] | 10% | 1/40 |
| smollm2-360m | q4f16 | 3 | 93% | 0% [0%-0%] | 5% [0%-15%] | 85% [70%-98%] | 75% [63%-88%] | 41% [28%-54%] | 41% [28%-54%] | 10% | 9/40 |

## Paired comparisons (same cases, exact sign test; no multiple-comparison correction, treat as exploratory)
- Qwen3-0.6B fp32 vs q4f16 (0 shots): first-only correct 10, second-only correct 4, exact sign-test p = 0.180
- Qwen3-0.6B fp32 vs q4f16 (3 shots): first-only correct 7, second-only correct 13, exact sign-test p = 0.263
- Qwen3-0.6B q4f16: 0 shots vs 3 shots: first-only correct 12, second-only correct 11, exact sign-test p = 1.000
- Qwen3-1.7B vs Qwen3-0.6B (q4f16, 3 shots): first-only correct 21, second-only correct 17, exact sign-test p = 0.627
