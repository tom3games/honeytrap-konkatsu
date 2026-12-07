#!/bin/zsh
# 1枚生成。gen.sh <名前>。_1〜_3 は元の人物（_なし）を参照に渡す
k=$1; P="$(cd "$(dirname "$0")" && pwd)"; cd "$P/../../_art_raw/honeytrap-konkatsu"; mkdir -p raw logs; [[ -s raw/$k.png ]] && { echo "$k skip"; exit 0; }
s=1024x1536; ref=""; [[ $k == *_r || $k == *_x ]] && ref="raw/${k%_*}.png"
python3 ~/.claude/skills/3d-homepage/scripts/codex_imagegen.py raw/$k.png "$P/prompts/$k.md" ${ref:+$ref} --quality high --size $s > logs/$k.log 2>&1; echo "$k done $?"
