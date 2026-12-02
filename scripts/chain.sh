#!/bin/bash
# Cumulative Minesweeper chain: blank -> 1 -> 2a -> 2b -> 2c -> flags -> timer -> loss -> reset -> win.
# 1/2a/2b are model-driven (core game); flags/timer/loss/reset/win are deterministic overlays.
# Usage: ./scripts/chain.sh <run-index>
set -u
RUN="${1:-1}"
cd "/Volumes/T9/Codebase Intelligence Explorer"
OUT="/tmp/chain-run${RUN}"
mkdir -p "$OUT"
TEMPLATE="/Users/mehmetcihatkidiman/Desktop/BAD/blank-build-template"
SUFFIX="chain-r${RUN}"
export SHADOW_EFFORT=hard

run_stage() {
  local stage="$1"
  local tpl="$2"
  echo "=== [$RUN] $stage"
  SHADOW_STAGE="$stage" SHADOW_RUNS=1 SHADOW_TEMPLATE_DIR="$tpl" SHADOW_BASE_SUFFIX="-$SUFFIX" \
    npx tsx server/src/evalBuildStage1.ts > "$OUT/$stage.json" 2> "$OUT/$stage.err"
  tail -1 "$OUT/$stage.err"
}

run_patch() {
  local stage="$1"
  local tpl="$2"
  echo "=== [$RUN] patch:$stage"
  SHADOW_RUNS=1 SHADOW_TEMPLATE_DIR="$tpl" SHADOW_BASE_SUFFIX="-$SUFFIX" \
    npx tsx server/src/evalStagePatch.ts --stage "$stage" > "$OUT/patch-$stage.json" 2> "$OUT/patch-$stage.err"
  tail -1 "$OUT/patch-$stage.err"
}

proj_of() { node -e "const r=require('$1');console.log(r.results?r.results[0].project:r.rows[0].project)"; }

run_stage 1 "$TEMPLATE"
P=$(proj_of "$OUT/1.json")
sleep 1
run_stage 2a "$P"
P=$(proj_of "$OUT/2a.json")
sleep 1
run_stage 2b "$P"
P=$(proj_of "$OUT/2b.json")
sleep 1
run_stage 2c "$P"
P=$(proj_of "$OUT/2c.json")
sleep 1
run_patch flags "$P"
P=$(proj_of "$OUT/patch-flags.json")
sleep 1
run_patch timer "$P"
P=$(proj_of "$OUT/patch-timer.json")
sleep 1
run_patch loss "$P"
P=$(proj_of "$OUT/patch-loss.json")
sleep 1
run_patch reset "$P"
P=$(proj_of "$OUT/patch-reset.json")
sleep 1
run_patch win "$P"

echo "=== [$RUN] SUMMARY"
node -e "
const files=['1','2a','2b','2c','patch-flags','patch-timer','patch-loss','patch-reset','patch-win'];
const rows=files.map((f)=>{
  const r=require('$OUT/'+f+'.json');
  const x=r.results?r.results[0]:r.rows[0];
  return {stage:f,status:x.status,tokens:x.tokens||0,correct:x.correct};
});
const total=rows.reduce((s,r)=>s+r.tokens,0);
console.log(JSON.stringify({run:$RUN,rows,totalTokens:total,allCorrect:rows.every(r=>r.correct),allDone:rows.every(r=>r.status==='done')},null,2));
"
