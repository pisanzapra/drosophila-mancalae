#!/bin/sh
# Train every fly again and rebuild the page: sh train/all.sh <seconds per fly> [runs at once, default 6]
cd "$(dirname "$0")/.." || exit 1
SEC=${1:?give the seconds per fly, for example 600}
{ for n in 2 3 4 5; do for x in 0 1; do for f in $(seq "$n"); do echo "$n $x $SEC $f"; done; done; echo "$n 0 $SEC shuffle"; done; } |
  nice -n 10 xargs -P "${2:-6}" -I{} sh -c 'node train/train.js {}' && node build.js && echo "All flies trained, page rebuilt."
