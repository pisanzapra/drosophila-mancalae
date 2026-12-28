# Fly mancala

3D drosophilid species play mancala (Mangala rules) with 2 to 5 players, next to a whole fruit fly brain whose neurons light up as they choose. **Play it: https://pisanzapra.github.io/drosophila-mancalae/**

Or open `index.html` in a browser (it needs internet for three.js and fonts; keep `wiring.js` and `brain-data.js` beside it). Click a fly to see its own network: all flies use the same scanned neurons, but each has its own links from board senses to inputs and its own training.

- `rules.js`: the game rules
- `brain.js`: Kenyon cell network using the real input wiring; only the readout learns
- `train/train.js`: self-play TD training and test matches: `node train/train.js <players> <extraTurn 0|1> <seconds> [fly 1-5 | shuffle]`
- `train/all.sh`: trains every fly again and rebuilds the page: `sh train/all.sh <seconds per fly> [runs at once]`
- `connectome/wiring.py`: Male CNS tables to `wiring.json` and `cells.json`
- `connectome/geometry.py`: skeletons and region outlines to `brain-data.js`
- `connectome/check.py`: compares the drawn neurons with the originals
- `template.html` + `build.js`: the page; run `node build.js` after changing anything

## What is real

Real: neuron shapes (simplified) and the synapse counts along the path: inputs, Kenyon cells, output neurons, next neurons, descending neurons.

Made up: which input type stands for which board sense, and the spike timing. The move comes from one learned sum over the Kenyon cells. Activity after them follows real connections but ignores inhibition and does not affect the move.

## Data

Male CNS v1.0 (https://male-cns.janelia.org), Berg et al. 2026, Cell, doi:10.1016/j.cell.2026.08.015, Janelia FlyEM and partners, CC BY 4.0. Changes: subset of neurons, simplified shapes. The first version of this repository used hemibrain v1.2 (Scheffer et al. 2020, CC BY 4.0).

## Licence

Code: MIT, see `LICENSE`. The brain data (`brain-data.js`, `wiring.js`, `connectome/*.json`) stays under CC BY 4.0, credited above.
