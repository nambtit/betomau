// Classic-script entry: publishes the single-stroke font as window.BCB_STROKE_FONT.
import { covers, layout } from '../stroke-font.ts';

window.BCB_STROKE_FONT = Object.freeze({ layout, covers });
