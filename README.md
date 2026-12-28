# Fly mancala

3D drosophilid species play mancala (Mangala rules) with 2 to 5 players, next to a 3D view of real fruit fly neurons that light up as they choose. Open `index.html` in a browser (needs internet for three.js and fonts; keep `wiring.js` and `brain-data.js` beside it).

- `rules.js`: the game rules
- `brain.js`: Kenyon cell network using the real input wiring; only the readout learns
- `train/train.js`: self-play TD training and test matches: `node train/train.js <players> <extraTurn 0|1> <seconds> [shuffle]`
- `connectome/wiring.py`, `connectome/geometry.py`: turn the hemibrain downloads into `wiring.json` and `brain-data.js`
- `template.html` + `build.js`: the page; run `node build.js` after changing anything
- `connectome/hull.py`: adds the outline of all scanned regions
- `connectome/check.py`: compares the drawn neurons with the originals

Play it by opening the page, then click a fly to see its network.

Real: neuron shapes (simplified) and input to Kenyon cell synapse counts. Made up: which input type stands for which board sense. The score is one learned sum over Kenyon cells. Spike timing is simulated.

Neuron data: hemibrain v1.2, Scheffer et al. 2020, Janelia FlyEM and Google, CC BY 4.0. Changes: subset of neurons, simplified shapes.
