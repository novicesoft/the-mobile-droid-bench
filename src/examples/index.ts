import chordFollower from './chord-follower.ini?raw';
import fourAttenuverters from './four-attenuverters.ini?raw';
import sliderSequencer from './slider-sequencer.ini?raw';

export const EXAMPLES = [
  {
    title: 'Chord follower',
    text: 'Builds a three-note chord on every note you play, always inside the chosen key.',
    patch: chordFollower,
  },
  {
    title: 'Slider sequencer',
    text: 'Eight steps on the sliders, with a switch per step for rests.',
    patch: sliderSequencer,
  },
  {
    title: 'Four attenuverters',
    text: 'Scales, inverts and offsets four signals with sliders and switches.',
    patch: fourAttenuverters,
  },
];
