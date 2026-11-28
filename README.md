# FLASH — a model dossier

A minimal editorial dossier on **DeepSeek V4.1 Flash in OpenCode**.
Obsidian, bone and a single acid accent. Instrument Serif for the voice,
Instrument Sans for the text, JetBrains Mono for the labels.
Built with **reveal.js + three.js**, real bloom, procedural GLSL and
GSAP choreography — every scene generated in the browser.

> One model. Most of the work. 63.94% of all tokens across OpenCode.

![FLASH — deck overview](docs/contact-sheet.jpg)

## Stills

| 01 — Overture | 02 — The signal |
| --- | --- |
| ![Overture](docs/preview-hero.jpg) | ![The signal](docs/preview-signal.jpg) |
| **09 — The verdict** | **05 — The scores** |
| ![The verdict](docs/preview-verdict.jpg) | ![The scores](docs/preview-scores.jpg) |

---

## Design

**Obsidian, bone, acid.** One warm near-black, one off-white, one electric
accent, and a small ember warning for contrast. No glass, no gradients, no
rounded cards — hairline rules and negative space do the work.

| Token | Hex | Use |
| --- | --- | --- |
| Obsidian | `#080907` | Ground |
| Bone | `#F2F0E6` | Type |
| Acid | `#D9FF43` | Accent, italic emphasis |
| Ember | `#FF5C35` | Secondary glints, the occasional warning |

**Type:** `Instrument Serif` for display and italic emphasis,
`Instrument Sans` for body and UI, `JetBrains Mono` for metadata.
Display is deliberately large; the supporting copy is deliberately short.

Palette references: the *Dark Editorial* study
([chrislemke/website_designs](https://github.com/chrislemke/website_designs/blob/main/designs/Dark_Editorial.md))
for near-black layering, serif display and hairline logic; Gradiently's
[dark palette guide](https://gradiently.design/guide/dark-color-palettes)
for contrast discipline. The acid lime is the single editorial risk.

---

## Run it

```bash
npm install
npm run dev       # http://localhost:5173
```

Production build:

```bash
npm run build
npm run preview
```

Capture the ten slides with Playwright (opens Chromium with a real GPU):

```bash
npm run dev            # keep this running
npm run shot           # -> screenshots/slide-01.png ... slide-10.png

URL=http://127.0.0.1:5199/ WIDTH=1440 HEIGHT=900 npm run shot
HEADLESS=1 npm run shot   # software rendering; slow but CI-friendly
```

## Controls

| Key / action | Effect |
| --- | --- |
| `→` `←` `space` | Navigate |
| `O` | Overview |
| `F` | Fullscreen |
| `3` | Pause / resume 3D motion |
| `?` | Controls overlay |
| `R` | Replay from the top |
| `Esc` | Close overlay |

Click the `opencode` command on the final slide to copy it.

## The deck

| # | Chapter | 3D scene |
| --- | --- | --- |
| 01 | Overture — FLASH | Dark glass core, lime rim |
| 02 | The signal — 63.94% | 64% gauge ring |
| 03 | The machine — 552B / 8B active | MoE expert lattice |
| 04 | The velocity — 96.9% cache hits | Warp-field |
| 05 | The scores | 3D data towers |
| 06 | Inside OpenCode — native harness | Terminal rain |
| 07 | The receipt — $0.0426 / session | Glass ledger stack |
| 08 | The loop — 1M context | Agent node graph |
| 09 | The verdict | Orbital system |
| 10 | Begin — go build | Particle collapse |

## Architecture

```
src/
  main.js               deck orchestration, choreography, UI
  styles/
    base.css            tokens, atmosphere, typography, reveal fixes
    slides.css          slide layouts + editorial components
    chrome.css          loader, top bar, rail, HUD, help, toast
  three/
    Backdrop.js         one persistent WebGL world, 10 scenes,
                        bloom composer, pointer parallax
scripts/
  screenshot.mjs        Playwright deck capture
```

### WebGL notes

The 3D palette is locked to the same four colours: a dark olive glass shell
with a bone core in the hero, lime gauge arcs, bone warp streaks, ember
glints and lime data bars.

- A single `WebGLRenderer` + `EffectComposer` (RenderPass → UnrealBloom → OutputPass)
  stays mounted behind the deck.
- Each slide owns a scene graph. On navigation the old scene scales out while the
  new one scales in — no renderer teardown, no flash.
- All geometry, shaders and point fields are procedural. No textures, no models,
  no network requests at runtime.
- Pointer parallax moves the camera; the scenes themselves keep their own clocks.
- `prefers-reduced-motion` is respected. `3` pauses the 3D loop for battery life.

## Data & sources

- **OpenCode Data**, model page for `deepseek/deepseek-v4.1-flash`, updated 28 Nov 2026:
  token share, peer tokens, session economics, cache-hit percentage, retention.
- **DeepSeek**, *Introducing DeepSeek-V4.1-Flash*, 10 Sep 2026: 552B MoE,
  8B/16B active parameters, KV-cache reductions, pricing, 1M context.
- **DeepSeek V4.1 Flash model card** (Hugging Face): benchmark scores at
  `reasoning_effort=100`, including the OpenCode harness runs.

Benchmark figures are vendor-reported. Prices are USD per 1M tokens. The terminal
session on slide 06 is illustrative; the harness numbers beside it are real.

## License

Code: MIT. Text and data: belong to their respective sources.
