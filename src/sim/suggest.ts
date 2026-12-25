/** Chooses starting positions for the virtual hardware, so that a patch reacts right away. */

import type { Firmware } from '../core/firmware';
import { registersIn, type Patch } from '../core/patch';
import { defaultSource, type Source } from './sources';

/** Pots in the middle, switches in the centre, buttons released. */
export const defaultControl = (register: string): number =>
  register.startsWith('P') ? 0.5 : register.startsWith('S') ? 1 : 0;

/** Suggests what to plug into an input, judging by the circuit inputs that it feeds. */
export function suggestSource(register: string, patch: Patch, firmware: Firmware): Source {
  const values = patch.circuits.flatMap((circuit) =>
    circuit.assignments.map((a) => ({ circuit: circuit.name, ...a })),
  );
  // An input with an internal default already does something while it is empty.
  if (values.some(({ value }) => value.toUpperCase() === register.replace('I', 'N')))
    return defaultSource('off');
  for (const { circuit, name, value } of values) {
    if (!registersIn(value).includes(register)) continue;
    const jack = firmware.jack(circuit, name)?.jack;
    if (jack?.type === 'trigger' && jack.name.includes('clock')) return defaultSource('clock');
    if (jack?.type === 'voltperoctave' && register.startsWith('I')) return defaultSource('note');
  }
  return defaultSource('off');
}
