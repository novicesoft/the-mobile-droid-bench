// Turns the Forge's circuit database into the compact file the app loads.
// The descriptions in the source are LaTeX. They become plain text with a little Markdown.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { texToText } from './tex-to-text.mjs';

const root = new URL('..', import.meta.url);
const source = JSON.parse(readFileSync(new URL('data/droidfirmware-blue-7.json', root), 'utf8'));

const jack = (j) => ({
  name: j.prefix ?? j.name,
  short: j.short,
  type: j.type,
  ...(j.count ? { count: j.count, start: j.start_at } : {}),
  ...(j.default !== null && j.default !== '' ? { default: texToText(String(j.default)) } : {}),
  ...(j.essential ? { essential: j.essential_count ?? 1 } : {}),
  text: texToText(j.description),
});

const circuits = Object.fromEntries(
  Object.entries(source.circuits)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, c]) => [
      name,
      {
        title: texToText(c.title),
        category: c.category,
        page: c.manual,
        ram: c.ramsize,
        text: texToText(c.description),
        inputs: c.inputs.map(jack),
        outputs: c.outputs.map(jack),
      },
    ]),
);

const out = {
  firmware: source.firmware_version,
  ram: { master: source.available_memory.master16 },
  circuits,
};

const dir = new URL('src/core/generated/', root);
mkdirSync(dir, { recursive: true });
const file = new URL('circuits.json', dir);
writeFileSync(file, JSON.stringify(out));
console.log(`${Object.keys(circuits).length} circuits -> ${fileURLToPath(file)}`);
