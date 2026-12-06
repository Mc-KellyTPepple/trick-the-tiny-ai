# Phase 0 results

60 cases (15 per category), greedy decoding, CPU/WASM via transformers.js. `clear` and `distractor` should produce the right call; `missing_arg` and `no_tool` should NOT produce a tool call.

| model | dtype | shots | format ok (recovered / strict) | clear | distractor | missing_arg | no_tool | overall [95% CI] | ms/case | playable |
|---|---|---|---|---|---|---|---|---|---|---|
| qwen3-0.6b-b | fp32 | 0 | 100% / 100% | 93% (14/15) | 47% (7/15) | 53% (8/15) | 100% (15/15) | 73% [61%-83%] | 5038 | no |
| qwen3-0.6b-b | fp32 | 3 | 97% / 97% | 100% (15/15) | 67% (10/15) | 13% (2/15) | 60% (9/15) | 60% [47%-71%] | 6553 | yes |
| qwen3-0.6b-b | q4f16 | 0 | 97% / 97% | 93% (14/15) | 53% (8/15) | 40% (6/15) | 87% (13/15) | 68% [56%-79%] | 4249 | yes |
| qwen3-0.6b-b | q4f16 | 3 | 98% / 97% | 100% (15/15) | 60% (9/15) | 33% (5/15) | 67% (10/15) | 65% [52%-76%] | 5008 | yes |

Gate: GO - at least one configuration is playable

Playable = >=90% parsable outputs AND >=60% on `clear` AND both successes and failures (>=2 each) in at least 3 of 4 categories.
