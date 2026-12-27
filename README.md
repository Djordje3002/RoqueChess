# Roque · Chess in Motion

[![Roque, an animated chess collection](preview.svg)](https://djordje3002.github.io/RoqueChess/)

**[Open the 3D collection](https://djordje3002.github.io/RoqueChess/)** · [Movement](https://djordje3002.github.io/RoqueChess/#movement) · [Openings](https://djordje3002.github.io/RoqueChess/#openings)

Roque is a browser-based study of six chess pieces. Spin the king in a pool of warm light, watch the knight arc over the board, or follow the opening moves of a classic game from either side.

## Explore the set

| Chapter | Try this |
| --- | --- |
| Collection | Drag the central piece to rotate it. Swipe the background to switch pieces, use the arrow keys, or select **Play tour**. Try ebony, ivory and brass. |
| Movement | Pick a destination on the empty board. The rings show the selected piece’s range. Try moving the pawn all the way to the eighth rank. |
| Openings | Choose a line and start playback. Select a move in the notation, step backward, or flip the board to see Black’s perspective. |

## The opening library

- **Ruy Lopez** follows the pressure on the c6 knight through White’s kingside castle.
- **Sicilian Defense** shows the exchange on d4 in the Open Sicilian.
- **Queen’s Gambit** follows the offered c-pawn and the bishop’s recapture.
- **King’s Indian** shows the bishop taking its place on g7 before Black strikes at the center.

The movement study uses one piece on an empty board. A pawn advances toward the eighth rank and promotes to a queen. The four opening lines are scripted demonstrations. This is a visual guide, with no opponent or full game engine.

## Under the hood

The same 3D scene carries the piece from its display pose to the board. A damped spring keeps the carousel responsive when the user changes direction. The pieces are built procedurally from turned profiles, beveled forms and curved surfaces. A custom shader simulates studio reflections, brass trim and fine grain.

| Source | Responsibility |
| --- | --- |
| [index.html](index.html) | Interface and piece symbols |
| [style.css](style.css) | Composition, typography and responsive controls |
| [pieces.js](pieces.js) | Parametric models and lower-detail board meshes |
| [studio.js](studio.js) | Lighting, materials, camera, board and picking |
| [rules.js](rules.js) | Movement geometry, opening lines and captures |
| [app.js](app.js) | Gestures, motion, playback and keyboard controls |

The renderer uses WebGL 2 with an illustrated fallback. The animation system responds to reduced-motion preferences.

## Run locally

Open `index.html` directly, or serve the repository with a static server.

    git clone https://github.com/Djordje3002/RoqueChess.git
    cd RoqueChess
    python3 -m http.server 8000

Visit [localhost on port 8000](http://localhost:8000). No package installation, build step or API key is required.

## Credits

Created by [Djordje3002](https://github.com/Djordje3002). Includes [Three.js](THREE-LICENSE.txt) under the MIT license and [Manrope](MANROPE-LICENSE.txt) under the SIL Open Font License.
