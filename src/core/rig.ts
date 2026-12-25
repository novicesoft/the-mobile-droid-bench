/** The user's hardware: one MASTER, its G8 expanders and the controllers in wiring order. */

export const MODULES = {
  p10: { name: 'P10', P: 10, B: 0, L: 0, S: 0 },
  p2b8: { name: 'P2B8', P: 2, B: 8, L: 8, S: 0 },
  p8s8: { name: 'P8S8', P: 8, B: 0, L: 8, S: 8 },
} as const;

export type ModuleKind = keyof typeof MODULES;
export type ControlType = 'P' | 'B' | 'L' | 'S';

export interface Rig {
  controllers: ModuleKind[];
  /** Number of G8 gate expanders. */
  g8: number;
}

export const DEFAULT_RIG: Rig = {
  controllers: ['p10', 'p10', 'p2b8', 'p2b8', 'p8s8'],
  g8: 1,
};

/** Controllers the DROID knows but this app does not support yet. */
const OTHER_MODULES = ['p4b2', 's10', 'b32', 'e4', 'm4', 'db8e', 'x7'];

export const isModuleKind = (name: string): name is ModuleKind => Object.hasOwn(MODULES, name);
export const isController = (name: string): boolean =>
  isModuleKind(name) || OTHER_MODULES.includes(name);

const needs = (hardware: string, circuits: string[]) =>
  circuits.map((name) => [name, hardware] as const);

/** Circuits that do nothing without hardware outside the supported rig. */
export const UNAVAILABLE: ReadonlyMap<string, string> = new Map([
  ...needs('an X7 or a MASTER18', ['midiin', 'midiout', 'midithrough', 'firefacecontrol']),
  ...needs('an M4', ['motoquencer', 'motorfader', 'faderbank', 'fadermatrix', 'unusedfaders']),
  ...needs('an E4 or a DB8E', ['encoder', 'encoderbank', 'encoquencer']),
  ...needs('a DB8E', ['display']),
  ...needs('a MASTER18', ['outputcalibrator', 'vcotuner']),
  ...needs('a Sinfonion', ['sinfonionlink']),
]);

export interface Register {
  type: string;
  /** Controller number for P, B, L and S, expander number for G, otherwise 0. */
  unit: number;
  number: number;
}

export function parseRegister(text: string): Register | undefined {
  const match = /^([A-Z])([1-9]\d*)(?:\.([1-9]\d*))?$/.exec(text.toUpperCase());
  if (!match) return undefined;
  const [, type, first, second] = match;
  if (type === 'G') {
    return second
      ? { type, unit: Number(first), number: Number(second) }
      : { type, unit: 1, number: Number(first) };
  }
  if (second) return { type: type!, unit: Number(first), number: Number(second) };
  return { type: type!, unit: 0, number: Number(first) };
}

/** One spelling per register, so that G3 and G1.3 count as the same jack. */
export function registerName({ type, unit, number }: Register): string {
  if (type === 'G') return unit === 1 ? `G${number}` : `G${unit}.${number}`;
  return unit ? `${type}${unit}.${number}` : `${type}${number}`;
}

/** Explains why a register does not exist on this rig, or returns undefined if it does. */
export function registerProblem(register: Register, rig: Rig): string | undefined {
  const { type, unit, number } = register;
  const name = registerName(register);
  if (type === 'I' || type === 'O' || type === 'N') {
    return unit === 0 && number <= 8
      ? undefined
      : `${name} does not exist. The MASTER has ${type}1 to ${type}8.`;
  }
  if (type === 'G') {
    return unit <= rig.g8 && number <= 8
      ? undefined
      : `${name} needs a G8 that is not in your rig.`;
  }
  if (type === 'P' || type === 'B' || type === 'L' || type === 'S') {
    const kind = rig.controllers[unit - 1];
    if (!kind)
      return `${name} is on controller ${unit}, but your rig has ${rig.controllers.length}.`;
    const count = MODULES[kind][type];
    if (number <= count) return undefined;
    const what = { P: 'pots', B: 'buttons', L: 'LEDs', S: 'switches' }[type];
    return `${name} does not exist. Controller ${unit} is a ${MODULES[kind].name} with ${count || 'no'} ${what}.`;
  }
  if (type === 'E') return `${name} needs an E4 or a DB8E.`;
  return undefined;
}
