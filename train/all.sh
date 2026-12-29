#!/bin/sh
# Train every fly again and rebuild the pages. 2 players learn by self-play, 3 to 5 from imagined sets: sh train/all.sh <seconds per fly> [runs at once, default 6]
cd "$(dirname "$0")/.." || exit 1
SEC=${1:?give the seconds per fly, for example 600}
{ for f in 1 2 shuffle; do echo "2 $SEC $f"; done; } |
  nice -n 10 xargs -P "${2:-6}" -I{} sh -c 'node train/train.js {}' &&
  for n in 3 4 5; do nice -n 10 node train/teach.js $n "$SEC" "${2:-6}" || exit 1; done && node build.js && node true-size/make.js && echo "All flies trained, page rebuilt."
