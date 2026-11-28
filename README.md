# FLASH — a model dossier

A minimal product dossier on **DeepSeek V4.1 Flash in OpenCode**.

Built in OpenCode's own visual language: black, white, Inter, OpenCode Mono,
bracket indexes, a terminal window, and one DeepSeek-blue accent. Three.js
provides the spectacle — a procedural 3D scene for every chapter, bloom,
shockwave transitions and a 10k-poly glass core.

> Most of the work. 63.94% of all tokens across OpenCode.

**Live:** [dachacho.github.io/flash-opencode](https://dachacho.github.io/flash-opencode/)

![FLASH — deck overview](docs/contact-sheet.jpg)

## Stills

| 01 — Overture | 02 — The signal |
| --- | --- |
| ![Overture](docs/preview-hero.jpg) | ![The signal](docs/preview-signal.jpg) |
| **06 — Inside OpenCode** | **09 — The verdict** |
| ![Inside OpenCode](docs/preview-opencode.jpg) | ![The verdict](docs/preview-verdict.jpg) |

---

## Design

**OpenCode's product language, turned up.**

| | |
| --- | --- |
| Ground | `#0A0A0A` |
| Type | `#FAFAFA` |
| Muted | `#8B8B8B` |
| Accent | DeepSeek blue `#4D6BFE` |
| Light accent | `#8FA4FF` |

**Type:** `Inter` for display and body, **OpenCode Mono** (from
[opencode.ai](https://opencode.ai)) for labels, numbers, prices and the
terminal. Bracket indexes (`[01]`), square geometry, no cards, no page rules,
no decorative lines. The 3D is the only ornament.

The layout follows OpenCode's index-and-terminal grammar: a tiny mark and slide
counter, one enormous statement, hard data in mono, and a single short
annotation. The DeepSeek whale sits at the close — the co-brand of the whole
story.

**3D motion:** a shockwave ring and a brief chromatic-aberration spike fire on
every cut; the camera pushes in as the old scene scales away and the new one
arrives. The hero core is a dark blue glass shell with a 10k-point particle
shell and an accretion disk.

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
| 01 | Overture — FLASH | Dark blue glass core, 10k-poly shell, accretion disk |
| 02 | The signal — 63.94% | 64% gauge ring |
| 03 | The machine — 552B / 8B | MoE expert lattice |
| 04 | The velocity — 96.9% cached | Warp field |
| 05 | The scores | 3D data towers |
| 06 | Inside OpenCode | Terminal rain |
| 07 | The receipt — $0.0426 | Ledger stack |
| 08 | The loop — 1M context | Agent node graph |
| 09 | The verdict | Orbital rings |
| 10 | Begin — go build | Particle collapse + whale |

## Architecture

```
src/
  main.js               deck orchestration, choreography, UI
  assets/
    openmono.woff2      OpenCode's mono face
    deepseek-whale.svg  DeepSeek mark
  styles/
    base.css            tokens, atmosphere, OpenCode type system
    slides.css          layouts, data, terminal, end card
    chrome.css          loader, masthead, HUD, help
  three/
    Backdrop.js         one persistent WebGL world, 10 scenes,
                        bloom + chromatic + shockwave composer
scripts/
  screenshot.mjs        Playwright deck capture
```

### WebGL notes

- One `WebGLRenderer` + `EffectComposer` (RenderPass → UnrealBloom → Chromatic
  Aberration → OutputPass) stays mounted behind the deck.
- Each slide owns a scene graph. The old scene scales away while the new one
  arrives; two additive shockwave rings expand from the new object and the
  camera pushes in.
- The hero core is a displaced glass shell with an additive rim, a wireframe
  cage, three orbit rings and a 700-point accretion disk.
- All geometry, shaders and point fields are procedural. No textures, no models,
  no network requests at runtime.
- Pointer parallax moves the camera; `3` pauses the loop for battery life.

## Assets & credits

- **OpenCode mark** and **OpenCode Mono**, from [opencode.ai](https://opencode.ai).
- **DeepSeek whale mark** © DeepSeek, used for identification in this dossier.
- **Inter**, via Fontsource.
- Palette: OpenCode's black/white product UI plus DeepSeek's signature
  `#4D6BFE` blue.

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

Code: MIT. OpenCode name, mark and mono face belong to Anomaly / OpenCode;
DeepSeek marks belong to DeepSeek. Data belongs to the sources above.
