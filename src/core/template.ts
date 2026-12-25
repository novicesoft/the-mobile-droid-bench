/** Building blocks for new patches. */

import type { Circuit, Jack } from './firmware';
import type { Label } from './patch';
import type { Rig } from './rig';

export const declarations = (rig: Rig): string => rig.controllers.map((c) => `[${c}]`).join('\n');

export const emptyPatch = (rig: Rig, title = 'New patch'): string =>
  `# ${title}\n\n${declarations(rig)}\n`;

/** Text for a new circuit with the parameters that people usually set first. */
export function circuitTemplate(name: string, circuit: Circuit): string {
  const lines = (jacks: Jack[]) =>
    jacks
      .filter((j) => j.essential)
      .flatMap((j) =>
        Array.from({ length: j.count ? j.essential! : 1 }, (_, i) => {
          const parameter = j.count ? `${j.name}${(j.start ?? 1) + i}` : j.name;
          return `    # ${parameter} =`;
        }),
      );
  return [`[${name}]`, ...lines(circuit.inputs), ...lines(circuit.outputs)].join('\n') + '\n';
}

/** Header lines in the format that the Forge shows as labels on the modules. */
export function labelLines(labels: Label[]): string {
  return labels
    .map(({ register, short, text }) =>
      `#  ${register}: ${short ? `[${short}] ` : ''}${text}`.trimEnd(),
    )
    .join('\n');
}
