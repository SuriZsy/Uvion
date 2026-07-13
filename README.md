# Uvion

Uvion is a local creative-operations workspace for copywriting, graphic templates, IP character image generation prototypes, and lightweight video processing.

This repository is a public portfolio version: it keeps the product UI, local workflow, design-system notes, and API scaffolding, while excluding generated outputs, private model weights, and local credentials.

## Highlights

- Multi-module single-page workspace with sidebar navigation.
- AI copywriter assistant with platform/style controls, structured page count, high-frequency Tag rules, risk detection, and deterministic high-risk word replacement.
- Graphic template studio with real preview assets, editable title/subtitle/badge fields, export format controls, and canvas rendering.
- IP character image generation UI scaffold designed for a fixed brand LoRA workflow.
- Video tool scaffold for smart cut, music merge, format conversion, and compression.
- Local Node server for static hosting, AI proxy calls, video processing endpoints, and image-generation API scaffolding.
- Project-level design and copywriting rules saved as reusable Codex skills under `skills/`.

## Run Locally

Requirements:

- Node.js 18+
- Optional: FFmpeg for video-processing features

```powershell
node server.mjs
```

Open:

```text
http://127.0.0.1:8765/
```

On Windows you can also run:

```text
启动 Uvion.bat
```

## Public Version Notes

The following are intentionally ignored or excluded:

- `outputs/`: generated local files
- local model weights such as `.safetensors`, `.ckpt`, `.pt`, `.onnx`, `.bin`, `.gguf`
- log files
- external local tooling folders such as `FunClip/`

The IP generation module currently detects LoRA model files and exposes a generation API scaffold. A production integration can connect this endpoint to ComfyUI, Diffusers, or a hosted image-generation provider.

## Structure

- `index.html`: single-page app entry
- `styles/`: design tokens and UI styles
- `scripts/`: frontend interactions and canvas rendering
- `server.mjs`: local static server and API endpoints
- `template-assets/`: runtime assets for graphic templates
- `figma-reference/`: template preview images
- `font/`: local font assets used by UI and canvas export
- `lora-models/`: placeholder folder for local LoRA models
- `skills/`: reusable project rules for UI and copywriter behavior
- `outputs/`: local generated output cache, ignored by Git

## Skills

- `skills/uvion-design-system/SKILL.md`: UI design system, layout rules, components, and repeated design decisions.
- `skills/uvion-copywriter-rules/SKILL.md`: copywriter prompt rules, Tag formatting, risk detection, and deterministic rewrite behavior.
