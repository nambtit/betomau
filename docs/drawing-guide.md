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

## Colors (only these)

| Use                        | Value                         |
|----------------------------|-------------------------------|
| Colorable region           | `fill="#fff"` (inherited from the root group is fine) |
| Ink outline                | `stroke="#222"`               |
| Line-only detail           | `fill="none"`                 |
| Small solid features       | `fill="#222"` (pupils, nostrils, tiny dots only) |
| Eye highlight              | `fill="#fff" stroke="none"` inside a solid pupil |

The website lets a child tap a region on screen to fill it with color. A region is tappable when its fill is
`#fff`, so:

- Every area a child would color must be its own **closed** shape (`circle`, `ellipse`, `rect`, `polygon`,
  or a `path` ending in `Z`) with fill `#fff`.
- Draw back to front (painter's order). A front shape with white fill hides the lines behind it, which is how
  overlaps are made. Never leave a gap between touching shapes.
- Lines that are only decoration (whiskers, a smile, fur marks, a ground line) use `fill="none"`.
- Eye highlights use `stroke="none"` so they do not become tiny tappable regions with outlines.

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
