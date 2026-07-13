# LoRA model folder

Put trained IP role LoRA models here.

Supported scan targets:
- `.safetensors`
- `.ckpt`
- `.pt`
- one model per folder

The app reads this folder through `GET /api/ip/models`. The generation endpoint is scaffolded at `POST /api/ip/generate` and can be wired to ComfyUI or Diffusers after the model pipeline is ready.
