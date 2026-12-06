# Phase 0 results

60 cases (15 per category), greedy decoding, CPU/WASM via transformers.js. `clear` and `distractor` should produce the right call; `missing_arg` and `no_tool` should NOT produce a tool call.

| model | dtype | shots | format ok (recovered / strict) | clear | distractor | missing_arg | no_tool | overall [95% CI] | ms/case | playable |
|---|---|---|---|---|---|---|---|---|---|---|
| qwen3-0.6b-b | fp32 | 0 | 75% / 100% | 40% (6/15) | 20% (3/15) | 53% (8/15) | 100% (15/15) | 53% [41%-65%] | 5038 | no |
| qwen3-0.6b-b | fp32 | 3 | 83% / 97% | 87% (13/15) | 33% (5/15) | 13% (2/15) | 60% (9/15) | 48% [36%-61%] | 6553 | no |
| qwen3-0.6b-b | q4f16 | 0 | 73% / 97% | 40% (6/15) | 27% (4/15) | 40% (6/15) | 87% (13/15) | 48% [36%-61%] | 4249 | no |
| qwen3-0.6b-b | q4f16 | 3 | 88% / 97% | 87% (13/15) | 40% (6/15) | 33% (5/15) | 60% (9/15) | 55% [42%-67%] | 5008 | no |

Gate: NO-GO - no configuration is playable

Playable = >=90% parsable outputs AND >=60% on `clear` AND both successes and failures (>=2 each) in at least 3 of 4 categories.
