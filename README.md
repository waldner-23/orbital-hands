# Orbital Hands

Chemistry you can hold. Pick up orbitals, ligands, atoms and glassware with your hands through a webcam, or with a mouse.

**Try it: https://orbital-hands.pages.dev**

![Two orbitals overlapping in Orbital Hands](docs/orbitals.png)

## What you can do

- **Orbital overlap:** bring two orbitals together and see the overlap change.
- **Coordination geometry:** bend or pull off ligands and watch the d orbitals split. You can also type a complex.
- **Crystal lattices:** take an atom out of eight structures to see its neighbors, or cut to the unit cell.
- **Symmetry elements:** carry out each operation by hand and find the point group. You can also type a molecule.
- **Laboratory:** a titration, a dilution, and simple UV-Vis, flame AAS and HPLC runs.

## Run it

Needs Node 22 or newer.

```bash
git clone https://github.com/waldner-23/orbital-hands.git
cd orbital-hands
npm install
npm run dev
```

Then open http://localhost:5210. `npm test` runs the checks on the chemistry and the hand gestures. `npm run build` makes a static site in `dist/`.

## How it's made

[three.js](https://threejs.org) draws the scene and [MediaPipe](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker) finds the hands. There is no server or account. The chemistry (`orbitals.js`, `ligandfield.js`, `lattice.js`, `symmetry.js`, `solution.js`) is kept apart from the 3D code, so those files can be reused on their own.

## Privacy

Camera pictures are processed in your browser and are not uploaded. Three things do use the network:

- The hand-tracking model is downloaded from Google the first time you turn on the camera.
- If you type a molecule the page can't build itself, its name is sent to [PubChem](https://pubchem.ncbi.nlm.nih.gov) to get a 3D shape.
- Opening a full instrument simulator loads the [Virtual Instrument Lab](https://virtual-instrument-lab.pages.dev).

When you run it with `npm run dev`, two extra buttons can save hand-joint positions (no pictures) into `recordings/` on your own computer. Git ignores that folder.

## What the models are, and aren't

These are teaching models, not research tools.

- Orbitals are hydrogen-like and scaled to be easy to compare. Distances are not those of real molecules.
- d orbital splitting uses the angular overlap model with illustrative values. It is good for order and reasons, not real energies.
- Lattices are touching hard spheres, with Shannon ionic radii.
- Typed complexes are read with rules of thumb, and a flexible molecule can come out with less symmetry than its textbook drawing.
- Instrument results in the laboratory are typical values, not measurements.

## Contributing

Bug reports, chemistry corrections with a source, and gesture problems on other hands and cameras are all welcome. The gesture limits were tuned on one person's hand, so reports from other people help most. Please run `npm test` before opening a pull request.

Built with help from Claude Code.

## License

[MIT](LICENSE). three.js (MIT) and MediaPipe (Apache-2.0) are installed from npm under their own licenses. The saved replies in `test/pubchem` come from PubChem.
