/** Splits a patch into header and circuits, and puts it together again for a given rig. */

import { isLabelLine, parsePatch, stripComment, type Label } from './patch';
import { isController, type Rig } from './rig';
import { declarations, labelLines } from './template';

/** Returns the circuits of a patch without title, labels and controller declarations. */
export function patchBody(text: string): string {
  const lines = text.split(/\r?\n/);
  const { controllers, circuits } = parsePatch(text);
  const first = circuits[0]?.line;
  if (!first) return '';
  const lastController = controllers.filter((c) => c.line < first).at(-1)?.line ?? 0;
  let start = first - 1;
  // A comment block directly above the first circuit describes it. Labels belong to the header.
  while (start > lastController && lines[start - 1]!.trim().startsWith('#')) start--;
  if (lines.slice(start, first - 1).some(isLabelLine)) start = first - 1;
  return lines
    .slice(start)
    .filter((line) => {
      const header = /^\[(\w+)\]$/.exec(stripComment(line).trim());
      return !(header && isController(header[1]!.toLowerCase()));
    })
    .join('\n')
    .trim();
}

export function composePatch(title: string, labels: Label[], rig: Rig, body: string): string {
  const heading = [`# ${title.replace(/\s+/g, ' ').trim()}`];
  if (labels.length) heading.push('#', labelLines(labels));
  return `${heading.join('\n')}\n\n${declarations(rig)}\n\n${patchBody(body)}\n`;
}
