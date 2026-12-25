# the-mobile-droid-bench

A web workbench for the [DROID](https://shop.dermannmitdermaschine.de/pages/droid-universal-cv-processor),
the universal CV processor for Eurorack by Der Mann mit der Maschine.

**Open the app: <https://novicesoft.github.io/the-mobile-droid-bench/>**

- **Describe** a function in plain language. The assistant writes the patch, checks it, tries it in the simulator and
  explains which knob does what.
- **Patch**: edit the text yourself, with live checks, completion and the manual page of every circuit.
- **Simulate**: turn the knobs, play notes into the inputs, watch and listen to the outputs.
- **Save** a `droid.ini` that runs on the module.

It is made for iPhone and iPad first and works in any browser from 2023 or later. It can be added to the home screen and,
apart from the assistant, works offline. Patches and settings stay in the browser. There is no server and no tracking.

The assistant uses [DeepSeek](https://platform.deepseek.com/api_keys) with your own API key. The key is stored in your
browser and sent only to the provider.

## Status

Version 0.1, an early version. Patches run in the simulator, but this app has not been tested with the hardware yet.
Supported so far: MASTER, G8, P10, P2B8 and P8S8 with firmware blue-7. The [roadmap](docs/plan.md#roadmap) shows what is
next.

## Development

You need Node.js 22 or later and, once, [Emscripten](https://emscripten.org/docs/getting_started/downloads.html) for the
simulator.

```sh
npm install
npm run engine      # compiles the simulator to WebAssembly, needs em++ on the PATH
npm run dev         # starts the app
npm run lint
npm test            # unit tests, and integration tests with the real engine
npm run build && npm run test:e2e   # browser tests on phone, tablet and desktop sizes
```

Every push runs all of this on GitHub. If it passes on `main`, the app is deployed to GitHub Pages.

| Folder                | Contents                                                   |
| --------------------- | ---------------------------------------------------------- |
| `src/core`            | Patch parser, checks, circuit database. No browser needed. |
| `src/sim`, `sim`      | The simulation engine and its WebAssembly interface        |
| `src/assistant`       | Prompt, tools and conversation loop for the language model |
| `src/ui`              | The app                                                    |
| `src/examples`        | Example patches, which are also test cases                 |
| `data`, `third_party` | Reused work of others, each with its origin                |

| Document                                         | Contents                                                       |
| ------------------------------------------------ | -------------------------------------------------------------- |
| [docs/plan.md](docs/plan.md)                     | Goals, use cases, architecture, roadmap, decisions             |
| [docs/prior-art.md](docs/prior-art.md)           | What already exists, what can be reused, what is missing       |
| [docs/droid-platform.md](docs/droid-platform.md) | Patch format, limits, ways to load a patch, first target rig   |
| [docs/use-cases.md](docs/use-cases.md)           | Worked examples: chord follower, Lapsus Os, Mimetic Digitwolis |

## Licence

[AGPL-3.0](LICENSE). The app builds on two projects under the GPL-3.0, which the AGPL-3.0 allows:

- [voidbot](https://github.com/vyger/voidbot): the simulation engine, see [third_party/voidbot](third_party/voidbot)
- [DROID Forge](https://github.com/Zarkuun/droidforge): the circuit database, see [data](data)

Register labels use the font Share Tech Mono (SIL Open Font License 1.1). The licences of all bundled packages are
published with the app in `licenses.md`.

This is an independent project. It is not affiliated with or endorsed by Der Mann mit der Maschine,
Noise Engineering or DeepSeek. Product names belong to their owners and are used only to describe compatibility.
