// ---------- colors per 3D model ----------
import { modelEntryById } from '../three-d/catalog.ts';
import { ERASER, PALETTE } from './coloring.ts';
import { isRecord } from './guards.ts';
import { store } from './storage.ts';
import type { PartColorRecord, PartColors } from './types.ts';

/** Most 3D models that keep their colors. */
export const FILLS_3D_LIMIT = 30;
export const FILLS_3D_PREFIX = 'fills3d:';

/** The saved colors of the 3D model with id `id`. */
interface ColoredModel extends PartColorRecord {
  id: string;
}

const fillsKey = (id: string): `fills3d:${string}` => `${FILLS_3D_PREFIX}${id}`;

// The saved record of a model's colors, or null when there is none. Colors that are not palette colors
// (or the eraser, which is no color) are left out.
function readRecord(id: string): PartColorRecord | null {
  const saved = store.get(fillsKey(id), null);
  if (!isRecord(saved) || !isRecord(saved.f)) return null;
  const partColors: PartColors = {};
  for (const [key, color] of Object.entries(saved.f)) {
    if (typeof color === 'string' && color !== ERASER && PALETTE.includes(color)) partColors[key] = color;
  }
  return { t: Number(saved.t) || 0, f: partColors };
}

/** The saved colors of a model by part; none for an unknown or unreadable record. */
export const readFills3d = (id: string): PartColors => readRecord(id)?.f ?? {};

/** Every 3D model of the catalog with saved colors, most recently changed first. */
export function coloredModels(): ColoredModel[] {
  const coloredModelList: ColoredModel[] = [];
  for (const key of store.keys()) {
    if (!key.startsWith(FILLS_3D_PREFIX)) continue;
    const id = key.slice(FILLS_3D_PREFIX.length);
    const record = readRecord(id);
    if (record && modelEntryById(id)) coloredModelList.push({ id, ...record });
  }
  return coloredModelList.sort((a, b) => b.t - a.t);
}

/** Drops the colors of the least recently changed models beyond `limit`. */
export function trimFills3d(limit: number): void {
  coloredModels().slice(limit).forEach(coloredModel => store.set(fillsKey(coloredModel.id), null));
}

/** Saves a model's colors stamped with the current time; no colors removes the key. When storage is full,
 * the oldest colored models are dropped to make room. Keeps at most FILLS_3D_LIMIT models. */
export function writeFills3d(id: string, partColors: PartColors): void {
  const key = fillsKey(id);
  if (!Object.keys(partColors).length) {
    store.set(key, null);
    return;
  }
  const isNew = readRecord(id) === null;
  const record: PartColorRecord = { t: Date.now(), f: partColors };
  if (!store.set(key, record)) {
    trimFills3d(Math.floor(FILLS_3D_LIMIT / 2));
    store.set(key, record);
  }
  if (isNew) trimFills3d(FILLS_3D_LIMIT);
}
