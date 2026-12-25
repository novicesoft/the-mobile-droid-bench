/** Conversion between voltages at a jack and the numbers the DROID uses inside. */

const VOLTS_PER_UNIT = 10;
const GATE_OUT_VOLTS = 5;
const GATE_IN_THRESHOLD = 0.75;
/** From this value on, the DROID treats a number as "on". */
export const HIGH = 0.1;

const isGateJack = (register: string) => register.startsWith('G');
export const isJack = (register: string) => /^[IONG]\d/.test(register);

export function toRaw(register: string, volts: number): number {
  if (isGateJack(register)) return volts >= GATE_IN_THRESHOLD ? 1 : 0;
  return volts / VOLTS_PER_UNIT;
}

export function toVolts(register: string, raw: number): number {
  if (isGateJack(register)) return raw >= HIGH ? GATE_OUT_VOLTS : 0;
  return Math.max(-10, Math.min(10, raw * VOLTS_PER_UNIT));
}
