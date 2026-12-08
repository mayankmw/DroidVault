# DroidVault

Electron desktop app (macOS first, Windows later) for managing Android
devices over USB via ADB. The full product and engineering specification
is the source of truth:

@docs/spec.md

## Hard rules (summary — the spec has the details)

- No database, backend server, cloud services, accounts, analytics, or
  telemetry.
- No backup history, profiles, manifests, snapshots, incremental backups,
  file indexing, or permanent transfer history.
- ADB runs only in the Electron main process, via `spawn` with argument
  arrays. Never build host shell strings from input.
- `adb shell` arguments are interpreted by the device's shell: every
  dynamic value goes through the device-side quoting module (spec §4.5).
- Renderer has no Node access: `contextIsolation: true`,
  `nodeIntegration: false`, sandbox, strict CSP, narrow preload API, Zod
  validation on every IPC input.
- Destructive operations (delete, overwrite, uninstall, replace) always
  need explicit user confirmation.
- Do not invent progress percentages, speeds, or device properties.

## Working agreement

- Work one milestone at a time (spec §8); don't add features outside the
  current milestone without asking.
- Small, testable steps. Never claim code was tested unless it was run.
- Ask before adding a dependency with significant security, licensing,
  maintenance, or architectural impact.
- Don't assume the Android device is connected; ask before hardware tests.

## Project facts

- Single package at the repo root (no pnpm workspace). Package manager:
  pnpm.
- Branches: `main` (stable), `dev` (active development).
- License: MIT.
- Test device: Xiaomi Mi 10i.
