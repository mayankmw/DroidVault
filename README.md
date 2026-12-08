# DroidVault

Manage Android devices from your Mac over USB: browse shared storage and
copy files in both directions. Local-first — no accounts, no cloud, no
database.

> Status: early development (Milestone 0 — technical proof of concept).
> See [docs/spec.md](docs/spec.md) for the full product and engineering
> specification.

## Requirements

- macOS (Apple Silicon or Intel)
- Node.js 22.12+ (24 recommended)
- pnpm 10+
- Android SDK Platform-Tools (`adb`), for example
  `brew install --cask android-platform-tools` or Android Studio's SDK
  Manager. DroidVault looks for adb in this order: settings → bundled →
  Android SDK (`$ANDROID_HOME`, `$ANDROID_SDK_ROOT`,
  `~/Library/Android/sdk`) → Homebrew → `PATH`. The app shows which one
  it picked.

> Keep only one adb version in use. Two different adb versions sharing
> the adb server keep restarting it ("adb server version doesn't match
> this client"), which drops device connections.

## Setup

```sh
pnpm install
```

pnpm only runs install scripts for packages listed under `allowBuilds` in
`pnpm-workspace.yaml` (currently just `electron`). Electron downloads its
binary on first launch if the install script did not.

## Commands

| Command          | What it does                                                    |
| ---------------- | --------------------------------------------------------------- |
| `pnpm dev`       | Run the app with hot reload                                     |
| `pnpm build`     | Build main, preload and renderer into `out/`                    |
| `pnpm preview`   | Run the production build from `out/`                            |
| `pnpm typecheck` | Type-check the main/preload and renderer TypeScript projects    |
| `pnpm test`      | Run unit tests (Vitest)                                         |

## Project layout

```text
electron/main/      Electron main process (privileged: ADB, filesystem, IPC handlers)
electron/preload/   Preload script — the only bridge to the renderer
src/                React renderer (no Node.js access)
shared/ipc/         IPC contract (types, channel names) and Zod input schemas
docs/               Specification and documentation
```

## Security model

- Every renderer is sandboxed, with `contextIsolation` on and
  `nodeIntegration` off.
- The renderer can only call the named functions exposed on
  `window.droidvault`. Every IPC call checks the sender's origin and
  validates its input with Zod in the main process.
- Strict Content Security Policy in production builds (relaxed only on
  the dev server, for hot reload).
- Navigation, new windows, `<webview>` and web permission requests are
  blocked.

## License

[MIT](LICENSE)
