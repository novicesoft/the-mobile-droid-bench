import { Fragment, type ReactNode } from 'react';

const INLINE = /`([^`]+)`|\*\*([^*]+)\*\*|\*([^*\s][^*]*)\*/g;

function inline(text: string): ReactNode[] {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(INLINE)) {
    parts.push(text.slice(last, match.index));
    const [all, code, bold, italic] = match;
    if (code !== undefined) parts.push(<code key={match.index}>{code}</code>);
    else if (bold !== undefined) parts.push(<strong key={match.index}>{inline(bold)}</strong>);
    else parts.push(<em key={match.index}>{italic}</em>);
    last = match.index + all.length;
  }
  parts.push(text.slice(last));
  return parts;
}

const BULLET = /^\s*[-*•]\s+/;
const NUMBER = /^\s*\d+[.)]\s+/;
const cells = (line: string) =>
  line
    .trim()
    .replace(/^\||\|$/g, '')
    .split('|')
    .map((cell) => cell.trim());

/** Collects list items, including lines that continue the item above. */
function items(lines: string[], marker: RegExp): string[] {
  const result: string[] = [];
  for (const line of lines)
    if (marker.test(line)) result.push(line.replace(marker, ''));
    else result[result.length - 1] += ` ${line.trim()}`;
  return result;
}

function block(lines: string[]): ReactNode {
  const first = lines[0]!;
  const heading = /^(#{1,6})\s+(.*)$/.exec(first);
  if (heading) {
    const Tag = heading[1]!.length === 1 ? 'h3' : 'h4';
    return (
      <>
        <Tag>{inline(heading[2]!)}</Tag>
        {lines.length > 1 && block(lines.slice(1))}
      </>
    );
  }
  if (lines.length > 1 && lines.every((line) => line.includes('|'))) {
    const [head, ...rows] = lines.filter((line) => !/^[\s|:-]+$/.test(line)).map(cells);
    return (
      <div className="table">
        <table>
          <thead>
            <tr>
              {head!.map((cell, i) => (
                <th key={i}>{inline(cell)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, r) => (
              <tr key={r}>
                {row.map((cell, i) => (
                  <td key={i}>{inline(cell)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  for (const [marker, List] of [
    [BULLET, 'ul'],
    [NUMBER, 'ol'],
  ] as const) {
    const start = lines.findIndex((line) => marker.test(line));
    if (start === -1) continue;
    return (
      <>
        {start > 0 && <p>{inline(lines.slice(0, start).join(' '))}</p>}
        <List>
          {items(lines.slice(start), marker).map((item, i) => (
            <li key={i}>{inline(item)}</li>
          ))}
        </List>
      </>
    );
  }
  return <p>{inline(lines.join(' '))}</p>;
}

/** Shows the small part of Markdown that the manual and the assistant use. Never inserts HTML. */
export function Markdown({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  // Odd parts lie between code fences.
  text.split(/^[ \t]*```.*$/m).forEach((part, index) => {
    if (index % 2) {
      blocks.push(<pre>{part.replace(/^\n+|\s+$/g, '')}</pre>);
      return;
    }
    for (const paragraph of part.split(/\n\s*\n/)) {
      const lines = paragraph.split('\n').filter((line) => line.trim());
      if (lines.length) blocks.push(block(lines));
    }
  });
  return (
    <div className="markdown">
      {blocks.map((content, i) => (
        <Fragment key={i}>{content}</Fragment>
      ))}
    </div>
  );
}
