# Bé Tô Màu - Baby Coloring Book

A free, static website of original coloring pages for children aged 2 to 4, in Vietnamese and English.
Every page is a hand-drawn SVG with bold outlines and big areas that a toddler can color.

## Features

- 600+ pages in topics: animals, sea life, birds, bugs, dinosaurs, fairy tales, fruits, vegetables, food,
  vehicles, toys, music, home, clothes, nature, space, holidays, shapes, counting numbers, the Vietnamese
  alphabet (29 letters), the English alphabet, and tracing worksheets (pencil-control lines, numbers and
  single-stroke letters with start dots and direction arrows).
- Age filter (2, 3 and 4 years) and accent-insensitive search in both languages (`meo` finds "Con mèo"),
  with Southern and Northern Vietnamese words treated alike (`heo` finds "Con lợn", `áo thun` finds
  "Áo phông"). Pages, topics and themed books carry keywords (Tết, Trung Thu, Noel / Giáng sinh, đèn lồng,
  ABC / chữ cái, tập tô, số, con vật, xe, quê hương...), matching books and topics are shown above the
  pages, and results are ranked: a name match before a keyword match, a whole word before the start of a
  word before a match inside a word, and the head noun first ("Con mèo" before "Gấu mèo"). One-letter
  searches match whole words only; an empty result suggests searches and topics. "Surprise me" opens a
  random picture (no letters, numbers, shapes or tracing) of the chosen age, with an "Another one" button.
- Ready-made themed books (Tết, Trung Thu, Christmas, 12 zodiac animals, homeland, family, jobs, school,
  first words, farm, sea, vehicles, Vietnamese fruits, alphabets, numbers, shapes, tracing lines, numbers
  and letters, handwriting). Each has its own page (`#/b/<id>`) with every page to pick from (add the picked
  ones or the whole book) and related pages from the same topics; one tap also adds a book to the print
  list or downloads it as one PDF.
- Print-ready A4 or US Letter sheets with optional:
  - header title (bubble letters to color) and a "Name / Date" line, or the child's name pre-filled;
  - picture name under the drawing as outline letters to color, single-stroke dotted letters to trace
    (grey dots with darker start dots, from `src/stroke-font.ts`), or solid, in Vietnamese, English or
    both, optionally uppercase;
  - praise footer ("Bé giỏi lắm!") with reward stars;
  - border: rounded, double, dashed, or stars in the corners.
  Every drawing is sized to its own ink (a bounding box computed at build time), so wide vehicles and
  foods fill the width instead of printing small; a small grey "Bé Tô Màu" line sits in the bottom margin.
- Print list: collect pages from any topic, see the real sheets as small previews (cover included,
  updated with every option), reorder them by dragging or with buttons, choose 1, 2, 2 as landscape A5
  halves (each with its own name line, with a dashed cut line) or 4 pictures per sheet, set the cover title
  (the last added book's name by default), the child's name, title, praise, border and paper right there,
  and print a whole booklet with a cover page (theme title, one large drawing, the child's name on a
  ribbon). Clearing the list can be undone.
- On phones the editor shows the child's name field under the sheet and keeps Print, PDF and the print
  list in a bar at the bottom of the screen, with the other options folded away; tablets in portrait show
  the sheet and the options side by side. On iPhone and iPad the PDF is the main way to print ("Open the
  PDF > Share > Print"); desktop Safari explains its smaller prints behind "Printed picture too small?".
  PNG ("Save image") and SVG are under "Other formats".
- Download any sheet or the whole print list as a vector PDF at the exact paper size, built on the
  device; it prints at true size from any PDF viewer, including from Safari. Single sheets also download
  as PNG or SVG.
- Color on screen: pick a color and tap an area to fill it, with undo and redo (clearing all colors can be
  undone too). Areas are what the eye sees: a line across a shape (pumpkin ribs) splits it into separately
  colored parts. Colors are kept per page and printed. Kid mode shows just the drawing full screen with 23
  big colors, an eraser and zoom buttons (or pinch). A toddler cannot leave it by accident: the exit
  control is a small, faint button in the top corner, a tap on it only shows "Grown-ups: hold 2 seconds
  to exit", and leaving takes a 2 second hold (or Escape) followed by a grown-up check ("tap the number
  3" among three numbers); the back gesture is ignored while kid mode is open. Afterwards the colored sheet is shown with
  Print, PDF and Save image shortcuts.
- 3D coloring (`#/3d`, a card on the home page): four original models authored in code (cow, cat, house,
  car, 22-26 areas each). Drag to turn the model, pinch or scroll to zoom, tap a part to fill it with the
  same palette, undo and redo; a tap never fills when the finger turned or zoomed. Bold outlines follow
  the parts, with soft cel shading (or flat colors). Eyes have a white eyeball, a dark pupil and a small
  shine, each colorable. After a few idle seconds the model turns slowly by itself (switchable; never with
  reduced motion); round buttons, arrow keys and a part list work without a touch screen. Kid mode,
  read aloud and saved colors work as for drawings. "Print coloring page" prints a line drawing of the
  current view on an A4 or Letter sheet with the usual page options; it also saves as a 300 dpi PNG, and
  the colored picture saves as a PNG. Needs WebGL 2; the 3D script (three.js) loads only on a 3D model.
- Settings & data page (`#/settings`, linked in the footer): review and delete everything the site keeps on
  the device, see the storage used, refresh or delete the offline copy, and export or import a backup file.
- Site version in the footer ("Phiên bản 202612231530": the publish time as `yyyymmddHHMM`), a
  link to the "Version & updates" box of the Settings page (`#/settings/updates`).
- Updates: when a new version has been downloaded while the site is open, a bar at the top says "Đã có
  phiên bản mới / A new version is ready" with the version and a "Tải lại / Reload" button (never on the
  first visit, and never over kid mode: it waits until kid mode is closed). The site looks for a new
  version when it starts and when the tab is shown again (at most every 10 minutes).
- Version & updates box (Settings page): the version in use and the latest version on the server, "Check
  for updates", and "Refresh the site", which deletes the site's offline copy (service worker and its
  `be-to-mau-*` caches) and loads everything again from the internet, keeping colors, settings, the print
  list and pictures. Opened from a file there is nothing to update, so its buttons are off.
- Refresh link for support: https://nambtit.github.io/betomau/?refresh does the same as "Refresh the site"
  before the app starts (so it also helps when the app no longer starts), then opens the site without
  `?refresh`. It works once a visitor has this version of the site; an older offline copy ignores it.
- Read aloud: the picture name is spoken in Vietnamese and/or English with the device's own voices.
- Photo to coloring page (beta): a photo of one toy or pet on a plain background is redrawn as a bold,
  simple coloring page by a WebAssembly engine on the device (the photo is never uploaded). A box drawn
  around the subject (drag, corner handles, pinch, or arrow keys) crops the photo before it is redrawn, or
  the whole photo can be used as a scene; the result shows next to the photo (below it on phones), with a
  hint when it has too few or too many areas. Pages are saved under "My pictures" and then printed,
  colored or downloaded like any other page.

All text on the sheets is converted to vector outlines in the browser (Baloo 2 font, opentype.js), so print
and download output looks identical everywhere and needs no installed fonts.

## Data stored on this device

Nothing is ever sent anywhere. The site keeps a few things in the browser, every key starting with `bcb:`:

| Group | Where | Keys | Kept |
|-------|-------|------|------|
| Preferences | localStorage | `bcb:lang` (site language), `bcb:settings` (paper size, picture-name style, language and uppercase, border, header / name line / footer / stars toggles, pictures per sheet and A5 halves, cover page), `bcb:kidTip` (kid-mode tip read) | Across visits; reset on the Settings page |
| Personal data | localStorage | `bcb:personal` (child's name, custom title, praise text and cover title), `bcb:printList` and `bcb:printBooklets` (print list and the themed books added to it), `bcb:myPages` (pages made from photos, at most 30) | Until cleared; each is listed on the Settings page |
| Colors per drawing | localStorage | `bcb:fills:<topic>/<slug>` = `{ t: last change, f: [tap points with colors] }` | The 60 most recently colored drawings; the least recently changed are dropped first |
| Colors per 3D model | localStorage | `bcb:fills3d:<model>` = `{ t: last change, f: { part: color } }` | The 30 most recently colored models; the least recently changed are dropped first |
| This visit only | sessionStorage | search text, age filter, coloring on/off, open tab of the page editor and of the 3D editor, chosen color, last random page | Until the tab closes |
| Offline copy | Cache Storage | one `be-to-mau-<version>` cache with every file of the site (service worker `sw.js`) | Until a new version replaces it, or deleted on the Settings page ("Delete offline copy", "Refresh the site") or with the `?refresh` link |

At start the site removes what does not fit this policy: keys of earlier versions (`bcb:colors:*`), keys
holding `null`, colors of pages or 3D models that no longer exist and any other unknown `bcb:*` key;
personal fields found in `bcb:settings` move to `bcb:personal`. A backup file (Settings page) holds the
preferences, personal data, print list and pages made from photos as JSON (colors of drawings and 3D
models stay on the device).

## 100% offline, no server processing

Everything runs on the visitor's own device: page layout, text outlines, tap-to-color, PNG export and
printing are plain JavaScript in the browser. The host only serves static files, so the site costs almost
nothing to run and needs no backend. The one heavy job, turning a photo into a coloring page, runs as
WebAssembly on the device.

Three ways to use it without internet:

1. **Open from disk.** Copy the folder (USB stick, shared drive, a downloaded ZIP of the repository) and
   double-click `index.html`. Drawings and the font are shipped as `<script>` files (`data/`,
   `assets/font-data.js`), which browsers allow on `file://`, unlike `fetch`.
2. **Install as an app.** Visit the hosted site once. A service worker (`sw.js`) saves all ~850 files
   (about 7.5 MB), and the site then works with no connection. On phones and tablets use "Add to Home
   Screen" for an app icon.
3. **Serve on a local network**, e.g. a classroom: `python3 -m http.server 8000` and open
   `http://<this-computer>:8000` on other devices.

## Run locally

No build is needed to run the site: open `index.html`, or serve the folder with any static file server.
The compiled scripts in `assets/` are committed. After changing the TypeScript in `src/`, run
`npm --prefix tools run build` (Node 26, see `.nvmrc`); `npm --prefix tools run typecheck` checks all code
with strict TypeScript.

## Testing

Browser tests use Playwright and run in the engines behind the popular browsers: Chromium (Chrome, Edge),
Firefox and WebKit (Safari), on desktop and on Pixel 7 / iPhone 14 screens. They cover:

- the gallery: topics, accent-free search with keywords and ranking (name before keyword, head noun
  first, whole words for one letter, matching books and topics, empty-result suggestions), age filter,
  language switch, print list, themed booklets and their pages (pick pages, add all, related pages), the
  phone topic page (one scrolling row of topics) and the compact phone home;
- area coloring rules on every page: each area enclosed by lines fills on its own, nothing leaks into a
  neighbouring area, and the lines stay visible;
- the page editor: options, child name, lettering (two-line names, thin bubble outlines, single-stroke
  tracing letters with a solid fallback), drawings sized to their ink, the phone layout
  (name under the sheet, bottom action bar, folded options) and the tablet side-by-side layout, print tips
  by device (iPhone / iPad, desktop Safari, others), tracing titles,
  navigation, tap-to-color with undo/redo and saved colors, undoable clearing, drawing load errors, kid mode
  (palette, exit hint, 2 second hold, grown-up check, back gesture, tip, saved-sheet shortcuts), read
  aloud, every topic opening;
- the storage policy (separate preference and personal keys, the 60-drawing color cap, visit-only state,
  clean-up of old keys) and the Settings & data page (review, clear, export / import, delete all, offline
  copy status, refresh and delete);
- accessibility: contrast of colored controls, keyboard focus rings, control names in both languages,
  44 px touch targets, status messages, reduced motion;
- printing: the isolated print page, exact A4 and Letter output, forced browser margins, Cmd+P, booklets
  with the redesigned cover, 1/2/A5 halves/4 pictures per sheet, no blank pages; the print list's sheet
  previews, cover title, page options, drag to reorder and undoable clearing;
- downloads: vector PDF at the exact paper size, PNG, SVG;
- 3D coloring: the home card and gallery, a tap fills the part under it (eyeball, pupil and shine each on
  their own), drags and pinches never fill, undo / redo / clear, saved colors, the area budget and part
  names of every model, kid mode, printing (A4 / Letter sheet and PNG), keyboard and buttons, the idle
  turn and reduced motion, opening from disk and offline, the 3D colors on the Settings page;
- photo to coloring page: the subject box (drag, resize, keyboard, 44 px handles), crop and convert, the
  whole photo, keeping the box across detail levels, save to "My pictures", reload, delete;
- offline use from disk and through the service worker, and the About page;
- updates: the update notice after a new version took over (not on the first visit, not over kid mode),
  "Check for updates", "Refresh the site" and the `?refresh` link (offline copy removed, other caches and
  saved data kept, newest files past the browser's HTTP cache), the footer link to the Version & updates
  box, opened from a file;
- the data files (catalog with ink bounding boxes and keywords, drawing bundles, booklets, offline cache
  list, drawing rules), the version rule of a publish (always newer than the live one) and `publish.sh`;
- visual regression: every drawing and a few full sheets compared with approved reference images
  (`tools/tests/visual.spec.ts-snapshots/`, desktop Chromium on macOS).

Any JavaScript error fails a test.

```sh
npm --prefix tools install             # once
npm --prefix tools run test:install    # once: downloads Chromium, Firefox and WebKit
npm --prefix tools test                # starts a local server (port 4173, or PORT=...) and runs every test
npx --prefix tools playwright show-report tools/playwright-report   # after a failure
```

After an intended change to drawings or the sheet layout, review the new look and approve it with
`npx --prefix tools playwright test visual --update-snapshots`. `publish.sh` runs the full suite and
stops before pushing when anything fails.

## Publish on GitHub Pages

This folder is the root of the `nambtit/betomau` repository, and the site is served as is from the `main`
branch: there is no build step on GitHub. Commit your changes (or merge the pull request and pull `main`),
then run:

```sh
./publish.sh
```

The script checks the branch and working tree, type-checks, rebuilds and validates the generated files,
runs the browser tests, stamps a new site version (the publish time as `yyyymmddHHMM`, always newer than
the live version, shown in the footer) and commits it as "Release <version>", asks before making the
repository public (Pages on a free account needs a public repository), pushes `main`, turns Pages on for
the repository root and waits until https://nambtit.github.io/betomau/ serves the new version. Every
publish raises the version, so visitors get a fresh offline copy. A pull request merged on GitHub is served
without a new version until `./publish.sh` runs.

## Project layout

| Path | What it is |
|------|------------|
| `src/` | TypeScript source of the website's scripts: the app (`src/app/`), area detection, vector PDF writer, tracing font, photo engine, 3D coloring (`src/three-d/`: model kit, one file per model, renderer) |
| `index.html`, `assets/` | The website: compiled scripts (`assets/*.js`, built from `src/`), styles, font, opentype.js, photo WebAssembly, site version |
| `catalog.js` | Generated list of all pages, built from the SVG files |
| `data/<topic>.js` | Generated drawing bundles, loaded per topic by the editor |
| `sw.js`, `manifest.webmanifest` | Offline cache (generated) and app manifest |
| `pages/<topic>/<slug>.svg` | One coloring page per file |
| `docs/drawing-guide.md` | Rules every drawing follows (size, colors, line weights, review) |
| `tools/` | TypeScript Node scripts (Node 26, run directly) to build, generate, validate, review and serve pages; `booklets.ts` lists the themed books |
| `tools/photo/` | Photo engine source (AssemblyScript, compiled to WebAssembly by `npm --prefix tools run build:photo`) |
| `tools/tests/` | Playwright browser tests (`tools/playwright.config.ts`) |
| `publish.sh` | Checks, tests, stamps a newer version, pushes and publishes the site to GitHub Pages |

## Adding or changing pages

1. Draw a page following `docs/drawing-guide.md` and save it under `pages/<topic>/`.
2. Install the tools once with Node 26 (`nvm use` reads `.nvmrc`): `npm --prefix tools install`.
3. Check and preview:
   ```sh
   node tools/validate.ts
   node tools/sheet.ts pages/<topic> /tmp/review     # contact sheets as PNG, needs rsvg-convert
   ```
4. Rebuild the generated files (compiled `assets/*.js`, learning pages, `catalog.js`, `data/`,
   `assets/font-data.js`, `sw.js`):
   `npm --prefix tools run build`. Commit the generated files too; the host serves them as they are.

The alphabet, number and shape pages are generated by `tools/generate-learning-pages.ts` and the tracing
worksheets by `tools/generate-tracing-pages.ts`; letter pages reuse a drawn picture ("A is for Apple")
when one exists.

## Adding or changing 3D models

3D models are written in code with the model kit in `src/three-d/kit.ts`. The full recipe (look, parts,
coordinates, kit reference, step-by-step commands, the review sheet `npm --prefix tools run review:3d`, the
automatic tests and a prompt template) is in `docs/3d-model-guide.md`.

## Licenses

- Drawings (`pages/`, `data/`): Creative Commons Attribution 4.0 (CC BY 4.0), see `LICENSE-DRAWINGS.md`.
- Code: MIT License, see `LICENSE`.
- Baloo 2 font: SIL Open Font License, see `assets/fonts/OFL-Baloo2.txt`.
- opentype.js: MIT License, see `assets/vendor/LICENSE-opentype.txt`.
- three.js (bundled into `assets/three-d.js`): MIT License, see `assets/vendor/LICENSE-three.txt`.
