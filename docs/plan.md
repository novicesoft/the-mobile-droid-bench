# Plan

Last updated: 2026-12-25

## Goal

Get the most out of a DROID system without needing a desktop computer or knowing the manual by heart.

The DROID patch language is close to a small dataflow language. A patch is a list of ready-made function blocks
("circuits") with named inputs and outputs that are wired together. There are no loops or user-defined functions,
and every input is limited to `A * B + C`. The vocabulary is small, documented and machine-readable, and the result
can be checked automatically. That makes it a good target for a language model.

## Use cases

1. **Describe it.** The user describes a behaviour in plain language. The assistant asks when something important is
   unclear, writes the patch, checks it, explains it and says which knob does what.
2. **Build it.** The user edits the patch directly, by touch or as text, with the same checks.
3. **Explore.** The assistant suggests unusual patches that fit the hardware the user has. Later it can also take
   other, non-DROID modules in the rack into account.
4. **Try it.** The patch runs in a simulator in the browser before it goes to the hardware.
5. **Automate it.** Other tools and language models use the same functions through an API and an MCP server.

Worked examples are in [use-cases.md](use-cases.md).

## Principles

- **The patch text is the source of truth.** The app reads and writes plain `droid.ini` files that the official
  DROID Forge can open. There is no private format.
- **The model never has the last word.** Every generated patch passes the same deterministic checks as a hand-made
  one. Errors go back to the model for correction. An invalid patch is never offered for export.
- **A valid patch can still be musically wrong.** Checks prove that a patch loads, not that it does what was asked.
  Simulation and a plain-language explanation are there to close that gap.
- **The hardware is an input.** The user's rack is described once. Patches may only use what is in it.
- **One core, two layouts.** Phone and larger screens share all logic but get separate layouts.

## Architecture

```text
   phone layout      tablet / desktop layout      HTTP API      MCP server
        \                     |                      |              /
         +--------------------+----------+-----------+-------------+
                                         |
                                   patch core (TypeScript)
              parser · writer · circuit database · checks · RAM estimate · rack profile
                         |                                       |
                 simulator (WebAssembly)                 assistant (LLM adapter)
```

| Part               | Task                                                                                             | Starting point                                                                             |
| ------------------ | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------ |
| Patch core         | Parse, write, check, estimate RAM. Runs in the browser and on a server.                          | Droider's editor-independent core (MIT) or a new implementation tested against the Forge   |
| Circuit database   | All circuits with parameters, types, defaults and RAM cost                                       | `circuits.json` from the blue-7 firmware package, or the same data in the Forge repository |
| Assistant          | Turns a description into a patch using tools: look up a circuit, check a patch, simulate a patch | New                                                                                        |
| Simulator          | Runs a patch, shows virtual knobs, jacks and signals over time                                   | voidbot engine (C++, GPL-3.0) compiled to WebAssembly                                      |
| Web app            | Installable web app, usable offline except for the assistant                                     | New                                                                                        |
| API and MCP server | The same core functions for other tools                                                          | New                                                                                        |

### Assistant

- The first model is **DeepSeek V4.1 Flash**. Its official API name is `deepseek-flash`. It supports tool calls, JSON
  output and a context of 1M tokens
  ([DeepSeek documentation](https://api-docs.deepseek.com/quick_start/pricing), read 2026-12-25).
- The model sits behind a small adapter, so it can be replaced.
- The loop is: clarify, choose circuits, read their reference pages, write, check, repair, simulate, explain.
- A structured version of the manual is about 1.1 MB of text, roughly 270,000 tokens at four characters per token.
  It would fit into the context, but looking up only the needed circuits is the default because it is cheaper and
  keeps the model focused. Both should be measured.
- API keys never go into the repository or the delivered web page. Either the user enters their own key, or a small
  server holds it. This is an open decision.
- **Quality is measured.** A fixed set of requests with expected behaviour is run against the assistant after every
  change to prompts or model. The worked examples are the first entries.

### Simulator

The voidbot engine is separate from its VCV Rack plugin code, which makes a browser build plausible.
**This has not been tried yet.** The first task of that phase is a short feasibility test on an iPhone and an iPad.
If it fails, the fallback is a smaller simulator that covers the most used circuits.

### Getting a patch onto the module

The first version saves a file called `droid.ini`. On iPhone and iPad the user saves it to a micro SD card in a card
reader through the Files app, puts the card into the master and presses its button. A web page cannot write to the
card directly on iOS. Uploading over USB needs an X7 expander or a MASTER18 and is not planned for now.

To be tested on real devices: whether iOS keeps the exact file name when saving, and whether replacing an existing
`droid.ini` on the card is convenient enough.

## Roadmap

Each phase ends with something usable.

| Phase          | Result                                                                                   | Done when                                                                                                      |
| -------------- | ---------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| 0. Feasibility | Three short tests: saving to SD from iOS, simulator in the browser, first assistant runs | Each test has a written yes or no                                                                              |
| 1. Patch core  | Parser, writer, checks and rack profile for the first target rig                         | All example patches from the firmware package that fit the supported modules pass, and results match the Forge |
| 2. Describe it | Chat on phone and tablet that produces a checked patch and exports it                    | The chord follower runs on real hardware                                                                       |
| 3. Build it    | Editing by touch and as text, on both layouts                                            | A patch can be built from scratch without a keyboard                                                           |
| 4. Try it      | Simulator with virtual controls and a signal view                                        | The worked examples can be verified without hardware                                                           |
| 5. Open it     | HTTP API and MCP server                                                                  | An external language model can create and check a patch                                                        |
| 6. Whole rack  | Other modules as context for suggestions, more DROID controllers                         | Suggestions name concrete connections to other modules                                                         |

Phase 2 comes before phase 3 on purpose, because describing a patch is the main use case.

## Not planned for now

- Controllers outside the first target rig (M4, E4, B32, DB8E, S10, P4B2), MASTER18 and X7
- Firmware updates
- User accounts and cloud storage of patches

## Open decisions

| Decision                                        | Why it matters                                                                                                                                                                                                                                                                                                                                                                      |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Licence**                                     | The Forge and voidbot are GPL-3.0. Using their code means publishing this app under a compatible licence. The GPL allows commercial use by anyone. The AGPL-3.0 is compatible and also requires anyone who runs a modified version as a web service to publish the source. A licence that forbids commercial use would rule out that code. No licence is set until this is decided. |
| **Where the API key lives**                     | The user's own key in the browser needs no server. A server is needed for a shared key and for the public API.                                                                                                                                                                                                                                                                      |
| **Hosting**                                     | A static web app is enough for phases 1 to 4 if users bring their own key.                                                                                                                                                                                                                                                                                                          |
| **Build on an existing project or start fresh** | See [prior-art.md](prior-art.md). The current recommendation is a new app that reuses existing parts.                                                                                                                                                                                                                                                                               |
