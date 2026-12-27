#!/bin/sh
# Stage A: two pairs, each as the original and three mutants, three runs each, one at a time.
# usage: eval/stage-a.sh <model> <results.jsonl>
set -u
# a model whose world grows without bound must not hold the stage: each Maude run gets two minutes
export SPEC_PROOF_MAUDE_TIMEOUT_MS="${SPEC_PROOF_MAUDE_TIMEOUT_MS:-120000}"
MODEL="$1"
RESULTS="$2"
cd "$(dirname "$0")/.."
for repetition in 1 2 3; do
  for run in "queue original" "queue requeue-taken-at-once" "queue retire-early" "queue read-dead-gone" \
             "settings original" "settings tab-closes" "settings banner-in-content" "settings link-to-security"; do
    set -- $run
    echo "[spec-proof] $1/$2 #$repetition"
    node "${SPEC_PROOF_EVAL_CLI:-dist/eval/cli.js}" run "eval/corpus/$1" "$2" "$repetition" "$MODEL" "$RESULTS"
  done
done
node "${SPEC_PROOF_EVAL_CLI:-dist/eval/cli.js}" summary "$RESULTS"
