// The 3D models offered for coloring: id and names only, with no three.js code, so the app can list
// them and check stored colors without loading the 3D script.

/** A 3D model as listed in the app: its id (also the file name of its thumbnail) and its names. */
export interface ModelEntry {
  id: string;
  vi: string;
  en: string;
}

/** Every 3D model in gallery order. */
export const modelEntries: readonly ModelEntry[] = [
  { id: 'cow', vi: 'Con bò', en: 'Cow' },
  { id: 'cat', vi: 'Con mèo', en: 'Cat' },
  { id: 'house', vi: 'Ngôi nhà', en: 'House' },
  { id: 'car', vi: 'Xe ô tô', en: 'Car' },
];

/** The model entry with `id`, or undefined when there is none. */
export const modelEntryById = (id: string): ModelEntry | undefined => modelEntries.find(modelEntry => modelEntry.id === id);

/** The site-relative URL of a model's thumbnail: its line drawing from the starting view, 360 px square. */
export const modelThumbUrl = (id: string): string => `assets/three-d/${id}.png`;
