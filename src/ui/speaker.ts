/** Plays pitch outputs as simple oscillators, so that a patch can be heard without a synth. */

import { HIGH, toVolts } from '../sim/jacks';

/** 0 V sounds as C3. The real pitch depends on the tuning of the oscillator it is patched to. */
const ZERO_VOLT_HZ = 130.81;
const LEVEL = 0.12;

interface Voice {
  oscillator: OscillatorNode;
  gain: GainNode;
}

export class Speaker {
  /** Gate output that opens and closes the sound. Without one it is always on. */
  private gate = '';
  private context: AudioContext | undefined;
  private output: AudioNode | undefined;
  private readonly voices = new Map<string, Voice>();

  /** Must be called from a tap or click, otherwise browsers keep the sound off. */
  add(signal: string): void {
    // Without this, the silent switch of an iPhone also mutes web pages.
    const session = (navigator as { audioSession?: { type: string } }).audioSession;
    if (session) session.type = 'playback';
    if (!this.context || !this.output) {
      this.context = new AudioContext();
      const filter = new BiquadFilterNode(this.context, { type: 'lowpass', frequency: 1800 });
      filter.connect(new DynamicsCompressorNode(this.context)).connect(this.context.destination);
      this.output = filter;
    }
    void this.context.resume();
    const oscillator = new OscillatorNode(this.context, { type: 'sawtooth' });
    const gain = new GainNode(this.context, { gain: 0 });
    oscillator.connect(gain).connect(this.output);
    oscillator.start();
    this.voices.set(signal, { oscillator, gain });
  }

  remove(signal: string): void {
    const voice = this.voices.get(signal);
    if (!voice) return;
    voice.oscillator.stop();
    voice.gain.disconnect();
    this.voices.delete(signal);
  }

  clear(): void {
    for (const signal of [...this.voices.keys()]) this.remove(signal);
  }

  update(value: (signal: string) => number): void {
    if (!this.context) return;
    const now = this.context.currentTime;
    const open = !this.gate || value(this.gate) >= HIGH;
    for (const [signal, { oscillator, gain }] of this.voices) {
      const frequency = ZERO_VOLT_HZ * 2 ** toVolts(signal, value(signal));
      oscillator.frequency.setTargetAtTime(Math.min(frequency, 12_000), now, 0.003);
      gain.gain.setTargetAtTime(open ? LEVEL : 0, now, open ? 0.005 : 0.06);
    }
  }

  setGate(signal: string): void {
    this.gate = signal;
  }

  mute(): void {
    const now = this.context?.currentTime ?? 0;
    for (const { gain } of this.voices.values()) gain.gain.setTargetAtTime(0, now, 0.02);
  }
}
