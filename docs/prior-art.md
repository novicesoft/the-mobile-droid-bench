# Prior art

Search date: 2026-12-25. Searched: the web, GitHub repositories and GitHub code. The DROID community is also active on
Discord, which could not be searched.

## Result

No tool was found that turns a plain-language description into a DROID patch in a web or mobile app. No DROID patch
editor for iPhone or iPad was found either. Most of the individual building blocks do exist, and several are open source.

## Closest matches

| Project                                                             | What it does                                                                                                                                                                       | What is missing for this project                                                             | Licence                                                                                                                         |
| ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| [voidbot](https://github.com/vyger/voidbot)                         | Emulates the DROID in VCV Rack and runs real `droid.ini` files. Also contains a structured version of the manual and instructions that let a coding agent write and check patches. | Desktop only. Writing patches with AI needs a coding agent and a checkout of the repository. | GPL-3.0                                                                                                                         |
| [Droider](https://github.com/OliverLSanz/droider)                   | VS Code extension with live checks, RAM estimate, documentation and reusable sub-patches. Its core does not depend on VS Code and has a command line tool with JSON output.        | Needs VS Code. No patch generation, no simulation.                                           | MIT for the code. The circuit texts are from the official manual, used with permission, and are not covered by the MIT licence. |
| [DROID Forge](https://github.com/Zarkuun/droidforge)                | The official graphical editor.                                                                                                                                                     | Windows and Mac only. No assistant, no simulation.                                           | GPL-3.0                                                                                                                         |
| [droid-Forge-mobile](https://github.com/kf4u43D/droid-Forge-mobile) | Android port of the Forge for blue-7, aimed at tablets.                                                                                                                            | Android only. No assistant, no simulation.                                                   | GPL-3.0                                                                                                                         |

voidbot is the closest to the main idea. Its agent instructions show that a language model can write DROID patches when
it has a structured manual and a checker. They are also a useful collection of common mistakes.

## Smaller related projects

| Project                                                                                  | What it does                                                                                                 |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| [DroidGraph](https://github.com/GugeNet/DroidGraph)                                      | Web page that draws the signal flow of a pasted patch                                                        |
| [droid-sequencer-generator](https://github.com/yakovkhalinsky/droid-sequencer-generator) | Small web app from 2022 that generates sequencer patches from templates                                      |
| [m18-webseq](https://github.com/yakovkhalinsky/m18-webseq)                               | Browser sequencer that plays a MASTER18 over MIDI                                                            |
| [droid-metapatch](https://github.com/Eising/droid-metapatch)                             | Python library for writing patch generators                                                                  |
| [droid-patch-generator](https://github.com/effiksmusic/droid-patch-generator)            | Extended sequencer generators for the Forge                                                                  |
| [napier](https://github.com/bvk7787/napier)                                              | MCP server for searching synth manuals and planning a Eurorack case. Interesting for the "whole rack" phase. |

## What this means

Building a new app is justified, but not from zero:

1. **Simulation:** reuse the voidbot engine if it runs well in a browser. This is by far the largest saving.
2. **Checks:** reuse Droider's core, or use it and the Forge as a reference to test against.
3. **Circuit data:** use the machine-readable database that the manufacturer ships for developers.
4. **Assistant:** learn from voidbot's agent instructions. The app experience around them is the new part.

The existing Android port is not a good base for a web app because it is native Android code.

## Licences and content

- Code from the Forge or voidbot requires a GPL-3.0-compatible licence for the combined app.
- The firmware package allows its module and circuit images in private projects and in open-source projects under the
  GPL or similar licences. Other use needs permission.
- The manual text belongs to Der Mann mit der Maschine. Before a public release that contains it, ask for permission.
  Droider reports written permission for the circuit texts, and voidbot reports permission for the module artwork.
