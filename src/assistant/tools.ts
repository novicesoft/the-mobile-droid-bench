import { checkPatch, type CheckResult } from '../core/check';
import { composePatch } from '../core/compose';
import type { Firmware } from '../core/firmware';
import type { Label } from '../core/patch';
import { parseRegister, registerName, registerProblem, type Rig } from '../core/rig';
import type { DroidEngine } from '../sim/engine';
import { runScenario, type Step } from '../sim/scenario';
import type { ToolDefinition } from './client';

export interface Workbench {
  firmware: Firmware;
  rig: Rig;
  /** An engine for the assistant alone, so that it does not disturb the running simulation. */
  engine: DroidEngine;
}

export interface Proposal {
  title: string;
  patch: string;
  summary: string;
  labels: Label[];
  limits: string[];
  ideas: string[];
  check: CheckResult;
}

export interface ToolResult {
  content: string;
  proposal?: Proposal;
}

const text = (description: string) => ({ type: 'string', description });
const list = (description: string) => ({ type: 'array', items: { type: 'string' }, description });
const PATCH = text('All circuits of the patch, without title and controller declarations.');

const define = (
  name: string,
  description: string,
  properties: Record<string, object>,
): ToolDefinition => ({
  type: 'function',
  function: {
    name,
    description,
    parameters: { type: 'object', properties, required: Object.keys(properties) },
  },
});

export const TOOLS: ToolDefinition[] = [
  define(
    'read_circuits',
    'Returns the manual pages of circuits with all parameters and examples.',
    {
      names: list('Circuit names, for example ["minifonion", "pot"]. At most 8 per call.'),
    },
  ),
  define(
    'check_patch',
    'Checks a patch like the hardware does and reports errors and memory use.',
    {
      patch: PATCH,
    },
  ),
  define(
    'simulate_patch',
    'Runs a patch in a simulator and returns measured signals after each step.',
    {
      patch: PATCH,
      steps: {
        type: 'array',
        description: 'Steps that run one after the other. Settings stay until they are changed.',
        items: {
          type: 'object',
          properties: {
            set: {
              type: 'object',
              additionalProperties: { type: 'number' },
              description:
                'Registers to set. Jacks (I, G) in volts, pots and sliders 0 to 1, buttons 0 or 1, switches 0 to 2. Example: {"I1": 0.1667, "P1.1": 0.5}',
            },
            clock: {
              type: 'object',
              additionalProperties: { type: 'number' },
              description: 'Sixteenth-note clocks to plug into jacks, in BPM. Example: {"I1": 120}',
            },
            ms: {
              type: 'number',
              description: 'How long to run in milliseconds. All steps together at most 60000.',
            },
          },
          required: ['ms'],
        },
      },
      read: list(
        'Signals to measure: registers such as "O1" and "G1", or cables such as "_CLOCK". Jacks are reported in volts.',
      ),
    },
  ),
  define('deliver_patch', 'Gives the finished patch to the user. Fails if the patch has errors.', {
    title: text('Short name for the patch, two to five words.'),
    patch: PATCH,
    summary: text(
      "What the patch does and how to use it, in the user's language, two to four sentences.",
    ),
    controls: {
      type: 'array',
      description: 'Every jack, pot, button, slider and switch that the patch uses. No LEDs.',
      items: {
        type: 'object',
        properties: {
          register: text('For example "I1" or "P1.2".'),
          short: text('Label for the panel, at most 8 characters.'),
          text: text('What it does, in a few words.'),
        },
        required: ['register', 'short', 'text'],
      },
    },
    limits: list('Assumptions and limits the user should know. Can be empty.'),
    ideas: list('One or two ideas for changing or extending the patch.'),
  }),
];

/** What the user sees while a tool runs. */
export function toolStatus(name: string, args: Record<string, unknown>): string {
  switch (name) {
    case 'read_circuits':
      return `Reading about ${strings(args.names).join(', ') || 'circuits'}`;
    case 'check_patch':
      return 'Checking the patch';
    case 'simulate_patch':
      return 'Trying it in the simulator';
    case 'deliver_patch':
      return 'Finishing the patch';
    default:
      return 'Working';
  }
}

const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];

const round = (value: number) => Math.round(value * 1000) / 1000;

export function runTool(name: string, args: Record<string, unknown>, bench: Workbench): ToolResult {
  const { firmware, rig, engine } = bench;
  const body = typeof args.patch === 'string' ? args.patch : '';

  /** Line numbers mean little to a model, so every problem quotes its line. */
  const describe = (patch: string, check: CheckResult) => {
    const lines = patch.split('\n');
    return check.problems.map(
      (p) => `${p.severity} in "${(lines[p.line - 1] ?? '').trim()}": ${p.message}`,
    );
  };
  const inspect = (patch: string) => checkPatch(patch, firmware, rig, (t) => engine.load(t));

  switch (name) {
    case 'read_circuits': {
      const pages = strings(args.names)
        .slice(0, 8)
        .map((n) => firmware.reference(n.toLowerCase()) ?? `There is no circuit called "${n}".`);
      return { content: pages.join('\n\n---\n\n') || 'No circuit names were given.' };
    }

    case 'check_patch': {
      const patch = composePatch('Draft', [], rig, body);
      const check = inspect(patch);
      return {
        content: JSON.stringify({
          ok: check.ok,
          problems: describe(patch, check),
          memory: `${check.ramUsed} of ${check.ramTotal} bytes`,
        }),
      };
    }

    case 'simulate_patch': {
      const patch = composePatch('Draft', [], rig, body);
      const steps = (Array.isArray(args.steps) ? (args.steps as Step[]) : []).slice(0, 48);
      const read = strings(args.read).slice(0, 24);
      const result = runScenario(engine, patch, steps, read);
      if (!result.report.ok)
        return {
          content: JSON.stringify({ ok: false, problems: describe(patch, inspect(patch)) }),
        };
      return {
        content: JSON.stringify({
          ok: true,
          unknown: [...result.unknown, ...notInRig(steps, read, rig)],
          steps: result.steps.map((step) =>
            Object.fromEntries(
              Object.entries(step).map(([signal, r]) => [
                signal,
                { end: round(r.end), min: round(r.min), max: round(r.max), rises: r.rises },
              ]),
            ),
          ),
        }),
      };
    }

    case 'deliver_patch': {
      const title = typeof args.title === 'string' ? args.title : 'New patch';
      const labels = readLabels(args.controls, rig);
      const patch = composePatch(title, labels, rig, body);
      const check = inspect(patch);
      if (!check.ok)
        return {
          content: JSON.stringify({ delivered: false, problems: describe(patch, check) }),
        };
      return {
        content: JSON.stringify({ delivered: true }),
        proposal: {
          title,
          patch,
          summary: typeof args.summary === 'string' ? args.summary : '',
          labels,
          limits: strings(args.limits),
          ideas: strings(args.ideas),
          check,
        },
      };
    }

    default:
      return { content: `There is no tool called "${name}".` };
  }
}

/** The engine knows every register of the DROID family, also those the user does not have. */
function notInRig(steps: Step[], read: string[], rig: Rig): string[] {
  const names = steps.flatMap((s) => [...Object.keys(s.set ?? {}), ...Object.keys(s.clock ?? {})]);
  return [...new Set([...names, ...read])].filter((name) => {
    const register = parseRegister(name);
    return register && registerProblem(register, rig);
  });
}

function readLabels(value: unknown, rig: Rig): Label[] {
  if (!Array.isArray(value)) return [];
  const oneLine = (v: unknown) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '');
  return value.flatMap((entry: Record<string, unknown>) => {
    const register = parseRegister(oneLine(entry?.register));
    if (!register || registerProblem(register, rig)) return [];
    const short = oneLine(entry.short).replace(/[[\]]/g, '').slice(0, 8).trim();
    return [{ register: registerName(register), short, text: oneLine(entry.text) }];
  });
}
