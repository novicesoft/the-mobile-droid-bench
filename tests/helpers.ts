import { readFileSync } from 'node:fs';
import { Firmware, type FirmwareData } from '../src/core/firmware';
import { DroidEngine } from '../src/sim/engine';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url));

export const firmware = new Firmware(
  JSON.parse(read('src/core/generated/circuits.json').toString()) as FirmwareData,
);

export const createEngine = () =>
  DroidEngine.create(new Uint8Array(read('src/sim/generated/engine.wasm')).buffer);

export const example = (name: string) => read(`src/examples/${name}.ini`).toString();
