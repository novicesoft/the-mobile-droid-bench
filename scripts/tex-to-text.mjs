// A small converter for the LaTeX subset used in the DROID circuit descriptions.

const SYMBOLS = {
  sharp: '♯',
  flat: '♭',
  dots: '…',
  rightarrow: '→',
  longrightarrow: '→',
  Rightarrow: '⇒',
  leftarrow: '←',
  Leftarrow: '⇐',
  leftrightarrow: '↔',
  Updownarrow: '⇕',
  to: '→',
  times: '×',
  infty: '∞',
  pm: '±',
  pi: 'π',
  circ: '°',
  textdegree: '°',
  droid: 'DROID',
  meighteen: 'MASTER18',
  msixteen: 'MASTER',
};

// Environments that only make sense as graphics.
const GRAPHICS = ['tikzpicture', 'axis', 'lfounipolar', 'lfobipolar', 'figure', 'wrapfigure'];

function ordinal(n) {
  const suffix = n % 100 >= 11 && n % 100 <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
  return `${n}${suffix}`;
}

/** Returns the index after the group that opens at `open`, honouring nesting. */
function groupEnd(text, open) {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === '\\') i++;
    else if (text[i] === '{') depth++;
    else if (text[i] === '}' && --depth === 0) return i + 1;
  }
  return text.length;
}

/** Replaces `\name{arg}...` using `fn(...args)`. Arguments may contain nested groups. */
function replaceCommand(text, name, argCount, fn) {
  const token = `\\${name}{`;
  let out = '';
  let pos = 0;
  for (;;) {
    const at = text.indexOf(token, pos);
    if (at < 0) return out + text.slice(pos);
    out += text.slice(pos, at);
    let cursor = at + token.length - 1;
    const args = [];
    for (let i = 0; i < argCount && text[cursor] === '{'; i++) {
      const end = groupEnd(text, cursor);
      args.push(text.slice(cursor + 1, end - 1));
      cursor = end;
    }
    out += fn(...args);
    pos = cursor;
  }
}

/** Replaces `{\name content}` using `fn(content)`. */
function replaceSwitch(text, name, fn) {
  const pattern = new RegExp(`\\{\\\\${name}(?![a-zA-Z])\\s*`);
  for (;;) {
    const match = pattern.exec(text);
    if (!match) return text;
    const end = groupEnd(text, match.index);
    const inner = text.slice(match.index + match[0].length, end - 1);
    text = text.slice(0, match.index) + fn(inner) + text.slice(end);
  }
}

function dropEnvironment(text, name) {
  const pattern = new RegExp(`\\\\begin\\{${name}\\}[\\s\\S]*?\\\\end\\{${name}\\}`, 'g');
  return text.replace(pattern, '');
}

function prose(text) {
  for (const name of GRAPHICS) text = dropEnvironment(text, name);
  text = replaceCommand(text, 'newenvironment', 3, () => '');
  text = replaceCommand(text, 'includegraphics', 1, () => '');
  text = replaceCommand(text, 'vspace', 1, () => '');
  text = replaceCommand(text, 'hspace', 1, () => '');
  text = replaceCommand(text, 'subsubsection*', 1, (t) => `\n### ${t}\n`);
  text = replaceCommand(text, 'subsection*', 1, (t) => `\n## ${t}\n`);
  text = replaceCommand(text, 'circuit', 1, (t) => `\`${t}\``);
  text = replaceCommand(text, 'uicircuit', 1, (t) => `\`${t}\``);
  text = replaceCommand(text, 'textcolor', 2, (_, t) => t);
  text = replaceCommand(text, 'frac', 2, (a, b) => `${a}/${b}`);
  text = replaceCommand(text, 'sqrt', 1, (t) => `√(${t})`);
  for (const name of ['jacktablerow', 'jacktablerowE'])
    text = replaceCommand(text, name, 3, (...cells) => `- ${cells.join(': ')}\n`);
  for (const name of ['t', 'tt']) text = replaceSwitch(text, name, (t) => `\`${t.trim()}\``);
  for (const name of ['it', 'bf', 'footnotesize']) text = replaceSwitch(text, name, (t) => t);

  text = text
    .replace(/\\begin\{(?:tabular|array)\}(?:\[[^\]]*\])?\{[^}]*\}/g, '')
    .replace(/\\(?:begin|end)\{[^}]*\}(?:\[[^\]]*\])?(?:\{[^}]*\})?/g, '\n')
    .replace(/\\hline|\\hrule/g, '')
    .replace(/\\\\(?:\[[^\]]*\])?/g, '\n')
    .replace(/^\s*\\item\s*/gm, '- ')
    .replace(/\\nth\{?(\d+)\}?/g, (_, n) => ordinal(Number(n)))
    .replace(/\\(sharp|flat)\s+(?=\d)/g, (_, name) => SYMBOLS[name])
    .replace(/(?<!\\)&/g, '|')
    .replace(/\\([%#&_$ {}])/g, '$1')
    .replace(/\\([a-zA-Z]+)\*?/g, (_, name) => SYMBOLS[name] ?? '')
    .replace(/(\w)\$?\^\{?(\w+)\}?\$?/g, '$1^$2')
    .replace(/\$([^$\n]*)\$/g, '$1')
    .replace(/``/g, '“')
    .replace(/''/g, '”')
    .replace(/\\"/g, '"')
    .replace(/---?/g, '–')
    .replace(/~/g, ' ')
    .replace(/[{}]/g, '');
  return text;
}

export function texToText(tex) {
  // Code listings repeat every line inside a \write command for the manual's own tooling.
  const clean = replaceCommand(
    tex.replaceAll('\\immediate\\write\\patchexamples{', '\\patchline{'),
    'patchline',
    1,
    () => '',
  );
  return clean
    .split(/(\\begin\{droidini\}[\s\S]*?\\end\{droidini\})/)
    .map((part) => {
      const listing = /^\\begin\{droidini\}\n?([\s\S]*?)\\end\{droidini\}$/.exec(part);
      if (!listing) return prose(part);
      const code = listing[1].replace(/\\([#%&_$])/g, '$1').trimEnd();
      return `\n\`\`\`\n${code}\n\`\`\`\n`;
    })
    .join('')
    .replace(/[ \t]+$/gm, '')
    .replace(/^(.*\|.*)\n\n(?=.*\|)/gm, '$1\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
