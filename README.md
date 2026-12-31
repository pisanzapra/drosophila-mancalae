# Drosophila mancalae

[![Two fruit flies play mancala on a banana slice while the neurons of a 3D fly brain light up](preview.webp)](https://pisanzapra.github.io/drosophila-mancalae/)

3D drosophilid species play classic Turkish Mangala, for 2 players or extended to 5, on a banana slice, a kiwi slice or a petri dish, with crawling larvae or seeds as pieces, next to a whole fruit fly brain whose neurons light up as they choose. **Play it: https://pisanzapra.github.io/drosophila-mancalae/**

Or open `index.html` in a browser (it needs internet for three.js and fonts; keep `wiring.js` and `brain-data.js` beside it). The page is in English and Turkish. Take a seat yourself: pointing at a pit shows where the move ends, and a trained fly can suggest one. Click a fly to see its own network: all flies use the same scanned neurons, but each has its own links from board senses to inputs and its own training.

Next to the board buttons, **Size** switches to true size, where flies, larvae, seeds and boards are all to scale. [Sizes and sources](true-size/), and a direct link: https://pisanzapra.github.io/drosophila-mancalae/#true-size

- `rules.js`: the game rules, explained at the top of the file; test them with `node train/test-rules.js`
- `brain.js`: Kenyon cell network using the real input wiring; only the readout learns
- `train/teach.js`: how the flies for 3 to 5 players learn, from sets imagined to the end: `node train/teach.js <players> <seconds> [runs at once]`
- `train/train.js`: self-play TD training, used for 2 players, and test matches: `node train/train.js <players> <seconds> [fly 1-5 | shuffle]`
- `train/all.sh`: trains every fly again and rebuilds the page: `sh train/all.sh <seconds per fly> [runs at once]`
- `train/match.js`: test games for the flies as they play in the game: `node train/match.js <players> <seconds> [greedy | quick | random]`
- `connectome/wiring.py`: Male CNS tables to `wiring.json` and `cells.json`
- `connectome/geometry.py`: skeletons and region outlines to `brain-data.js`
- `connectome/check.py`: compares the drawn neurons with the originals
- `template.html` + `build.js`: the page; run `node build.js` after changing anything

## What is real

Real: neuron shapes (simplified) and the synapse counts along the path: inputs, Kenyon cells, output neurons, next neurons, descending neurons.

Made up: which input type stands for which board sense, and the spike timing. Boards are judged by one learned sum over the Kenyon cells, and planning is ordinary code: with 2 players a fly searches several turns ahead, with 3 to 5 it imagines thousands of whole sets per move while its network picks which moves get the most attention. Activity after them follows real connections but ignores inhibition and does not affect the move.

## Data

Male CNS v1.0 (https://male-cns.janelia.org), Berg et al. 2026, Cell, doi:10.1016/j.cell.2026.08.015, Janelia FlyEM and partners, CC BY 4.0. Changes: subset of neurons, simplified shapes. The first version of this repository used hemibrain v1.2 (Scheffer et al. 2020, CC BY 4.0).

## Photos

In `photos/`, from Wikimedia Commons, cropped or padded and resized:

- `melanogaster.jpg`: [Alexis](https://commons.wikimedia.org/wiki/File:Drosophila_melanogaster_53362116.jpg), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- `suzukii.jpg`: [Shane F. McEvey, Australian Museum](https://commons.wikimedia.org/wiki/File:DrosophilasuzukiiphotoMcEvey.jpg), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- `virilis.jpg`: [MA Hanson](https://commons.wikimedia.org/wiki/File:Dvir_1-2.jpg), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
- `indianus.jpg`: [Katja Schulz](https://commons.wikimedia.org/wiki/File:Zaprionus_indianus_-_Katja_Schulz_-_164140857.jpeg), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- `hydei.jpg`: [Grey Smith](https://commons.wikimedia.org/wiki/File:Drosophila_hydei_330459123.jpg), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

From iNaturalist, also cropped or padded and resized:

- `melanogaster-2.jpg`: [Mike Palmer](https://www.inaturalist.org/observations/414634023), CC0
- `melanogaster-3.jpg`: [Corinne Benavides](https://www.inaturalist.org/observations/409034779), CC BY 4.0
- `suzukii-2.jpg`: [Stephan Mende](https://www.inaturalist.org/observations/421771326), CC BY 4.0
- `suzukii-3.jpg`: [Chris Baer](https://www.inaturalist.org/observations/417394410), CC BY 4.0
- `indianus-2.jpg`: [kbkash](https://www.inaturalist.org/observations/339014008), CC0
- `indianus-3.jpg`: [Ömer Selim Kaya](https://www.inaturalist.org/observations/331416893), CC BY-SA 4.0
- `hydei-2.jpg`: [Grey Smith](https://www.inaturalist.org/observations/416592834), CC BY 4.0
- `hydei-3.jpg`: [AJ Cann](https://www.inaturalist.org/observations/411979246), CC0

## Licence

Code: MIT, see `LICENSE`. The brain data (`brain-data.js`, `wiring.js`, `connectome/*.json`) stays under CC BY 4.0, credited above. The photos keep their own licences, listed under Photos.
