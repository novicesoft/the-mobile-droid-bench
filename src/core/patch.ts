/** Reads the structure of a droid.ini file without judging it. */

import type { Firmware } from './firmware';
import { isController, parseRegister, registerName } from './rig';

export interface Assignment {
  line: number;
  name: string;
  value: string;
}

export interface Section {
  line: number;
  name: string;
  assignments: Assignment[];
}

export interface Label {
  register: string;
  /** Short name shown on the panel, at most 8 characters are safely visible in the Forge. */
  short: string;
  text: string;
}

export interface RegisterUse {
  register: string;
  /** Lines where the register feeds a circuit input. */
  reads: number[];
  /** Lines where a circuit writes to the register. */
  writes: number[];
}

export interface Patch {
  title: string;
  labels: Label[];
  controllers: Section[];
  circuits: Section[];
}

/** Removes a comment, but keeps # inside quoted text. */
export function stripComment(line: string): string {
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    if (line[i] === '"') quoted = !quoted;
    else if (line[i] === '#' && !quoted) return line.slice(0, i);
  }
  return line;
}

const LABEL = /^#\s*([A-Za-z][1-9]\d*(?:\.[1-9]\d*)?):\s*(?:\[([^\]]+)\]\s*)?(.*)$/;

export const isLabelLine = (line: string): boolean => LABEL.test(line.trim());

export function parsePatch(text: string): Patch {
  const patch: Patch = { title: '', labels: [], controllers: [], circuits: [] };
  let section: Section | undefined;

  text.split(/\r?\n/).forEach((raw, index) => {
    const line = index + 1;
    const body = stripComment(raw).trim();
    if (!body) {
      const comment = raw.trim();
      // Like the Forge, only read titles and labels above the first section.
      if (section || !comment.startsWith('#')) return;
      const label = LABEL.exec(comment);
      const register = label && parseRegister(label[1]!);
      if (register) {
        patch.labels.push({
          register: registerName(register),
          short: label[2]?.trim() ?? '',
          text: label[3]!.trim(),
        });
      } else if (!patch.title && !/^#\s*(LABELS:|-+\s*$|$)/.test(comment)) {
        patch.title = comment.replace(/^#+\s*/, '');
      }
      return;
    }
    const header = /^\[\s*([^\]]*?)\s*\]$/.exec(body);
    if (header) {
      section = { line, name: header[1]!.toLowerCase(), assignments: [] };
      (isController(section.name) ? patch.controllers : patch.circuits).push(section);
      return;
    }
    const equals = body.indexOf('=');
    if (section && equals > 0) {
      section.assignments.push({
        line,
        name: body.slice(0, equals).trim().toLowerCase(),
        value: body.slice(equals + 1).trim(),
      });
    }
  });
  return patch;
}

/** All registers named in a value, for example P1.2 and I1 in `I1 * P1.2`. */
export function registersIn(value: string): string[] {
  const code = value.replace(/"[^"]*"/g, '');
  const found = code.match(/(?<![A-Za-z0-9_.])[A-Za-z][1-9]\d*(?:\.[1-9]\d*)?(?![A-Za-z0-9_.])/g);
  return (found ?? []).map((name) => registerName(parseRegister(name)!));
}

/** Lists every register the patch uses, in order of first use. */
export function registerUses(patch: Patch, firmware: Firmware): RegisterUse[] {
  const uses = new Map<string, RegisterUse>();
  for (const circuit of patch.circuits) {
    for (const { line, name, value } of circuit.assignments) {
      const isOutput = firmware.jack(circuit.name, name)?.direction === 'output';
      for (const register of registersIn(value)) {
        const use = uses.get(register) ?? { register, reads: [], writes: [] };
        (isOutput ? use.writes : use.reads).push(line);
        uses.set(register, use);
      }
    }
  }
  return [...uses.values()];
}
