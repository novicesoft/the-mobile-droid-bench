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
  one. Errors go back to the model for correction, and it cannot deliver a patch with errors. The user can still save
  an unfinished patch of their own, but the app says that it will not start.
- **A valid patch can still be musically wrong.** Checks prove that a patch loads, not that it does what was asked.
  Simulation and a plain-language explanation are there to close that gap.
- **The hardware is an input.** The user's rack is described once. Patches may only use what is in it.
- **One core, two layouts.** Phone and larger screens share all logic but get separate layouts.

## Architecture

```text
   phone layout      tablet / desktop layout      HTTP API      MCP server
        \                     |                    (later)       (later)
         +--------------------+----------+-----------+-------------+
                                         |
                                   patch core (TypeScript)
                       parser · circuit database · checks · rack profile
                         |                                       |
              voidbot engine (WebAssembly)              assistant (LLM adapter)
              loads, checks and runs a patch
```

| Part               | Task                                                                             | Built on                                                        |
| ------------------ | -------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| Patch core         | Reads the structure of a patch and checks it against the rig of the user         | New, TypeScript without browser dependencies                    |
| Circuit database   | All circuits with parameters, types, defaults and manual text                    | Data of the DROID Forge (GPL-3.0), firmware blue-7              |
| Engine             | Applies the loading rules of the hardware, reports memory use, runs the patch    | voidbot engine (C++, GPL-3.0) compiled to WebAssembly           |
| Assistant          | Turns a description into a patch with four tools: read, check, simulate, deliver | New, works with any service that follows the OpenAI chat format |
| Web app            | Installable, offline except for the assistant                                    | React, CodeMirror, Vite                                         |
| API and MCP server | The same core functions for other tools                                          | Not started                                                     |

### Assistant

- The first model is **DeepSeek V4.1 Flash**. Its official API name is `deepseek-flash`. It supports tool calls, JSON
  output and a context of 1M tokens
  ([DeepSeek documentation](https://api-docs.deepseek.com/quick_start/pricing), read 2026-12-25).
- The model sits behind a small adapter, so it can be replaced.
- The loop is: clarify, choose circuits, read their reference pages, write, check, repair, simulate, explain.
- A structured version of the manual is about 1.1 MB of text, roughly 270,000 tokens at four characters per token.
  It would fit into the context, but looking up only the needed circuits is the default because it is cheaper and
  keeps the model focused. Both should be measured.
- API keys never go into the repository or the delivered web page. The user enters their own key. It stays in the
  browser and goes directly to the provider, so no server is involved. DeepSeek allows this for web pages (tested
  2026-12-25 without a key: the preflight request and the 401 answer both carry the needed CORS headers).
- **Quality should be measured.** This does not exist yet. The plan is a fixed set of requests with expected behaviour, run against the assistant after every
  change to prompts or model. The worked examples are the first entries.

### Simulator

The voidbot engine is separate from its VCV Rack plugin code and compiles to WebAssembly without changes. Results from
2026-12-25: the engine is 600 KB (214 KB compressed), and 10 seconds of the chord follower take 0.13 seconds in Node.js
on a server. It has not been measured on an iPhone or iPad yet. The same engine checks every patch while it is edited.

The simulator does not cover the electronics of the module, so real voltages and timing can differ slightly.

### Getting a patch onto the module

The first version saves a file called `droid.ini`. On iPhone and iPad the user saves it to a micro SD card in a card
reader through the Files app, puts the card into the master and presses its button. A web page cannot write to the
card directly on iOS, so the app opens the share sheet of the system there and offers a download everywhere else. Uploading over USB needs an X7 expander or a MASTER18 and is not planned for now.

To be tested on real devices: whether iOS keeps the exact file name when saving, and whether replacing an existing
`droid.ini` on the card is convenient enough.

## Roadmap

The first version cuts through phases 0 to 4, so that something can be used early. Each phase is finished when its last
column is true.

| Phase          | State on 2026-12-25                                                         | Done when                                                               |
| -------------- | --------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| 0. Feasibility | Simulator in the browser works. SD card on iOS and real assistant runs open | Each test has a written yes or no                                       |
| 1. Patch core  | Works for the first target rig                                              | All example patches of the firmware package that fit the rig pass       |
| 2. Describe it | Built, tested with a scripted model                                         | The chord follower runs on real hardware, assistant quality is measured |
| 3. Build it    | Text editor with checks, completion and manual                              | A patch can be built by touch, without a keyboard                       |
| 4. Try it      | Controls, sources, scopes and sound                                         | The worked examples can be verified without hardware                    |
| 5. Open it     | Not started                                                                 | An external language model can create and check a patch                 |
| 6. Whole rack  | Free text about other modules reaches the assistant                         | Suggestions name concrete connections to other modules                  |

Phase 2 comes before phase 3 on purpose, because describing a patch is the main use case.

## Not planned for now

- Controllers outside the first target rig (M4, E4, B32, DB8E, S10, P4B2), MASTER18 and X7
- Firmware updates
- User accounts and cloud storage of patches

## Decisions

| Decision                | Result                                                                                                                                                                                                           |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Licence                 | AGPL-3.0. Compatible with the GPL-3.0 code of voidbot and the Forge. Anyone who offers a modified version on the web has to publish its source. Commercial use is allowed, a ban would rule out the reused code. |
| Where the API key lives | With the user, in the browser. A server is only needed for the later HTTP API.                                                                                                                                   |
| Hosting                 | GitHub Pages, deployed from `main` after all tests pass.                                                                                                                                                         |
| New app or existing one | A new app that reuses the engine of voidbot and the data of the Forge, see [prior-art.md](prior-art.md).                                                                                                         |
