#!/bin/sh
# Stage B: every pair of the corpus, each as the original and every mutant, three runs each, one at a time.
# usage: eval/stage-b.sh <model> <results.jsonl>
set -u
# a model whose world grows without bound must not hold the stage: each Maude run gets two minutes
export SPEC_PROOF_MAUDE_TIMEOUT_MS="${SPEC_PROOF_MAUDE_TIMEOUT_MS:-120000}"
MODEL="$1"
RESULTS="$2"
cd "$(dirname "$0")/.."
for repetition in 1 2 3; do
  for pair in eval/corpus/*/; do
    for variant in original $(node -e 'for (const each of require(process.argv[1])) console.log(each.name)' "$PWD/${pair}mutants.json"); do
      echo "[spec-proof] $(basename "$pair")/$variant #$repetition"
      node "${SPEC_PROOF_EVAL_CLI:-dist/eval/cli.js}" run "${pair%/}" "$variant" "$repetition" "$MODEL" "$RESULTS"
    done
  done
done
node "${SPEC_PROOF_EVAL_CLI:-dist/eval/cli.js}" summary "$RESULTS"
