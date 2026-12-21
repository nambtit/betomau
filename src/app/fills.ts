// ---------- colors per drawing ----------
import { isRecord } from './guards.ts';
import { store } from './storage.ts';
import type { Fill, FillRecord } from './types.ts';

/** Most drawings that keep their colors. */
export const FILLS_LIMIT = 60;
export const FILLS_PREFIX = 'fills:';

/** The saved colors of the drawing `id` with that id. */
export interface ColoredDrawing extends FillRecord {
  id: string;
}

const fillsKey = (id: string): `fills:${string}` => `${FILLS_PREFIX}${id}`;

const isFill = (value: unknown): value is Fill => isRecord(value) && typeof value.x === 'number' && typeof value.y === 'number'
  && (value.c === undefined || value.c === null || typeof value.c === 'string');

// The saved record of a drawing's colors as { t, f }, or null; the older bare-array form reads as t 0.
// Entries that are not fills are left out.
function readFillRecord(id: string): FillRecord | null {
  const saved = store.get(fillsKey(id), null);
  if (Array.isArray(saved)) return { t: 0, f: saved.filter(isFill) };
  if (isRecord(saved) && Array.isArray(saved.f)) return { t: Number(saved.t) || 0, f: saved.f.filter(isFill) };
  return null;
}
export const readFills = (id: string): Fill[] => readFillRecord(id)?.f ?? [];

// Every drawing with saved colors as { id, t, f }, most recently changed first.
export function coloredDrawings(): ColoredDrawing[] {
  const records: ColoredDrawing[] = [];
  for (const key of store.keys()) {
    if (!key.startsWith(FILLS_PREFIX)) continue;
    const id = key.slice(FILLS_PREFIX.length);
    const record = readFillRecord(id);
    if (record) records.push({ id, ...record });
  }
  return records.sort((a, b) => b.t - a.t);
}

// Drops the colors of the least recently changed drawings beyond `limit`.
export function trimFills(limit: number): void {
  coloredDrawings().slice(limit).forEach(record => store.set(fillsKey(record.id), null));
}

// Saves a drawing's fills stamped with the current time; an empty list removes them. When storage is
// full, the oldest colored drawings are dropped to make room. Keeps at most FILLS_LIMIT drawings.
export function writeFills(id: string, fills: Fill[]): void {
  const key = fillsKey(id);
  if (!fills.length) {
    store.set(key, null);
    return;
  }
  const isNew = readFillRecord(id) === null;
  const record: FillRecord = { t: Date.now(), f: fills };
  if (!store.set(key, record)) {
    trimFills(Math.floor(FILLS_LIMIT / 2));
    store.set(key, record);
  }
  if (isNew) trimFills(FILLS_LIMIT);
}
