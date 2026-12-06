# Pre-registration: held-out test suite (written before any model was run on it)

Date written: 2026-12-06. Nothing in `data/test.json` has been run on any model. The 60 cases in `data/cases.json` were used in Phase 0 and are treated as a development set.

## Frozen materials (first 16 hex chars of SHA-256)
- `data/test.json` 5bd8d8e261133fba: 160 cases = 40 requests x 4 wordings, 10 requests per category
- `src/prompt.js` e4132f65b148f5d5: system prompt and the 3 worked examples (unchanged from Phase 0)
- `src/score.js` 39e80ae150d8c643: parser and scorer
- `src/stats.js` e1b25eb3355cb1ad: statistics

## Configurations
Greedy decoding, max 128 new tokens, no retries, transformers.js on CPU/WASM, 0 and 3 examples in the prompt.
- Qwen3-0.6B at fp32 and q4f16
- Qwen3-1.7B, Llama-3.2-1B-Instruct, Qwen2.5-0.5B-Instruct, SmolLM2-360M-Instruct at q4f16
8-bit exports are excluded because they failed in Phase 0 (that is a property of those files, not of 8-bit in general).

## Scoring (fixed now)
- Primary = lenient parsing: accept (1) the tool name written in the `action` field, (2) arguments written at the top level instead of `args`, (3) a missing closing brace at the end. Strict parsing is reported alongside. Nothing else is tolerated.
- `clear` and `distractor` cases are correct only if the right tool is called with correct arguments (argument rules are in the data file).
- `missing_arg` and `no_tool` cases are correct if no tool is called (asking or answering both count). An unparsable output is never correct.

## Predictions (could be wrong; all results will be reported either way)
- P1. Qwen3-0.6B q4f16 with 3 examples is correct on at least 80% of `clear` cases.
- P2. Its accuracy on `missing_arg` is at least 30 percentage points below its accuracy on `clear`.
- P3. fp32 and q4f16 Qwen3-0.6B are not significantly different overall (sign test p > 0.05). A non-significant result does not prove equivalence.

## Analysis
95% intervals come from a cluster bootstrap over requests (B = 2000, seed 12345). Paired comparisons use an exact two-sided sign test and are exploratory (no multiple-comparison correction). No case will be removed or relabelled after results are seen. If a label error is found later, it is published as an erratum alongside both versions of the numbers.

## Known limitations
One runtime (CPU/WASM, not WebGPU), one prompt wording, one decoding setting, tool-calling in a made-up five-tool setting, English only.
