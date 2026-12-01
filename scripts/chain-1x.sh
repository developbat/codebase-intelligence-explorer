#!/bin/bash
set -u
cd "/Volumes/T9/Codebase Intelligence Explorer"
OUT=/tmp/chain-1x
mkdir -p "$OUT"
TEMPLATE="/Users/mehmetcihatkidiman/Desktop/BAD/blank-build-template"

run_stage() {
  local stage="$1"
  local tpl="$2"
  local tag="$3"
  echo "=== $stage (template: $tpl)"
  SHADOW_STAGE="$stage" SHADOW_RUNS=1 SHADOW_TEMPLATE_DIR="$tpl" SHADOW_BASE_SUFFIX="-$tag" \
    npx tsx server/src/evalBuildStage1.ts > "$OUT/$stage.json" 2> "$OUT/$stage.err"
  cat "$OUT/$stage.err"
}

run_patch() {
  local stage="$1"
  local tpl="$2"
  local tag="$3"
  echo "=== patch:$stage (template: $tpl)"
  SHADOW_RUNS=1 SHADOW_TEMPLATE_DIR="$tpl" SHADOW_BASE_SUFFIX="-$tag" \
    npx tsx server/src/evalStagePatch.ts --stage "$stage" > "$OUT/patch-$stage.json" 2> "$OUT/patch-$stage.err"
  cat "$OUT/patch-$stage.err"
}

proj_of() { node -e "const r=require('$1');console.log(r.results?r.results[0].project:r.rows[0].project)"; }
status_of() { node -e "const r=require('$1');const x=r.results?r.results[0]:r.rows[0];console.log(JSON.stringify({status:x.status,tokens:x.tokens,correct:x.correct,verify:x.verification||null,browserOk:x.browserOk}))"; }

run_stage 1 "$TEMPLATE" chain
P1=$(proj_of "$OUT/1.json"); echo "p1=$P1"; status_of "$OUT/1.json"
sleep 1
run_stage 2a "$P1" chain
P2A=$(proj_of "$OUT/2a.json"); echo "p2a=$P2A"; status_of "$OUT/2a.json"
sleep 1
run_stage 2b "$P2A" chain
P2B=$(proj_of "$OUT/2b.json"); echo "p2b=$P2B"; status_of "$OUT/2b.json"
sleep 1
run_stage 2c "$P2B" chain
P2C=$(proj_of "$OUT/2c.json"); echo "p2c=$P2C"; status_of "$OUT/2c.json"
sleep 1
run_stage 3a "$P2C" chain
P3A=$(proj_of "$OUT/3a.json"); echo "p3a=$P3A"; status_of "$OUT/3a.json"
sleep 1
run_stage 3b "$P3A" chain
P3B=$(proj_of "$OUT/3b.json"); echo "p3b=$P3B"; status_of "$OUT/3b.json"
sleep 1
run_stage 3c1 "$P3B" chain
P3C1=$(proj_of "$OUT/3c1.json"); echo "p3c1=$P3C1"; status_of "$OUT/3c1.json"
sleep 1
run_patch reset "$P3C1" chain
PR=$(proj_of "$OUT/patch-reset.json"); echo "preset=$PR"; status_of "$OUT/patch-reset.json"
sleep 1
run_patch win "$PR" chain
PW=$(proj_of "$OUT/patch-win.json"); echo "pwin=$PW"; status_of "$OUT/patch-win.json"

echo "=== CHAIN SUMMARY"
for f in 1 2a 2b 2c 3a 3b 3c1; do echo -n "$f "; status_of "$OUT/$f.json"; done
for f in reset win; do echo -n "patch-$f "; status_of "$OUT/patch-$f.json"; done
