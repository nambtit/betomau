// Every 3D model, in the order of the catalog (catalog.ts).
import type { ModelDef } from './kit.ts';
import { car } from './models/car.ts';
import { cat } from './models/cat.ts';
import { cow } from './models/cow.ts';
import { house } from './models/house.ts';

/** The model definitions by id. */
export const modelDefs: ReadonlyMap<string, ModelDef> = new Map([cow, cat, house, car].map(modelDef => [modelDef.id, modelDef]));
