#!/bin/sh
# Rebuild the whole site after any change to yatras.csv or tools/. Running it twice must change nothing the second time.
set -e
cd "$(dirname "$0")/.."
for t in build_pages new_yatras flights meals hotels "sync_yatras --write" levels footer images seo; do
  set -- $t; python3 "tools/$1.py" $2 > /dev/null || { echo "failed: $1"; exit 1; }
done
echo rebuilt
