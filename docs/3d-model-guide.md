# 3D model guide

How to add or change a 3D coloring model so it looks, behaves and is tested like the existing ones (cow,
cat, house, car). The rules that guard the app itself (one level, panel, gestures, printing) are in
`CLAUDE.md` ("3D coloring"); this guide is the recipe for the models.

## What a model is

- **Original and written in code.** A model is a TypeScript file that builds a three.js scene from the
  shapes of the model kit (`src/three-d/kit.ts`). No imported meshes, textures or model files, no
  third-party models (also not CC0 packs), no AI-generated meshes: the project's "original artwork only"
  rule applies, and models are released under CC BY 4.0 like the drawings.
- **Made of parts.** Every mesh belongs to one colorable part (or is ink, see below). A tap fills a whole
  part. Outlines are drawn where one part meets another, so the outlines show exactly what fills.
- **White until colored.** Parts start white, like a printed page. Only a pupil starts dark
  (`base: '#222222'`); the eraser returns a part to its base color.

## Look and proportions

- **Round, chunky and friendly**, like a toddler's wooden toy: rounded ends everywhere (`roundCylinder`,
  `roundCone`, `roundBox`, `ellipsoid`), no sharp spikes, no thin wires.
- **Big, readable shapes.** Heads are large, legs short and thick, details few and big. A 2-year-old must
  recognise the subject from the starting view without colors.
- **Faces use `builder.eye()`** (white eyeball, dark pupil, white shine) and simple shapes for the rest;
  eyes on the side of the head facing the viewer at the starting view. Nostrils and whiskers are ink.
- **Nothing scary or culturally wrong**: friendly expressions, no teeth or claws, no weapons.
- **Every part big enough to see and tap.** The outline is about 1.1% of the stage (3-8 CSS pixels), so
  a part narrower than about 0.15 units at the model's usual size shows only as a black dot or line: its
  color cannot be seen and it is hard to tap. `render-3d-review` reports such parts as hidden. (The first
  door knob, radius 0.055, was invisible; radius 0.095 works.)
- **No hidden parts.** Every part must show its color from at least one side. Parts fully inside others
  waste the budget and confuse the part list.

## Coordinates

- Units are free; the camera fits the whole model automatically. The existing models are about 2.5 to 3.5
  units across: stay in that range so line weight and details match.
- **y is up and the model stands on y = 0** (feet, wheels, the house's lawn). The ground shadow is placed
  under the lowest point.
- **The model faces +z.** `startYaw` (radians) turns the starting view: 0 looks straight at the front;
  the existing models use 0.45 to 0.75 for a friendly three-quarter view. The starting pitch looks
  slightly down.
- Build a head (or any sub-assembly) in its own `THREE.Group`, add the group to `builder.root`, then pass
  `{ parent: group }` when adding meshes; turn the group to aim the face at the viewer (the cow's head is
  turned with `rotation.y`).

## Parts

- **Budget: 20 to 35 areas** per model (the age-4 budget; at least 20 so no model is much simpler than
  the others). Areas are parts that are not details.
- **Detail parts** (`detail: true`) are tiny highlights such as eye shines: colorable, drawn without an
  outline so they stay visible, not counted in the budget. Do not use details for anything else.
- **Ink meshes** (`part: null`, `ink: 'black' | 'white'`) are never colored, draw no outline and let taps
  through: nostrils, whiskers. Several ink meshes of one feature share an `inkGroup` so no line is drawn
  between them.
- **One visually connected piece per part where possible.** A part that shows as two separate pieces
  (the cat's body on both sides of a front leg) fills both pieces at once; that is accepted for bodies,
  but never for things a child sees as separate objects (two windows, petals, a window split by a cross):
  give each its own part. `render-3d-review` lists parts that show as several pieces.
- **Part keys** are lowercase with dashes and stable (they are the storage keys of saved colors): `body`,
  `head`, `muzzle`; sides end in `-l` / `-r` (`ear-l`); legs `leg-fl`, `leg-fr`, `leg-bl`, `leg-br`
  (front/back, left/right); numbered items `spot-1`, `spot-2`. Eyes use `eye-<side>`, `pupil-<side>`,
  `shine-<side>`. Renaming a key loses visitors' saved colors for that part.
- **Every part has a Vietnamese and an English name** in `partNames` (natural Vietnamese with full
  diacritics). The names are read by screen readers in the part list.
- Parts that touch get a line between them automatically; overlapping coplanar faces flicker, so sink
  patches into the surface (`builder.patch()` does this) and keep frames slightly in front of panes.

## The kit (`src/three-d/kit.ts`)

| Helper | What it makes | Typical use |
|--------|---------------|-------------|
| `new ModelBuilder()` | Collects meshes and their parts | one per model |
| `builder.add(geometry, part, { pos, rot, parent, ink, inkGroup, base, detail })` | Places a mesh in a part (`null` for ink); returns the mesh for further turning | every shape |
| `builder.eye(parent, pos, radii, eyePart, pupilPart, shinePart)` | Eyeball, pupil (`#222222` base) and shine (detail) facing away from the parent's origin | every face |
| `builder.patch(part, center, radii, dir, [w, h])` | A thin spot or stripe lying on an ellipsoid at direction `dir` | spots, bellies, stripes |
| `ellipsoid(rx, ry, rz)` | Ellipsoid around the origin | bodies, heads, ears, bushes |
| `roundCylinder(radius, height, bevel)` | Cylinder along y from 0 with rounded rims | legs, hooves, wheels (turned) |
| `roundCone(radius, height)` | Bulging cone with a rounded tip, along y | horns, ears, cat ears |
| `pot(bottom, top, height)` | Flower pot or cup with a rolled rim | pots, cups, buckets |
| `tube(points, radius)` | Smooth tube through points with round caps | tails, handles, stems |
| `roundBox(w, h, d, radius)` | Box with rounded edges | walls, car body, steps, chimneys |
| `extrude(shape, depth, bevel)` | A `THREE.Shape` extruded along z with rounded edges | doors, arches, flat signs |
| `frame(w, h, border, depth)` | Rounded window frame around an opening | window frames |
| `merge(geometries)` | One geometry of several | one part built from several shapes |

Add a new shape to the kit (with a doc comment) when two models need it; keep model files free of
low-level geometry code.

## Recipe: add a model

1. **Pick the subject** with its Vietnamese and English names. Prefer what Vietnamese families and
   preschools expect (animals of the countryside, vehicles, home). Check it is not already in
   `src/three-d/catalog.ts`.
2. **Register it** in `src/three-d/catalog.ts`: add `{ id, vi, en }` to `modelEntries` (gallery order).
   The id is lowercase with dashes; it names the model file and the thumbnail.
3. **Write `src/three-d/models/<id>.ts`** from this template, then add it to the list in
   `src/three-d/models.ts`:

   ```ts
   // The <subject>: <what it is made of, in a sentence>. <N> areas.
   import * as THREE from 'three';
   import { ellipsoid, ModelBuilder, type ModelDef, roundCylinder } from '../kit.ts';

   export const <id>: ModelDef = {
     id: '<id>',
     startYaw: 0.5,
     partNames: {
       body: ['Thân', 'Body'], head: ['Đầu', 'Head'],
       'eye-l': ['Mắt trái', 'Left eye'], 'eye-r': ['Mắt phải', 'Right eye'],
       'pupil-l': ['Con ngươi trái', 'Left pupil'], 'pupil-r': ['Con ngươi phải', 'Right pupil'],
       'shine-l': ['Đốm sáng mắt trái', 'Left eye shine'], 'shine-r': ['Đốm sáng mắt phải', 'Right eye shine'],
       'leg-fl': ['Chân trước trái', 'Front left leg'], 'leg-fr': ['Chân trước phải', 'Front right leg'],
       'leg-bl': ['Chân sau trái', 'Back left leg'], 'leg-br': ['Chân sau phải', 'Back right leg'],
       // ... every other part
     },
     build() {
       const builder = new ModelBuilder();
       builder.add(ellipsoid(1, 0.8, 0.7), 'body', { pos: [0, 1.2, 0] });
       const headGroup = new THREE.Group();
       headGroup.position.set(0, 2.1, 0.5);
       builder.root.add(headGroup);
       builder.add(ellipsoid(0.6, 0.55, 0.55), 'head', { parent: headGroup });
       for (const side of [-1, 1]) {
         const s = side < 0 ? 'l' : 'r';
         builder.eye(headGroup, [0.24 * side, 0.08, 0.46], [0.09, 0.12, 0.08], `eye-${s}`, `pupil-${s}`, `shine-${s}`);
       }
       const legs: Array<[string, number, number]> = [['fl', 0.4, 0.3], ['fr', -0.4, 0.3], ['bl', 0.4, -0.3], ['br', -0.4, -0.3]];
       for (const [key, x, z] of legs) builder.add(roundCylinder(0.18, 0.75, 0.06), `leg-${key}`, { pos: [x, 0, z] });
       // ... tail, ears, spots and other details, until 20-35 areas
       return builder.done();
     },
   };
   ```

4. **Build and look**, then iterate until it is clearly good (as a parent of a 2-year-old would judge):

   ```sh
   npm --prefix tools run build:assets                 # compile src/ including the model
   npm --prefix tools run review:3d -- <id>            # eight views, line art + part map, and checks
   npm --prefix tools run serve                        # open http://localhost:4173/#/3d/<id>
   ```

   `review:3d` (`tools/render-3d-review.ts`) writes `/tmp/betomau-3d-review/<id>.png` with eight views
   45 degrees apart (line art above, every part in its own color below) and prints the area count, parts
   hidden from every side and parts that show as separate pieces. It exits 1 when the model is outside
   20-35 areas or has a hidden part. In the app, turn the model all the way round, zoom in, tap every
   part, try kid mode, and print a sheet from the starting view (the print uses the current view).
5. **Thumbnail and full build:**

   ```sh
   npm --prefix tools run build:3d-thumbs              # assets/three-d/<id>.png from the starting view
   npm --prefix tools run build                        # everything, including sw.js
   ```

6. **Tests**, all automatic for every model in the catalog (no test edits needed):
   - `data.spec.ts`: the review (budget, no hidden part) for every model; the thumbnail and `three-d.js`
     are in the offline cache list.
   - `three-d.spec.ts`: every model within 20-35 areas, every part named in both languages, every eye
     with a dark pupil and a shine detail; the gallery shows a card per model.
   - `tap-truth.spec.ts`: on every model, in the editor and in kid mode, the pixel under the finger turns
     the chosen color.

   Run `npm --prefix tools run typecheck` and the full suite (`npm --prefix tools test`, or with
   `PORT=4183` when another checkout runs its suite).
7. **Commit** the model file, `catalog.ts`, `models.ts`, the rebuilt `assets/three-d.js`,
   `assets/three-d/<id>.png` and `sw.js` together, on a feature branch, through a pull request.

## Recipe: change a model

Same as steps 4-7. Keep part keys stable (saved colors use them); when a part must go, check that its
removal does not leave the model under 20 areas. After any change, look at the review sheet and the
thumbnail again: a moved part can hide another one or split into pieces.

## Prompt template: 3D modeling agent

> You are an expert toy designer adding (or improving) 3D coloring models for "Bé Tô Màu" (ages 2-4,
> Vietnamese and English families) in this repository. You own ONLY: `src/three-d/models/<id>.ts`, the
> entries for `<id>` in `src/three-d/catalog.ts` and `src/three-d/models.ts`, and (if two models need a
> new shape) `src/three-d/kit.ts`. Do not touch anything else, do not commit. Read `docs/3d-model-guide.md`
> and the existing models first, and render them with `npm --prefix tools run build:assets &&
> npm --prefix tools run review:3d`. Models to add: `<id, Vietnamese and English name, what it should
> show>`. Build each from the kit, original, round and friendly; run `review:3d -- <id>` and look at the
> sheet after every change; iterate until the subject is clearly recognisable from the starting view,
> 20-35 areas, no hidden parts and no part a child would see as two objects. Reply with the review sheet
> paths, area counts and anything still weak.
