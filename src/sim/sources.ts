/** Test signals that can be plugged into a virtual input jack. Values are in volts. */

export type Source =
  | { kind: 'off' }
  | { kind: 'voltage'; volts: number }
  | { kind: 'note'; semitone: number }
  | { kind: 'gate'; high: boolean }
  | { kind: 'clock'; bpm: number }
  | { kind: 'lfo'; hz: number; volts: number };

export type SourceKind = Source['kind'];

/** Clock sources run at sixteenth notes, the usual clock in Eurorack. */
const PULSES_PER_BEAT = 4;
const GATE_VOLTS = 5;

export const defaultSource = (kind: SourceKind): Source => {
  switch (kind) {
    case 'off':
      return { kind };
    case 'voltage':
      return { kind, volts: 0 };
    case 'note':
      return { kind, semitone: 0 };
    case 'gate':
      return { kind, high: false };
    case 'clock':
      return { kind, bpm: 120 };
    case 'lfo':
      return { kind, hz: 0.5, volts: 5 };
  }
};

/** The voltage of a source at a given time, or undefined if nothing is plugged in. */
export function sourceVolts(source: Source, seconds: number): number | undefined {
  switch (source.kind) {
    case 'off':
      return undefined;
    case 'voltage':
      return source.volts;
    case 'note':
      return source.semitone / 12;
    case 'gate':
      return source.high ? GATE_VOLTS : 0;
    case 'clock':
      return (seconds * (source.bpm / 60) * PULSES_PER_BEAT) % 1 < 0.5 ? GATE_VOLTS : 0;
    case 'lfo':
      return Math.sin(2 * Math.PI * source.hz * seconds) * source.volts;
  }
}

const NOTES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];

/** Names a pitch voltage. 0 V is C0, as in the DROID manual. */
export function noteName(volts: number): string {
  const semitone = Math.round(volts * 12);
  const index = ((semitone % 12) + 12) % 12;
  return `${NOTES[index]}${Math.floor(semitone / 12)}`;
}
