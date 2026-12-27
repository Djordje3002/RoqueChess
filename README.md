# Roque · Chess in Motion

[![Roque, an animated chess collection](preview.svg)](https://djordje3002.github.io/RoqueChess/)

**[Open the 3D collection](https://djordje3002.github.io/RoqueChess/)** · [Movement](https://djordje3002.github.io/RoqueChess/#movement) · [Openings](https://djordje3002.github.io/RoqueChess/#openings)

Roque is a browser-based study of six chess pieces. Lift the crown from the king, follow the knight through a jump, or orbit the board while a chess opening plays.

Choose **View parts** or press **E** to separate a piece. Drag a section to rotate the whole assembly. The labels follow each part in 3D. Try switching pieces while they are apart, then choose **Assemble** to fit the sections back together.

## Explore the set

| Chapter | Try this |
| --- | --- |
| Collection | Drag the central piece to rotate it. Swipe the background, use the arrow keys or select **Play tour** to see the set come apart and reassemble. Try ebony, ivory and brass. |
| Movement | Hover over a ring to see the path. Click or tap to move, or select **Animate move**. Try advancing a pawn all the way to the eighth rank. |
| Openings | Drag horizontally to orbit the board during playback. Click **1×** to cycle through normal, fast and half speed. Jump to a move in the notation, step backward or flip the board. |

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

The renderer uses WebGL 2 with an illustrated fallback. Parts view and camera rotation require WebGL 2. The models share vertex data between assembled and separated views. The guided tour skips automatic disassembly when reduced motion is enabled.

## Run locally

Open `index.html` directly, or serve the repository with a static server.

    git clone https://github.com/Djordje3002/RoqueChess.git
    cd RoqueChess
    python3 -m http.server 8000

Visit [localhost on port 8000](http://localhost:8000). No package installation, build step or API key is required.

## Checks

Run `node --test roque.test.cjs` with Node.js 20 or later to check movement geometry, opening positions and the 3D assemblies.

## Credits

Created by [Djordje3002](https://github.com/Djordje3002). Includes [Three.js](THREE-LICENSE.txt) under the MIT license and [Manrope](MANROPE-LICENSE.txt) under the SIL Open Font License.
