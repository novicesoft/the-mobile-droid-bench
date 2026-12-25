/**
 * Decides whether a patch is ready for the module. The engine applies the same rules as the
 * hardware when it loads a patch. This file adds what the engine cannot know: the user's rig.
 */

import type { Firmware } from './firmware';
import { parsePatch, registerUses, stripComment, type Patch } from './patch';
import {
  MODULES,
  UNAVAILABLE,
  isModuleKind,
  parseRegister,
  registerProblem,
  type Rig,
} from './rig';

export interface Problem {
  line: number;
  severity: 'error' | 'warning';
  message: string;
}

export interface LoadReport {
  ok: boolean;
  ramUsed: number;
  /** Bytes of the patch without comments, spaces and long names. */
  size: number;
  errors: { line: number; message: string }[];
  warnings: string[];
}

export interface CheckResult {
  ok: boolean;
  problems: Problem[];
  ramUsed: number;
  ramTotal: number;
  size: number;
}

/** The hardware refuses longer lines. The simulation engine does not check this. */
const MAX_LINE_LENGTH = 63;

function checkLineLengths(text: string): Problem[] {
  return text.split(/\r?\n/).flatMap((raw, index) => {
    const length = stripComment(raw).trim().replace(/\s+/g, ' ').length;
    if (length <= MAX_LINE_LENGTH) return [];
    const message = `This line has ${length} characters, but the DROID reads at most ${MAX_LINE_LENGTH}. Use shorter cable names.`;
    return [{ line: index + 1, severity: 'error' as const, message }];
  });
}

export function checkRig(patch: Patch, firmware: Firmware, rig: Rig): Problem[] {
  const problems: Problem[] = [];
  const error = (line: number, message: string) =>
    problems.push({ line, severity: 'error', message });
  const warn = (line: number, message: string) =>
    problems.push({ line, severity: 'warning', message });

  patch.controllers.forEach((section, index) => {
    const expected = rig.controllers[index];
    if (section.name === expected) return;
    const position = `Controller ${index + 1}`;
    if (!expected) error(section.line, `${position} is not in your rig.`);
    else
      error(
        section.line,
        `${position} in your rig is a ${MODULES[expected].name}, not [${section.name}].`,
      );
  });

  for (const circuit of patch.circuits) {
    const hardware = UNAVAILABLE.get(circuit.name);
    if (hardware) error(circuit.line, `[${circuit.name}] needs ${hardware}.`);
    else if (firmware.circuit(circuit.name)?.category === 'deprecated')
      warn(circuit.line, `[${circuit.name}] is outdated. Use a newer circuit instead.`);
  }

  const declared: Rig = {
    ...rig,
    controllers: patch.controllers.map((c) => c.name).filter(isModuleKind),
  };
  for (const { register, reads, writes } of registerUses(patch, firmware)) {
    const parsed = parseRegister(register)!;
    const line = Math.min(...reads, ...writes);
    const missing = registerProblem(parsed, rig);
    if (missing) error(line, missing);
    else if (registerProblem(parsed, declared))
      error(line, `${register} is used, but controller ${parsed.unit} is not declared at the top.`);
    if (writes.length > 1)
      warn(writes[1]!, `${register} is already written in line ${writes[0]}. The last one wins.`);
  }
  return problems;
}

export function checkPatch(
  text: string,
  firmware: Firmware,
  rig: Rig,
  load: (text: string) => LoadReport,
): CheckResult {
  const patch = parsePatch(text);
  const report = load(text);
  const problems = [...checkRig(patch, firmware, rig), ...checkLineLengths(text)];
  const seen = new Set(problems.filter((p) => p.severity === 'error').map((p) => p.line));
  for (const { line, message } of report.errors)
    if (!seen.has(line) || line === 0) problems.push({ line, severity: 'error', message });
  if (!patch.circuits.length)
    problems.push({ line: 1, severity: 'error', message: 'The patch has no circuits yet.' });
  problems.sort((a, b) => a.line - b.line);
  return {
    ok: problems.every((p) => p.severity !== 'error'),
    problems,
    ramUsed: report.ramUsed,
    ramTotal: firmware.ram,
    size: report.size,
  };
}
