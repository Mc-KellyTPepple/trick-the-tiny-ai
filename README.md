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
