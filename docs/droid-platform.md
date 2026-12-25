# DROID platform notes

Checked on 2026-12-25 against the blue-7 manual and firmware package from <https://vpme.de/download/> and the
[Forge source code](https://github.com/Zarkuun/droidforge). blue-7 is the firmware this project targets first.

## Patch format

- A patch is a plain text file. **Nothing is compiled.** The master reads the text and checks it while loading.
- The file starts with one section per controller, in the order in which they are wired, for example `[p10]`.
- After that comes a list of circuits. blue-7 has 76. Each has parameters in the form `name = value`.
- Inputs accept `A * B + C`. Outputs accept one register or cable.
- Registers name the hardware: `I1` input, `O1` output, `G1` gate, `P1.2` pot 2 on controller 1, `B1.2` button,
  `L1.2` LED, `S1.2` switch.
- Names that start with `_` are internal cables. Each needs exactly one source and at least one reader.
- `#` starts a comment.

```ini
[contour]
    trigger = I1
    attack = 0.5
    release = 0.5
    output = O5
```

## Limits

| Limit                                  | Value         |
| -------------------------------------- | ------------- |
| Patch size without spaces and comments | 64,000 bytes  |
| Line length                            | 63 characters |
| Memory for a patch, MASTER             | 112,867 bytes |
| Memory for a patch, MASTER18           | 109,015 bytes |

## Loading a patch

| Way                                                                                                  | Needs                                                         | Planned            |
| ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- | ------------------ |
| `droid.ini` in the main folder of a FAT-formatted micro SD card, then press the button on the master | Card reader                                                   | Yes, first version |
| USB access to the card                                                                               | X7 or MASTER18                                                | No                 |
| MIDI over USB                                                                                        | X7 or MASTER18, and a browser with Web MIDI. Safari has none. | No                 |

Several patches fit on one card. With names like `droid14.ini`, holding button 4 on controller 1 while loading selects
that patch.

## First target rig

| Module | Count | Provides                                                  |
| ------ | ----- | --------------------------------------------------------- |
| MASTER | 1     | 8 CV inputs `I1`–`I8`, 8 CV outputs `O1`–`O8`, both ±10 V |
| G8     | 1     | 8 gate jacks `G1`–`G8`, each usable as input or output    |
| P10    | 2     | 2 large and 8 small pots each                             |
| P2B8   | 2     | 2 pots and 8 buttons with LEDs each                       |
| P8S8   | 1     | 8 sliders with LEDs and 8 three-position switches         |

In total: 8 CV inputs, 8 CV outputs, 8 gates, 24 pots, 8 sliders, 16 buttons and 8 switches.

The declarations below are an example. The order must match the real wiring, so the app has to ask for it.

```ini
[p10]
[p10]
[p2b8]
[p2b8]
[p8s8]
```

Not available on this rig:

- **MIDI:** `midiin`, `midiout`, `midithrough` and `firefacecontrol` need an X7 or a MASTER18.
- **Motor faders:** `motoquencer`, `motorfader`, `faderbank`, `fadermatrix` and `unusedfaders` need an M4.
- **Encoders and display:** `encoder`, `encoderbank`, `encoquencer` and `display` need an E4 or a DB8E.

Obsolete circuits that new patches should avoid: `fourstatebutton`, `notchedpot`, `switchedpot`, `togglebutton`.

## Data source

The blue-7 firmware package contains `utilities/editors/circuits.json`, a database of all circuits and jacks that the
manufacturer provides for developers. The Forge repository contains the same kind of file as
`droidforge/droidfirmware.json`, but its latest version already describes the next firmware, `magenta-1`.
