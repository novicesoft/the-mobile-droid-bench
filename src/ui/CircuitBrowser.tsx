import { useState } from 'react';
import type { Firmware } from '../core/firmware';
import { UNAVAILABLE } from '../core/rig';
import { Dialog } from './Dialog';
import { Markdown } from './Markdown';

const CATEGORIES = [
  ['modulation', 'Modulation'],
  ['sequencing', 'Sequencers'],
  ['clock', 'Clocks and triggers'],
  ['pitch', 'Pitch and harmony'],
  ['cv', 'Working with voltages'],
  ['logic', 'Logic and maths'],
  ['ui', 'Knobs and buttons'],
  ['midi', 'MIDI files'],
  ['other', 'Other'],
] as const;

const isOffered = (firmware: Firmware, name: string) =>
  !UNAVAILABLE.has(name) && firmware.circuit(name)!.category !== 'deprecated';

export function CircuitBrowser({
  firmware,
  initial,
  onAdd,
  onClose,
}: {
  firmware: Firmware;
  initial: string;
  onAdd: (name: string) => void;
  onClose: () => void;
}) {
  const [open, setOpen] = useState(initial);
  const [search, setSearch] = useState('');

  if (open) {
    return (
      <Dialog key={open} title={open} onClose={onClose}>
        <div className="sheet-actions">
          <button className="primary" onClick={() => onAdd(open)}>
            Add to the patch
          </button>
          <button onClick={() => setOpen('')}>All circuits</button>
        </div>
        <Markdown text={firmware.reference(open)!.replace(/^# .*?: /, '# ')} />
      </Dialog>
    );
  }

  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const found = firmware.names.filter((name) => {
    const { title, text } = firmware.circuit(name)!;
    const page = `${name} ${title} ${text}`.toLowerCase();
    return isOffered(firmware, name) && words.every((word) => page.includes(word));
  });
  /** Names and titles count most, then how often the manual page uses the words. */
  const relevance = (name: string) => {
    const { title, text } = firmware.circuit(name)!;
    const heading = `${name} ${title}`.toLowerCase();
    return words.reduce(
      (sum, word) =>
        sum + (heading.includes(word) ? 100 : 0) + text.toLowerCase().split(word).length - 1,
      0,
    );
  };

  const list = (names: string[]) => (
    <ul className="choices">
      {names.map((name) => (
        <li key={name}>
          <button onClick={() => setOpen(name)}>
            <span className="register">{name}</span>
            <span>{firmware.circuit(name)!.title}</span>
          </button>
        </li>
      ))}
    </ul>
  );

  return (
    <Dialog key="list" title="Circuits" onClose={onClose}>
      <input
        type="search"
        placeholder="Search, for example envelope"
        aria-label="Search circuits"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      {words.length > 0 ? (
        <>
          {list(found.sort((a, b) => relevance(b) - relevance(a)))}
          {!found.length && (
            <p className="hint">No circuit mentions this. Try a more general word.</p>
          )}
        </>
      ) : (
        CATEGORIES.map(([category, title]) => (
          <section key={category}>
            <h3>{title}</h3>
            {list(found.filter((name) => firmware.circuit(name)!.category === category))}
          </section>
        ))
      )}
    </Dialog>
  );
}
