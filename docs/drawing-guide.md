# Drawing guide

Every coloring page is one hand-written SVG file. The pages are for children aged 2 to 4, so they must be
simple, bold, friendly and instantly recognisable. Quality matters more than quantity: a page a 2-year-old
cannot recognise is worse than no page.

## File layout

- `pages/<category>/<slug>.svg`, slug is lowercase kebab-case ASCII (`cat-with-yarn.svg`).
- One subject per file. Slugs are unique across the whole `pages/` tree.

## Root element (required, exact form)

```xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" data-en="Cat" data-vi="Con mèo" data-level="1">
  <g fill="#fff" stroke="#222" stroke-width="12" stroke-linejoin="round" stroke-linecap="round">
    ...shapes...
  </g>
</svg>
```

- `viewBox` is always `0 0 800 800`. No `width` / `height` attributes.
- `data-en`: short English name a parent says out loud ("Cat", "Fire Truck"). Title Case.
- `data-vi`: the Vietnamese name with full diacritics ("Con mèo", "Xe cứu hỏa"). Sentence case.
- `data-level`: `1` = age 2 (3 to 8 big regions, no small details), `2` = age 3 (8 to 20 regions),
  `3` = age 4 (up to ~35 regions, a little scene allowed). Aim for a mix, roughly 40% / 40% / 20%.
- No XML declaration, no comments longer than a few words, no `<text>`, `<image>`, `<script>`, `<style>`,
  `<foreignObject>`, filters, gradients, masks, clip paths, external references or `transform` on the root.
  `transform` on inner groups is fine (useful for mirrored eyes, wheels, petals).

## Colors (only these; tracing guide lines are the one exception, see "Tracing guides")

| Use                        | Value                         |
|----------------------------|-------------------------------|
| Colorable region           | `fill="#fff"` (inherited from the root group is fine) |
| Ink outline                | `stroke="#222"`               |
| Line-only detail           | `fill="none"`                 |
| Small solid features       | `fill="#222"` (pupils, nostrils, tiny dots only) |
| Eye highlight              | `fill="#fff" stroke="none"` inside a solid pupil |

The website lets a child tap an area on screen to fill it with color. Areas are what the child sees: every
white space enclosed by dark lines, whichever SVG shapes those lines belong to (`assets/regions.js` finds
them on a rendering of the page). A decorative line that runs from outline to outline (pumpkin ribs, a
belt) therefore splits a shape into separately colored areas; a line that ends inside a shape (a smile, a
fur mark) is only decoration. Every enclosed space fills on its own, like a paint bucket, with no exceptions:
an object drawn in front of another (rails across a picket) also splits it into separately colored pieces.
Draw with that in mind: if a part should be colored in one go, keep it one closed space. `tools/tests/regions.spec.mjs` checks on every page that each area fills on
its own and that the lines stay visible. For printing and the drawing to look right:

- Every area a child would color must be its own **closed** shape (`circle`, `ellipse`, `rect`, `polygon`,
  or a `path` ending in `Z`) with fill `#fff`.
- Draw back to front (painter's order). A front shape with white fill hides the lines behind it, which is how
  overlaps are made. Never leave a gap between touching shapes.
- Lines that are only decoration (whiskers, a smile, fur marks, a ground line) use `fill="none"`.
- Eye highlights use `stroke="none"` so they do not become tiny tappable regions with outlines.

## Tracing guides

Tracing worksheets may draw handwriting guide lines (top line, middle line, baseline, descender line, or the
"o li" grid of Vietnamese school notebooks) in light grey so the letters stay the darkest thing on the page:

```xml
<path data-guide="line" d="M40 300 H760" fill="none" stroke="#bbb" stroke-width="3"/>
```

- Only elements with `data-guide` may use `stroke="#bbb"`, always with `fill="none"` and a stroke width of
  3 to 6. Everything else follows the color and line weight rules.
- `#bbb` is lighter than the area detector's ink threshold, so guide lines never split or create colorable
  areas; the traced letters and pictures carry the page.
- Trace copies are dashed or dotted `#222` strokes, which leave gaps and therefore enclose no areas.

## Line weights

- Main outline: `stroke-width="12"` (from the root group).
- Inner details (smile, fur marks, wood grain): `stroke-width="8"` to `10`.
- Never thinner than 7. Lines this thick read well when printed on A4 and guide a crayon.

## Composition

- The subject fills 70 to 85% of the canvas, centered, with at least 40 units of margin on every side.
- Smallest colorable region is about 50 units across (a toddler's crayon must fit inside). Level 1 regions
  are much bigger than that.
- Cute and friendly: big round heads, big eyes (solid pupil + white highlight), simple smiles. Animals and
  vehicles may have faces when it suits the subject (a smiling car is good, a smiling apple is optional).
- Use smooth curves (`Q`, `C`, `A` commands) for organic shapes; avoid jagged, lumpy or broken-looking paths.
- Symmetric subjects must be symmetric (use mirrored coordinates around x = 400 or a `scale(-1,1)` group).
- Level 2 and 3 pages may add simple context: a ground line, grass tufts, a sun, one cloud, bubbles, a few
  stars. Keep it sparse and keep the subject dominant.
- No text, letters or numbers in the drawing.
- Keep files small and tidy: 1 to 12 KB, coordinates rounded to integers or one decimal.

## Style rules

Learned from the design and UX reviews; every new or redrawn page follows them.

- **Face kit.** Eyes are a solid `#222` pupil with a small white highlight at the upper right; a simple
  smile arc; optional round cheeks on babies and young animals. Use the same kit on every face, and decide
  per topic whether objects get faces (fruit and vehicles may; tools and furniture usually not).
- **Legs and feet.** Legs attach to the body without a gap, taper slightly and end in a simple rounded
  paw, hoof or foot. No detached "table legs" or "pill legs". Age-2 pages prefer sitting or front-facing
  poses, which need fewer legs.
- **Area budget per level** (checked by `node tools/areas.mjs`): level 1 at most 8 colorable areas,
  level 2 at most 20, level 3 at most 35. Areas under about 40 units across are reported as small; keep
  them rare. Simplify before raising the level; raise it only when the detail is the point of the page.
- **Fill the page.** The subject uses most of the 800 x 800 canvas in both directions. Wide subjects
  (vehicles, long foods) use a 3/4 view or taller proportions instead of printing as a thin strip.
- **Sparse backgrounds.** At most a ground line, grass tufts and one or two props; do not add the
  sun-and-cloud pair by habit.
- **Familiar, current objects.** Draw what a Vietnamese toddler sees today (smartphone, flat TV), not
  dated or foreign objects (rotary phone, CRT TV, US mailbox).
- **Culture.** Vietnamese subjects must be accurate (áo dài panels and slits, bánh chưng ties, hoa mai
  versus hoa đào, the cat in the 12 con giáp). When unsure, ask a Vietnamese reviewer.
- **No near-duplicates.** Check the topic's contact sheet before adding a subject; one strong page beats
  two similar ones.

## Self review (required)

Render your pages and look at them before you call them done:

```sh
node tools/sheet.mjs pages/<category> /tmp/sheet-<category>     # writes PNG contact sheets, 12 per sheet
node tools/validate.mjs pages/<category>                          # checks the rules above
```

Open every sheet PNG and judge each drawing honestly as a parent would:

1. Would a 2 to 4 year old name it instantly? If not, redraw it.
2. Are proportions pleasing, the outline smooth, the subject centered and large?
3. Are there stray lines, gaps, accidental overlaps, shapes poking through others, or regions too small?
4. Does it look like a professional children's coloring book page, not clip art made of random shapes?

Fix and re-render until every page passes. Delete a page you cannot make good.

## People

All people (`pages/family`, `pages/jobs`, `pages/school`) share one chibi character kit so they look like one
family of characters. Measurements are for a head of radius 100; scale the whole figure, never the line
weights (outlines stay 12, details 8 to 10).

- **Proportions**: a round head (circle r 100) sits directly on the body, no neck. Kids are about 530 units
  tall (head about 40%), adults about 660 (head about 33%). Bodies are simple rounded trapezoids; legs are short
  rounded rectangles or a single pants shape with a short center line that stops before the hem (no gap
  between the legs, which would become a stray area).
- **Face kit**: solid `#222` pupils r 14 at (+-36, 12) with a white `stroke="none"` highlight (keep the
  highlight under 7 units so it never counts as an area), a smile arc `stroke-width="8"`. Kids and babies get
  round cheeks (r 21, only when the figure is drawn at 1.2x or larger); adults do not. Closed-eye arcs for
  sleeping, an open "D" mouth for laughing. No nose, no ears except on close-up faces and grandpa's side hair.
- **Hair**: one big closed shape per head (boy: wavy fringe cap, girl: bob with a scalloped fringe and one
  bow, mom: long side-swept hair over the shoulders, dad: side-swept short hair, grandma: bun and glasses,
  grandpa: bald with side tufts, mustache). A hair shape follows the head circle exactly where it meets the
  face, so hair and face stay separate, clean areas.
- **Arms and hands**: arms are capsules from the shoulder to a round mitten hand (r about 28 to 31). Bent arms
  are a polyline drawn twice (dark wide stroke, then a white stroke 24 units narrower) so the elbow has no
  inner line. Short sleeves are one curved line across the arm, never a separate blob. Arms normally go behind
  the body; arms that hold something go in front.
- **Clothes**: one colorable shape per garment, culturally Vietnamese where it fits: áo dài (fitted tunic
  over wide pants) for mom and the teacher, nón lá for the farmer and the buffalo rider, mũ cối with a plain
  star for the soldier, peaked cap with a plain star for the police officer. No text, letters, logos or flags
  with emblems; badges are plain stars, hearts or wings.
- **Scenes**: figures in a scene drop cheeks and sleeve lines and use bigger hands so no area gets tiny.
  Hide parts that would leave slivers (shoes under a table, a dress hem below a desk) instead of letting
  them peek out. Check every page with `node tools/areas.mjs`; scenes with two or more people are level 3.
