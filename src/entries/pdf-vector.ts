// Classic-script entry: publishes the vector PDF writer as window.BCB_PDF.
import { sheetsToPdf } from '../pdf-vector.ts';

window.BCB_PDF = { sheetsToPdf };
