/** The DROID circuit database, generated from the Forge's own data. */

export type JackType =
  | 'cv'
  | 'integer'
  | 'trigger'
  | 'gate'
  | 'fraction'
  | 'voltperoctave'
  | 'text'
  | 'bipolar'
  | 'stepped';

export interface Jack {
  name: string;
  short: string;
  type: JackType;
  /** Number of jacks if this is a numbered series such as input1 … input16. */
  count?: number;
  start?: number;
  default?: string;
  /** How many jacks of this kind a new circuit should start with. */
  essential?: number;
  text: string;
}

export interface Circuit {
  title: string;
  category: string;
  page: number;
  ram: number;
  text: string;
  inputs: Jack[];
  outputs: Jack[];
}

export interface FirmwareData {
  firmware: string;
  ram: { master: number };
  circuits: Record<string, Circuit>;
}

export interface ResolvedJack {
  jack: Jack;
  direction: 'input' | 'output';
}

export class Firmware {
  readonly version: string;
  readonly ram: number;
  readonly names: string[];

  constructor(private readonly data: FirmwareData) {
    this.version = data.firmware;
    this.ram = data.ram.master;
    this.names = Object.keys(data.circuits);
  }

  circuit(name: string): Circuit | undefined {
    return Object.hasOwn(this.data.circuits, name) ? this.data.circuits[name] : undefined;
  }

  /** Finds a parameter by its full or abbreviated name, with or without a number. */
  jack(circuitName: string, parameter: string): ResolvedJack | undefined {
    const circuit = this.circuit(circuitName);
    if (!circuit) return undefined;
    for (const direction of ['input', 'output'] as const) {
      const jacks = direction === 'input' ? circuit.inputs : circuit.outputs;
      const jack =
        jacks.find((j) => matches(j, j.name, parameter)) ??
        jacks.find((j) => matches(j, j.short, parameter));
      if (jack) return { jack, direction };
    }
    return undefined;
  }

  /** A Markdown reference page for one circuit, used by the app and the assistant. */
  reference(name: string): string | undefined {
    const circuit = this.circuit(name);
    if (!circuit) return undefined;
    const row = (jack: Jack) => {
      const last = (jack.start ?? 1) + (jack.count ?? 1) - 1;
      const label = jack.count ? `${jack.name}${jack.start ?? 1} … ${jack.name}${last}` : jack.name;
      const fallback = jack.default === undefined ? '' : `, default ${jack.default}`;
      return `- \`${label}\` (${jack.type}${fallback}): ${jack.text.replace(/\s*\n\s*/g, ' ')}`;
    };
    return [
      `# ${name}: ${circuit.title}`,
      circuit.text,
      '## Inputs',
      ...circuit.inputs.map(row),
      '## Outputs',
      ...circuit.outputs.map(row),
    ].join('\n');
  }
}

function matches(jack: Jack, base: string, parameter: string): boolean {
  if (base === parameter) return true;
  if (!jack.count || !parameter.startsWith(base)) return false;
  const digits = parameter.slice(base.length);
  if (!/^[1-9]\d*$/.test(digits)) return false;
  const start = jack.start ?? 1;
  return Number(digits) >= start && Number(digits) < start + jack.count;
}
