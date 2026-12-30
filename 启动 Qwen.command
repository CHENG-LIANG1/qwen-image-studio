#!/bin/zsh
set -eu
cd "${0:A:h}"
mkdir -p outputs
exec bin/sd-server --listen-ip 127.0.0.1 --listen-port 8368 --serve-html-path "$PWD/index.html" --output-dir "$PWD/outputs" --diffusion-model models/qwen-image-2.1-turbo-Q4_K_S.gguf --llm models/Qwen3-VL-8B-Instruct-UD-Q4_K_XL.gguf --llm_vision models/mmproj-F16.gguf --vae models/qwen_image_2.1_vae_bf16.safetensors --steps 8 --cfg-scale 1 --sampling-method euler --sigmas '1.0,0.978453,0.95418,0.926626,0.89508,0.845148,0.704534,0.414568,0.0' --flash-attn off,diffusion=on --vae-tiling --mmap --auto-fit on --weight-residency-ttl 0 -W 768 -H 768
