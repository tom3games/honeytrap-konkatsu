#!/bin/zsh
cd "$(dirname "$0")"
for k in minori reina yui sayaka akari; do ./gen.sh $k & done; wait
for k in himari tsubasa shizuka bg collapse; do ./gen.sh $k & done; wait
for k in minori_r reina_r yui_r sayaka_r akari_r; do ./gen.sh $k & done; wait
for k in himari_r tsubasa_r shizuka_r; do ./gen.sh $k & done; wait
echo ALLDONE
