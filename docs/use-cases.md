# Worked examples

These three requests are the first test cases for the assistant. They were checked on paper against the blue-7 manual
and the [first target rig](droid-platform.md#first-target-rig).

**None of them has run on hardware or in a simulator yet.**

## 1. Chord follower

> One V/oct input. Three CV outputs play a matching chord. A knob selects the key.

This request has two valid readings, and the assistant should notice that:

| Reading                                          | Example in C major, input D                     | Circuit                                        |
| ------------------------------------------------ | ----------------------------------------------- | ---------------------------------------------- |
| The chord follows the input note                 | D F A                                           | Three `minifonion` quantizers with `noteshift` |
| The input only moves one fixed chord up and down | E G C, the C major chord starting at or above D | `chord`                                        |

The first reading is the more likely one. A patch for it:

```ini
# Diatonic chord follower
#   I1: V/oct input
#   O1: root of the chord, O2: third, O3: fifth
#   P1.1: key (C to B)
#   P1.2: mode (seven church modes)

[p10]
[p10]
[p2b8]
[p2b8]
[p8s8]

[pot]
    pot = P1.1
    discrete = 12
    output = _ROOT

[pot]
    pot = P1.2
    discrete = 7
    output = _MODE

[switch]
    offset = _MODE
    input1 = 1  # Ionian (major)
    input2 = 6  # Dorian
    input3 = 9  # Phrygian
    input4 = 0  # Lydian
    input5 = 2  # Mixolydian
    input6 = 7  # Aeolian (natural minor)
    input7 = 23 # Locrian
    output1 = _SCALE

[minifonion]
    input = I1
    direction = 0
    root = _ROOT
    degree = _SCALE
    output = O1

[minifonion]
    input = I1
    direction = 0
    root = _ROOT
    degree = _SCALE
    noteshift = 2
    output = O2

[minifonion]
    input = I1
    direction = 0
    root = _ROOT
    degree = _SCALE
    noteshift = 4
    output = O3
```

A script compared this patch with the blue-7 circuit database. All circuits and parameters exist, all cables are
connected, and no line is too long.

What this example teaches:

- Musical intent has to be clarified before circuits are chosen.
- Either reading can be written as a valid patch, so a syntax check cannot tell which one was meant. A simulation or
  the ear can.
- A key consists of a root note and a mode, so one knob becomes two.

## 2. Noise Engineering Lapsus Os

A four-channel attenuator and attenuverter with offset
([manual](https://noiseengineering.us/manuals/lapsus-os/)). It maps onto the target rig almost one to one:

| Lapsus Os                            | DROID                                      |
| ------------------------------------ | ------------------------------------------ |
| 4 faders                             | 4 of the 8 sliders of the P8S8             |
| 4 unipolar/bipolar switches          | 4 of its 8 three-position switches         |
| 4 `x` inputs and 4 `+` inputs        | `I1`–`I8`                                  |
| 4 pairs of identical outputs         | `O1`–`O8`                                  |
| Fixed offset when nothing is patched | Internal default voltage through `N1`–`N8` |

It would use every CV input and output of the master. The other four sliders and switches stay free for extras such as
slew or quantizing. It is meant for control signals, not audio.

To confirm on the real module: how the `+` input and the fader combine. The manual describes it in words only.

## 3. Noise Engineering Mimetic Digitwolis

A four-lane sequencer with up to 16 steps per lane that can also be read as a grid, with randomising ("Shred"), MIDI
and 24 memory slots ([manual](https://noiseengineering.us/manuals/mimetic-digitwolis/)). An exact copy is not possible
on the target rig, because it has no screen, encoder or MIDI. The musical core looks feasible:

| Mimetic Digitwolis                | DROID idea                                                                                                                                       |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| 4 lanes with 16 steps             | 64 virtual sliders: 8 real sliders in 8 layers, made with `pot` and `select`. This takes about 8 KB of the 113 KB memory, plus parameter values. |
| Selecting a lane and a step group | Buttons on the P2B8                                                                                                                              |
| Moving through the grid           | `switch` with 16 inputs per lane, addressed by an X and a Y position                                                                             |
| Shred                             | Clear a `pot` with a random `startvalue`                                                                                                         |
| Note lanes                        | `minifonion`                                                                                                                                     |
| Gate and trigger lanes            | Outputs on the G8                                                                                                                                |
| 24 memory slots                   | 16 presets per `pot`                                                                                                                             |

The sliders have no motors, so after changing the layer the position of a slider does not show the stored value.
The assistant should mention such trade-offs instead of promising a clone.

## What a good answer contains

1. The patch, already checked
2. A short explanation of the idea
3. A list of what each knob, slider, button and jack does
4. Known limits and assumptions
5. One or two suggestions for variations
