# OnboardStudio

Generates onboarding animations from a scene description.
Outputs: MP4 for web, Lottie JSON for Android/iOS, GIF as a fallback.
The tool is TypeScript on Node (run directly, no build step).

## Architecture

    Spec (JSON) -> src/compiler.ts -> Lottie JSON
                                        |-> mobile apps (lottie-android, lottie-ios)
                                        |-> src/render.ts (headless Chrome + ffmpeg) -> MP4, GIF

## Folders

| Folder | Content |
|---|---|
| `src/` | `spec` (validation), `compiler`, `visuals`, `text` (glyph outlines), `images`, `cli`, `render` |
| `test/` | `node --test` |
| `fonts/` | Bundled Noto Sans Bold |
| `samples/`, `examples/` | Example specs |
| `docs/` | README media, generated from `samples/showcase.json` and `examples/water-tracker` |

## Rules

- The spec is the single source of truth. MP4 and GIF are always produced from the Lottie output, never drawn separately.
- The compiler uses only features shared by lottie-web, lottie-android and lottie-ios
  (no expressions, no heavy effects).
- Text is written as vector shapes, not Lottie text layers (lottie-android does not draw text without a font).
- TypeScript must be erasable (no enums or parameter properties); Node runs the files as they are.
- Verify library versions against current docs before adding them.
- No API keys or secrets in the repo.
- Code, comments, messages and docs are in English.

## Commands

    npm ci && npm test && npm run typecheck
    bin/onboarding-video samples/showcase.json build/showcase
