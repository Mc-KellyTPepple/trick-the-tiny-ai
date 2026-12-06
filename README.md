# trick-the-tiny-ai (Phase 0)

Question: can tiny, quantized language models (under about 1B parameters) decide *when to call a tool and when not to*,
well enough to build an honest, fun "trick the tiny AI" game on top of them?

This repo holds the feasibility test, not the game.

- `data/cases.json`: 60 cases, 15 per category
  - `clear`: a tool fits and every argument is given
  - `distractor`: a tool fits but the wording is tempting or needs a conversion (hours to minutes, percentages)
  - `missing_arg`: a tool fits but a required argument is missing, so the right move is to ask, not to guess
  - `no_tool`: nothing fits, so the right move is not to call a tool
- `src/score.js`: parser and scorer (dependency-free, unit-tested)
- `src/run.js`: runs one model at q4 and q8, with 0 and 3 examples in the prompt, greedy decoding
- `src/aggregate.js`: summary table and the go/no-go gate

Runs happen in GitHub Actions on CPU (WASM) with transformers.js. The suite's labels were written before any model was run.

## Go/no-go gate

A configuration is "playable" if at least 90% of outputs parse, at least 60% of `clear` cases are right, and the model both
succeeds and fails (at least 2 each of 15) in at least 3 of 4 categories. A model that is always right or always wrong would make a poor game.

## Limits of this phase

Small suite, one prompt style per shot count, no thinking mode, single run (greedy decoding is deterministic given a fixed stack).
Results are for a CPU/WASM runtime; WebGPU in a browser can differ slightly.

## Phase 0 results (60 cases, CPU/WASM, greedy decoding)

Full tables: `results/summary.md` (strict scoring), `results/lenient/summary.md` (lenient), `results/extra/` (fp32 and q4f16 runs).

**Scoring caveat, stated up front.** The strict scorer requires the exact protocol. After seeing the raw outputs I added a
lenient mode (tool name written in the `action` field, arguments at the top level, a missing closing brace). Lenient rules
were chosen *after* looking at the outputs, so both modes are reported. Gate thresholds were not changed.
Strict scoring says NO-GO (best format rate 88% against a 90% threshold). Lenient scoring says GO.

| model | precision | shots | clear | distractor | missing_arg | no_tool | overall [95% CI] | file |
|---|---|---|---|---|---|---|---|---|
| Qwen3-0.6B | fp32 | 3 | 100% | 67% | 13% | 60% | 60% [47-71] | 2.4 GB |
| Qwen3-0.6B | q4f16 | 3 | 100% | 60% | 33% | 67% | 65% [52-76] | 570 MB |
| Qwen3-0.6B | q4 | 3 | 100% | 60% | 33% | 67% | 65% [52-76] | 919 MB |
| Llama-3.2-1B | q4 | 3 | 73% | 33% | 13% | 40% | 40% [29-53] | larger, ~10 s/case |
| Qwen2.5-0.5B | q4 | 3 | 40% | 20% | 33% | 47% | 35% [24-48] | |
| SmolLM2-360M | q4 | 3 | 13% | 0% | 73% | 67% | 38% [27-51] | |

What it shows (lenient scoring):
- Qwen3-0.6B is the only small model good enough: it makes the right call on every clear request, but it often calls a tool when it should ask or stay out
  (`missing_arg` 13-53%, `distractor` 47-67%). That gap is the material for the game.
- 4-bit (q4 and q4f16) is statistically indistinguishable from fp32 on this suite. With 15 cases per category, differences under ~25 points are within noise.
- Every 8-bit (q8) export tested behaved badly (Llama q8 produced nonsense; Qwen3 q8 ignored the no-think switch). That is a property of these particular ONNX files
  on this runtime, not evidence about INT8 in general.
- The q4 re-run in the second job reproduced the first run exactly (greedy decoding is deterministic on a fixed stack).
- SmolLM2-360M's `missing_arg` and `no_tool` scores come from it almost never calling a tool, not from judgment.

Not yet measured: WebGPU in a real browser, mobile devices, thinking mode, more than one prompt wording.

## Test-suite results (160 held-out cases, pre-registered; see PREREG.md and results/test/summary.md)

Pre-registered predictions, all three held:
- P1 (Qwen3-0.6B q4f16, 3 examples, at least 80% on `clear`): 98% [93-100].
- P2 (`missing_arg` at least 30 points below `clear`): 40% vs 98%, a 58-point gap.
- P3 (fp32 vs q4f16 not significantly different): sign test p = 0.18 (0 examples) and 0.26 (3 examples). Not significant is not the same as equivalent.

Findings (exploratory unless stated):
- **Calling a tool is the easy part; knowing when not to is the hard part.** Qwen3-0.6B gets 90-98% of clear requests right but 40-55% of requests with a missing argument.
- **Worked examples in the prompt trade abstention for calls.** For both Qwen3 sizes, adding 3 examples raised correct calls but lowered `missing_arg` accuracy (Qwen3-1.7B: 90% to 45%; its forced-call rate went from 5% to 28%).
  This was not pre-registered and the overall difference for Qwen3-0.6B is not significant (p = 1.0), so treat it as a lead to test, not a result.
- **A bigger model did not clearly help overall:** Qwen3-1.7B vs 0.6B at 3 examples, p = 0.63. At 0 examples, 1.7B was far better at abstaining (5% forced calls).
- **4-bit looks no worse than fp32** within what 160 cases can detect.
- **Behaviour is fragile across wordings:** even the best configurations handle all 4 wordings correctly for only about half of the requests (20/40 at best).
- **Strict scoring understates the Qwen3 models** (53-64% vs 72-73% lenient) because of format slips, not wrong decisions.
- **Some "accuracy" is just never calling.** SmolLM2-360M with examples scores 41% overall with 0% on `clear`, by refusing almost everything. Read the per-category columns, not the overall score.
- Dev-set (60 cases) and test-set results agree for Qwen3-0.6B (about 65-72%).

Limits: CPU/WASM rather than WebGPU, one prompt wording, English only, a made-up five-tool setting, no multiple-comparison correction.
Bootstrap intervals collapse to a point when a model is perfect on a category (for example `no_tool`, 40/40).
