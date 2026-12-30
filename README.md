# OnboardStudio

Turn a short scene description into an onboarding video for web, Android and iOS apps.

You ask your coding agent for an onboarding flow. It reads your app, asks a few questions, writes a scene
file and renders it on your machine. No API key and no server are needed by this tool.

<p align="center"><img src="docs/demo.gif" alt="Demo onboarding video: app icon, three animated feature scenes and a closing screen" width="280"></p>

## What the video looks like

The demo above is [`samples/showcase.json`](samples/showcase.json), a made-up card game. Its five scenes:

![Opening, cards, duel, reward and closing scenes](docs/scenes.png)

With your own screenshots, scenes look like this (the [water tracker example](examples/water-tracker)):

![Three scenes with a title above an app screenshot](docs/screenshot-scenes.png)

Videos are vertical (1080x1920 by default), have no sound, and each scene fades and slides in. The closing
scene stays on screen.

## What you get

| Output | Use it for |
|---|---|
| `<name>.mp4` | Web, or anywhere video plays (H.264) |
| `<name>.lottie.json` | Android (lottie-android), iOS (lottie-ios) |
| `<name>.sceneN.lottie.json` | One file per page, for Next / Back onboarding screens |
| `<name>.gif` | Fallback where neither video nor Lottie works |

## How it works

```
 your app ──> agent + skill ──> scene file (JSON)
                                     │
                                     ▼
                          compiler (TypeScript) ──> Lottie JSON ──> Android / iOS
                                                        │
                                                        ▼
                                   headless Chrome draws every frame ──> ffmpeg ──> MP4, GIF
```

1. **The skill guides your agent.** It learns what your app does, finds the icon and brand colors, asks about
   platforms, audience and tone, and writes a brief and scene titles for you to approve.
2. **The scene file is the single source of truth.** It lists scenes, texts, images and colors.
3. **The compiler builds Lottie.** Titles become vector shapes and images are embedded, so each file is
   self-contained and needs no font in your app.
4. **The renderer makes the video.** Headless Chrome plays the Lottie file frame by frame and ffmpeg encodes
   the frames. The MP4 and GIF therefore match what the mobile players show.

The same scene file always produces the same Lottie output.

## Requirements

- Node.js 22.18 or later
- ffmpeg
- Google Chrome. If it is not at the default macOS path, set `CHROME_PATH`.

Developed and tried on macOS only. Linux and Windows are untested.

## Install

```sh
git clone https://github.com/fevziomurtekin/OnboardStudio.git
cd OnboardStudio
bin/install-skill
```

`bin/install-skill` links the skill into `~/.claude/skills` and `~/.agents/skills`. It never overwrites an
existing entry. The links point at your clone, so keep the folder, and `git pull` updates the skill.

## Use with an agent

Open your app's project in your agent and invoke the skill. Restart the agent if it does not show up.

| Agent | How to invoke |
|---|---|
| Claude Code | `/create-onboarding-assets` |
| Codex (CLI, IDE) | `$create-onboarding-assets` or `/skills` |
| Cursor | Ask for onboarding assets, or pick the skill in the agent chat |

The agent talks to you in your own language. Results go to `<your-app>/onboarding/out`. It does not change
your app's code unless you ask. ChatGPT on the web is not supported, because the tool runs on your machine.

## Use without an agent

```sh
bin/onboarding-video samples/showcase.json out
```

A scene file:

```json
{
  "width": 1080, "height": 1920, "fps": 30, "background": "#101828",
  "scenes": [
    { "type": "brand", "title": "My App", "description": "One line about it.", "icon": "icon.png" },
    { "type": "titleText", "title": "Collect cards", "description": "Build your squad.", "visual": "cards" },
    { "type": "titleImage", "title": "See your progress", "image": "screens/home.png" }
  ]
}
```

| Scene | Fields |
|---|---|
| `brand` | `title`, `description`, `icon`, `durationSeconds` |
| `titleText` | `title`, `description`, `accent`, `visual` (`rings`, `cards`, `duel`, `reward`), `durationSeconds` |
| `titleImage` | `title`, `image`, `durationSeconds` |

Image and icon paths are relative to the scene file. PNG or JPEG, up to 5 MB. Unknown fields are rejected.

## Security

- The renderer uses the Lottie light player (no expressions) and blocks all network requests from the page.
- Images are only read from the scene file's folder, and their size is limited.
- The skill runs device-free screenshot tests of your app without asking, in a temporary git worktree. That
  executes your project's build code, so only use it on projects you trust.

## Limitations

- The bundled font is Noto Sans Bold ([SIL Open Font License](fonts/OFL.txt)). Characters it does not cover,
  such as CJK or Arabic, are rejected.
- The layout is made for vertical screens.

## Develop

```sh
npm ci
npm test
npm run typecheck
```

| Folder | Content |
|---|---|
| `src/` | Spec validation, Lottie compiler, renderer |
| `bin/` | The command line tool and the skill installer |
| `.claude/skills/` | The skill, and helper skills for developing this repo |

## License

[MIT](LICENSE). The bundled font has its own license, the [SIL Open Font License](fonts/OFL.txt).
