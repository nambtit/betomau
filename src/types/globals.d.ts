// Globals shared by the classic scripts in assets/. Each library script defines one global holding the
// functions its module exports; the data scripts (catalog.js, data/<topic>.js, font-data.js, photo-wasm.js)
// define plain data. Library globals are optional: they exist only once their script has loaded.
export {};

declare global {
  interface Window {
    /** Topics, pages and booklets (catalog.js). */
    CATALOG: import('./catalog.ts').Catalog;
    /** Drawing markup per page id "<topic>/<slug>" (data/<topic>.js). */
    BCB_DRAWINGS?: Record<string, string>;
    /** Baloo 2 ExtraBold TrueType font, base64 (assets/font-data.js). */
    BCB_FONT?: string;
    /** Site version, the publish time as yyyymmddHHMM on a 24-hour clock, e.g. "202612211418" (assets/version.js). */
    BCB_VERSION?: string;
    /** True while assets/refresh.js resets the site for a ?refresh link; the app does not start then. */
    BCB_REFRESHING?: boolean;
    /** Photo engine WebAssembly module, base64 (assets/photo-wasm.js). */
    BCB_PHOTO_WASM?: string;
    BCB_REGIONS?: { mapDrawing: typeof import('../regions.ts').mapDrawing };
    BCB_STROKE_FONT?: Readonly<{
      layout: typeof import('../stroke-font.ts').layout;
      covers: typeof import('../stroke-font.ts').covers;
    }>;
    BCB_PDF?: { sheetsToPdf: typeof import('../pdf-vector.ts').sheetsToPdf };
    BCB_PHOTO?: { toColoringPage: typeof import('../photo.ts').toColoringPage };
    /** 3D coloring stage with three.js (assets/three-d.js). */
    BCB_3D?: import('../three-d/api.ts').ThreeDLibrary;
    /** Test hook of the open 3D editor (src/app/three-d-page.ts): where a part is on screen, the orbit
     * and the shown parts. Present only while a 3D editor is open. */
    BCB_3D_TEST?: {
      partPoint(key: string): { x: number; y: number } | null;
      orbit(): import('../three-d/api.ts').Orbit;
      parts(): import('../three-d/api.ts').PartInfo[];
    };
  }
}
