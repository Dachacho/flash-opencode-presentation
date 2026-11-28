# FLASH — a model dossier

A cinematic, 3D presentation about **DeepSeek V4.1 Flash in OpenCode**.
Built with **reveal.js + three.js**, real post-processing bloom, custom GLSL,
GSAP choreography, and data sourced from OpenCode and DeepSeek.

> One model. Most of the work. 63.94% of all tokens across OpenCode.

![FLASH — deck overview](docs/contact-sheet.jpg)

## Stills

| 01 — Overture | 02 — The signal |
| --- | --- |
| ![Overture](docs/preview-hero.jpg) | ![The signal](docs/preview-signal.jpg) |
| **09 — The verdict** | **05 — The scores** |
| ![The verdict](docs/preview-verdict.jpg) | ![The scores](docs/preview-scores.jpg) |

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
| 01 | Overture — FLASH | Displaced iridescent core |
| 02 | The signal — 63.94% of tokens | 64% gauge ring |
| 03 | The machine — 552B / 8B active | MoE expert lattice |
| 04 | The velocity — 96.9% cache hits | Warp-field |
| 05 | The scores — frontier benchmarks | 3D data towers |
| 06 | Inside OpenCode — native harness | Terminal rain |
| 07 | The receipt — $0.0426 / session | Glass ledger stack |
| 08 | The loop — 1M tokens of context | Agent node graph |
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

- A single `WebGLRenderer` + `EffectComposer` (RenderPass → UnrealBloom → OutputPass)
  stays mounted behind the deck.
- Each slide owns a scene graph. On navigation the old scene scales out while the
  new one scales in — no renderer teardown, no flash.
- All geometry, shaders and point fields are procedural. No textures, no models,
  no network requests at runtime.
- Pointer parallax moves the camera; the scenes themselves keep their own clocks.
- `prefers-reduced-motion` is respected. `M` pauses the 3D loop for battery life.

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
