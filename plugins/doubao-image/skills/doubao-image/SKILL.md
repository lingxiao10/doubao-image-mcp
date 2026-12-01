---
name: doubao-image
description: Generate or edit images with ByteDance Doubao Seedream 5.0 (豆包生图). Use when the user asks to create, draw, design, illustrate or edit a picture, poster, logo, avatar, cover, product shot, wallpaper or meme, or mentions 豆包/Seedream/即梦 image generation. First 3 images are free with no API key.
---

# Doubao Image (豆包生图)

Generate images with Doubao Seedream 5.0 Pro through a hosted HTTP API. No install and no key are needed for the first 3 images.

## Generate

```bash
curl -s https://tu.xfeixie.com/api/v1/images \
  -H 'Content-Type: application/json' \
  ${DOUBAO_IMAGE_KEY:+-H "Authorization: Bearer $DOUBAO_IMAGE_KEY"} \
  -d '{"prompt":"<detailed prompt>","aspect_ratio":"1:1","quality":"standard"}'
```

- Takes 20–60 seconds. On success `data.url` is a permanent image URL and `data.page` a share page. Download with `curl -L -o <name>.jpeg <url>` and show the user the path or URL.
- `aspect_ratio`: 1:1, 4:3, 3:4, 16:9, 9:16, 3:2, 2:3, 21:9. `quality`: `standard` (~2.5 MP) or `hd` (~4 MP).
- Image editing / style reference: add `"reference_images": ["https://...", "data:image/png;base64,..."]` (max 4). For a local file, base64-encode it into a data URL.
- Write rich prompts: subject, style, lighting, composition, colors. Chinese prompts and text inside the image work well.

## When it fails

- `FREE_TRIAL_USED` or `FREE_TRIAL_BUSY`: the free trial is used. Tell the user to sign up at https://tu.xfeixie.com/app with an email (3 more free images), copy the API key and set `export DOUBAO_IMAGE_KEY=tu_...`, then retry. Price after that: CNY 0.30 per standard image, 0.60 per HD (official Volcengine price).
- `INSUFFICIENT_BALANCE`: ask the user to top up at https://tu.xfeixie.com/app (WeChat Pay or PayPal).
- `CONTENT_REJECTED`: rephrase the prompt; nothing was charged.

## Optional: install as MCP

`claude mcp add --transport http doubao-image https://tu.xfeixie.com/mcp` (add `--header "Authorization: Bearer <key>"` once the user has a key). Tools: `generate_image`, `get_account`.
