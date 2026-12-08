# DroidVault

Electron desktop app (macOS first, Windows later) for managing Android
devices over USB. **MTP ("File transfer" mode) is the default transport
and needs no Developer options; ADB (USB debugging) is an optional,
faster transport** that also unlocks app management and full device
info. The full product and engineering specification is the source of
truth:

@docs/spec.md

## Hard rules (summary — the spec has the details)

- No database, backend server, cloud services, accounts, analytics, or
  telemetry.
- No backup history, profiles, manifests, snapshots, incremental backups,
  file indexing, or permanent transfer history.
- Never make ADB a requirement for browsing or copying files; every MVP
  file feature must work over MTP alone.
- MTP runs in a separate native helper process (stdio JSON protocol),
  never as an Electron native module. See spec §4.8 for the hard-won
  requirements (persistent session, bulk listing, root = 0xFFFFFFFF,
  detect loss of MTP mode).
- ADB and the MTP helper run only in the Electron main process, via
  `spawn` with argument arrays. Never build host shell strings from input.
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

## Commands

- `pnpm dev` / `pnpm build` / `pnpm preview`
- `pnpm typecheck` and `pnpm test` — run both before calling a change done.

## Project facts

- Single package at the repo root (no pnpm workspace).
  `pnpm-workspace.yaml` only holds pnpm settings (`allowBuilds`).
  Package manager: pnpm. Respect pnpm's minimum-release-age guard; pick
  an older version instead of adding exclusions.
- Layout: `electron/main` (privileged), `electron/preload` (bridge only),
  `src/` (React renderer), `shared/ipc` (`contract.ts` must stay
  dependency-free because the sandboxed preload bundles it; Zod schemas go
  in `schemas.ts`).
- Every child process goes through
  `electron/main/services/adb/runCommand.ts` (no shell, bounded output,
  timeout, AbortSignal). Don't call `spawn`/`exec` elsewhere.
- adb location: `AdbService.getExecutable()`; candidate order lives in
  `electron/main/platform/adbLocations.ts`.
- New IPC: add channel + types to `shared/ipc/contract.ts`, schema to
  `shared/ipc/schemas.ts`, register with `createInvokeHandler` in
  `electron/main/ipc/index.ts`, expose a named function in the preload.
- Branches: `main` (stable), `dev` (active development).
- License: MIT.
- Test device: Xiaomi Mi 10i (MIUI, USB 2.0). Quit OpenMTP before MTP
  tests; it holds the device. The developer's Mac has two adb versions
  (Android SDK 37.0.3, Homebrew 36.0.0); use the SDK one.
- The repo is public: never commit device serials or other identifiers
  from hardware tests.
