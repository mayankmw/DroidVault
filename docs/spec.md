# DroidVault --- Product & Engineering Specification

**Document purpose:** Use this document as the source of truth when
asking Claude to plan, implement, review, or extend DroidVault.

**Product status:** Initial scope finalized\
**Target platform:** macOS first; Windows later\
**Connection:** USB only\
**Desktop framework:** Electron\
**Product philosophy:** Local-first, user-controlled, filesystem-based.
No cloud account, database, backup catalog, or permanent backup
tracking.

------------------------------------------------------------------------

# 1. Product overview

## 1.1 What is DroidVault?

DroidVault is a desktop application for managing Android devices from a
Mac over a USB connection.

It provides a polished graphical interface for:

-   Connecting to Android devices through ADB.
-   Browsing accessible Android shared storage.
-   Copying files and folders from Android to the Mac.
-   Copying files and folders from the Mac to Android.
-   Managing transfer progress and errors.
-   Viewing basic device information.
-   Managing Android applications where ADB permits it.

DroidVault is inspired by the simplicity and usefulness of OpenMTP, but
aims to provide a broader Android desktop management experience.

## 1.2 Core product principle

**The user owns and controls their files. DroidVault performs the
requested operation without imposing a backup-management system.**

The user chooses:

1.  What files or folders to copy.
2.  The source and destination.
3.  Whether to overwrite, skip, or rename conflicts.
4.  When to start or cancel an operation.

DroidVault should not create a managed backup library or require users
to organize their data according to an application-specific backup
model.

## 1.3 Product decisions --- do not change without asking

  Decision               Final choice
  ---------------------- -------------------------------------------------------
  Product                Android desktop management suite
  Initial OS             macOS
  Future OS              Windows
  Device connection      USB only
  Device communication   Android Debug Bridge (ADB)
  Desktop framework      Electron
  Frontend               React + TypeScript
  Styling                Tailwind CSS + shadcn/ui
  State management       Zustand
  Validation             Zod
  Package manager        pnpm
  Persistence            No database
  User settings          Small local JSON settings file, only when needed
  Backup tracking        None
  Backup history         None
  Backup profiles        None
  Backup manifests       None
  Incremental backups    None
  Cloud services         None
  User accounts          None
  Telemetry              None by default
  Distribution           Open-source; MIT License

Do not add SQLite, PostgreSQL, MongoDB, Drizzle ORM, Prisma, a backend
server, cloud storage, accounts, analytics, backup history, backup
profiles, backup manifests, or file indexing unless the product owner
explicitly requests a change.

------------------------------------------------------------------------

# 2. Scope and features

## 2.1 MVP features

### A. Device connection

-   Detect Android devices connected over USB.
-   Display all connected ADB devices.
-   Support selecting a device when multiple devices are connected.
-   Handle ADB states:
    -   `device`
    -   `unauthorized`
    -   `offline`
    -   no devices detected
-   Explain how to enable Developer Options and USB debugging.
-   Explain how to approve the computer's RSA authorization prompt.
-   Detect disconnects and reconnects.
-   Display useful connection troubleshooting guidance.
-   Do not silently select the wrong device when multiple devices are
    connected.

### B. Device dashboard

Display available information, such as:

-   Manufacturer.
-   Model.
-   Android release version.
-   Android SDK version.
-   Build fingerprint, if useful.
-   Device serial or a privacy-conscious local alias.
-   Available storage information, where reliably obtainable.
-   Battery status, where reliably obtainable.
-   Connection state.

Do not assume all device properties are available on every OEM or
Android version. Show unavailable values honestly.

### C. Android file explorer

-   Browse accessible shared/internal storage.
-   Browse an SD card when present and accessible.
-   Navigate folders.
-   Display file and folder names.
-   Display file size and modification time when available.
-   Sort by name, size, type, and modified time.
-   Create folders where permitted.
-   Rename files and folders where permitted.
-   Delete files and folders with confirmation.
-   Refresh the current directory.
-   Navigate back and forward through folder history.
-   Support selecting one or multiple items.
-   Support selecting all items in the current view.
-   Handle empty directories.
-   Handle filenames containing spaces, Unicode, and special characters.
-   Show clear permission and device errors.

Do not claim access to Android application-private directories or
protected system data.

### D. File transfers

Support both directions:

**Android → Mac** - Download a file. - Download multiple selected
files. - Download a folder recursively. - Choose destination using a
native macOS folder/file dialog. - Avoid loading entire large files into
renderer memory.

**Mac → Android** - Upload a file. - Upload multiple files. - Upload
folders where supported. - Choose the Android destination directory. -
Handle existing filenames with explicit conflict choices.

Transfer UX: - Queue multiple transfer tasks. - Show current operation
and overall progress where measurable. - Show bytes transferred and
total bytes when available. - Show transfer speed when measurable. -
Allow cancellation. - Show success and failure states. - Allow retry of
failed operations during the current application session. - Handle
device disconnection. - Handle insufficient disk space. - Handle
inaccessible paths. - Handle partial transfers safely.

Do not create a permanent transfer-history product. Current-session task
state is allowed and necessary for progress, cancellation, and error
handling. Clear or discard transient state when appropriate.

### E. Application manager --- post-MVP

Potential features: - List installed packages. - Display package name. -
Display version information when available. - Distinguish system and
user packages where possible. - Install APK files using ADB. - Uninstall
eligible packages after explicit confirmation. - Export APKs when
accessible.

Important limitations: - APK extraction may not include split APKs, app
data, expansion files, or all components. - Installing an APK is not
equivalent to restoring an application and its private data. - Do not
promise complete app backup or migration. - Never silently uninstall or
modify applications.

### F. Device information --- MVP/basic

Basic device information belongs in the initial dashboard. More advanced
diagnostics can be added later.

Potential later additions: - Build properties. - Security patch level. -
Battery diagnostics. - Storage diagnostics. - ADB troubleshooting
output. - Optional log viewing with privacy warnings.

### G. Media-specific experience --- later

Potential additions: - Photo/video filtering. - Thumbnail previews. -
Media metadata. - Bulk media selection and export. - Duplicate detection
as an optional local scan.

Do not add a media index or persist a catalog of the user's files. Any
scan should be user-triggered and transient unless explicitly approved.

------------------------------------------------------------------------

# 3. Explicit non-goals

The initial product is not:

-   A cloud backup service.
-   A backup history manager.
-   A snapshot/versioning system.
-   An incremental backup engine.
-   A file synchronization service.
-   A deleted-file recovery product.
-   A forensic extraction product.
-   A root-management utility.
-   A bootloader-unlocking or firmware-flashing tool.
-   An iOS device manager.
-   A wireless ADB tool.
-   A system for backing up all private app data.

Do not add these features as assumptions.

## 3.1 Meaning of "backup" in DroidVault

Users may informally call copying folders to a Mac or external drive a
backup. DroidVault can support that workflow through ordinary file
transfers.

However, DroidVault does not maintain backup records, manifests,
snapshots, backup profiles, or restore points.

Example: 1. User selects `DCIM/Camera` on the Android device. 2. User
chooses `/Volumes/ExternalDrive/PhoneBackup` on the Mac. 3. User starts
the copy. 4. DroidVault transfers the files and reports the current
operation result. 5. The resulting files belong to the user and are
managed by the user's filesystem.

No backup catalog is created.

------------------------------------------------------------------------

# 4. Technical architecture

## 4.1 Architecture principles

-   Use a modular monolith.
-   Keep the renderer separate from privileged Electron code.
-   Keep ADB execution in the Electron main process or a controlled
    utility process.
-   Keep business logic independent from React components.
-   Use typed IPC contracts.
-   Keep platform-specific behavior behind adapters.
-   Keep the core file-transfer logic portable to Windows.
-   Do not create a network backend or local HTTP server unless there is
    a compelling, approved need.

## 4.2 High-level architecture

``` text
React Renderer
  |
  | Typed, validated IPC
  v
Electron Preload
  |
  v
Electron Main Process
  |
  +-- DeviceService
  |
  +-- AdbService
  |
  +-- FileExplorerService
  |
  +-- TransferService
  |
  +-- ApplicationService (post-MVP)
  |
  +-- SettingsService
  |
  +-- PlatformAdapter
  |
  v
ADB executable / Android Platform Tools
  |
  | USB
  v
Android device
```

## 4.3 Recommended stack

  Area                    Technology
  ----------------------- ---------------------------------
  Desktop                 Electron
  UI                      React
  Language                TypeScript
  Build tooling           Vite
  Styling                 Tailwind CSS
  Components              shadcn/ui
  Icons                   Lucide
  State                   Zustand
  Validation              Zod
  Package manager         pnpm
  Testing                 Vitest
  UI/e2e testing          Playwright where practical
  Android communication   ADB
  Persistence             JSON settings only, if required
  Database                None

Use a maintained Electron + Vite + React + TypeScript
starter/configuration. Verify current package compatibility before
selecting versions.

## 4.4 ADB integration

Use Android Platform Tools and ADB for device communication.

The goal for release is to bundle a compatible ADB executable for
supported macOS architectures rather than requiring the user to install
Android Studio. Whether bundling is permitted depends on the Android SDK
Platform-Tools license, which is reviewed in Milestone 6.

Until then, ADB is located with a discovery chain, in this order:

1.  User-configured path from settings.
2.  Bundled binary in `resources/adb/<platform>-<arch>/`.
3.  Android SDK default location (`~/Library/Android/sdk/platform-tools`
    on macOS, or `$ANDROID_HOME`/`$ANDROID_SDK_ROOT`).
4.  Homebrew (`/opt/homebrew/bin/adb`, `/usr/local/bin/adb`).
5.  `PATH`.

The UI must show which ADB executable was selected and its version. If
none is found, show setup guidance instead of failing silently. Note
that a packaged macOS app does not inherit the user's shell `PATH`, so
explicit locations must be checked.

Plan for: - Apple Silicon (`arm64`). - Intel (`x64`) if supported by the
selected Electron release. - ADB version reporting. - ADB process
lifecycle. - ADB server startup and shutdown behavior. - Device
discovery, preferring the `adb track-devices` event stream over
polling. - Multiple connected devices. - Unauthorized/offline
states. - Device disconnection during commands.

Do not assume that connecting a USB cable automatically grants access.
The user must enable USB debugging and authorize the Mac on the Android
device.

## 4.5 ADB command execution

Use `child_process.spawn` with an argument array. Do not construct shell
command strings from user input.

Requirements: - No shell interpolation. - Validate device serials. -
Validate and safely handle remote paths. - Use explicit `-s <serial>`
when targeting a device. - Capture stdout and stderr separately. -
Handle process exit codes. - Handle process termination. - Support
cancellation. - Avoid unbounded output buffering. - Redact sensitive
data from logs.

Use `adb pull` and `adb push` for transfers where appropriate.

### Device-side shell safety

`spawn` with an argument array protects the **host** shell only.
`adb shell <args...>` joins its arguments into a single command line
that is interpreted by the **device's** shell (`sh`). A remote path such
as `a; rm -rf x` or `$(reboot)` is therefore still dangerous even when
`spawn` is used correctly.

Requirements: - All device-side commands are built through one
dedicated module; no other code calls `adb shell` directly. - Every
remote path or other dynamic value is quoted for POSIX `sh` (wrap in
single quotes, escape embedded single quotes as `'\''`). - Command names
and flags are fixed constants, never derived from user input. - Remote
paths are validated (absolute, normalized, no NUL bytes) before use. -
Prefer `adb pull`/`adb push`, which take paths as protocol arguments
rather than shell text, for transfers. - The quoting module has unit
tests covering spaces, quotes, `$`, backticks, `;`, `&`, `|`, newlines,
leading `-`, glob characters, and Unicode.

For directory browsing, build a device-side capability adapter. Do not
assume every OEM has identical implementations of `find`, `stat`, `ls`,
`toybox`, or `tar`. Probe supported commands and provide fallbacks.

Avoid relying on fragile human-readable command output where a more
structured or carefully parsed option is available.

## 4.6 Transfer engine

The transfer engine should be independent of the UI.

Responsibilities: - Validate source and destination. - Create a transfer
task. - Execute the ADB operation. - Emit progress events. - Handle
cancellation. - Detect failure. - Clean up partial local files when
safe. - Report the final outcome.

Use bounded concurrency. Start conservatively with one active transfer
per device; allow tuning only after reliability testing.

For Android-to-Mac downloads: - Download to a temporary filename or
staging location. - On success, move/rename to the final destination. -
Do not expose a partial file as a successful transfer. - If the
destination already exists, ask the user whether to overwrite, skip, or
rename.

For Mac-to-Android uploads: - Use a temporary remote filename when
feasible. - Rename to the final name only after successful transfer and
verification where supported. - Do not delete an existing destination
without explicit user confirmation.

Progress reporting should distinguish: - Exact progress, when total
bytes are known. - Indeterminate progress, when total bytes are
unavailable. - Final success/failure.

Do not invent percentages or transfer speeds.

## 4.7 Storage and settings

No database.

If preferences must persist, use a small JSON settings file in
Electron's application data directory.

Examples: - Theme. - Last selected local folder. - UI preferences. -
Transfer concurrency preference. - Whether to show hidden files.

Do not persist a file catalog, backup catalog, or permanent transfer
history.

Validate settings with Zod and handle malformed/missing settings by
safely restoring defaults. Write settings atomically to avoid
corruption.

Temporary in-memory task state is allowed for active transfers.

------------------------------------------------------------------------

# 5. Security requirements

Electron security is important because the app interacts with local
files and runs external processes.

Required configuration: - `contextIsolation: true`. -
`nodeIntegration: false`. - Renderer sandbox enabled where compatible. -
Strict Content Security Policy. - No direct Node.js access from React. -
Expose a narrow API through preload. - Validate all IPC inputs with
Zod. - Never expose arbitrary command execution to the renderer. - Do
not allow renderer-provided shell command strings. - Restrict file
operations to validated, explicit user-selected paths. - Use native
dialogs for selecting local files and folders. - Do not log file
contents. - Do not send device information or filenames to external
services. - No telemetry by default.

All destructive operations must require clear user confirmation: -
Delete remote files. - Overwrite remote files. - Uninstall
applications. - Replace existing local files. - Other irreversible
actions.

------------------------------------------------------------------------

# 6. User experience and navigation

Proposed main navigation:

``` text
DroidVault
├── Dashboard
├── File Explorer
├── Transfers
├── Applications       (post-MVP)
└── Settings
```

## 6.1 Dashboard

Show: - Connection status. - Connected device name/model. - Android
version. - Storage information when available. - Quick actions: - Open
File Explorer. - Download files. - Upload files. - View device
information.

When no device is connected, show a helpful connection guide.

## 6.2 File Explorer

Recommended layout: - Sidebar with storage roots/locations. - Main file
and folder list. - Breadcrumb navigation. - Toolbar for refresh, upload,
download, new folder, rename, and delete. - Selection count. - Context
menu. - Optional details panel.

The interface should feel like a polished macOS desktop utility, not a
web dashboard.

## 6.3 Transfers

Show only current-session and recently completed operations needed for
the current app session.

Each task can show: - Direction. - Filename or folder name. - Source and
destination. - Progress. - Speed, if measurable. - Status. - Cancel or
retry action where appropriate.

Do not turn this into a permanent activity-history or backup-history
feature.

## 6.4 Visual direction

Aim for: - Clean, premium desktop utility. - macOS-native interaction
patterns. - Strong information hierarchy. - Compact but readable
layouts. - Excellent empty states. - Clear loading and error states. -
Keyboard accessibility. - Light and dark themes. - No excessive
gradients or decorative dashboard cards.

------------------------------------------------------------------------

# 7. Suggested project structure

**Decision:** a single package at the repository root. There is only one
application, so a pnpm workspace / monorepo adds boundaries without
practical value. Revisit only if a second app or shared package appears.

Starting structure (folders are created when they are first needed, not
up front):

``` text
DroidVault/
├── electron/
│   ├── main/
│   │   ├── index.ts
│   │   ├── ipc/
│   │   ├── services/
│   │   │   ├── adb/
│   │   │   ├── device/
│   │   │   ├── explorer/
│   │   │   ├── transfer/
│   │   │   ├── applications/   (post-MVP)
│   │   │   └── settings/
│   │   └── platform/
│   └── preload/
│       └── index.ts
│
├── src/                        (React renderer)
│   ├── app/
│   ├── components/
│   ├── features/
│   │   ├── dashboard/
│   │   ├── devices/
│   │   ├── explorer/
│   │   ├── transfers/
│   │   ├── applications/       (post-MVP)
│   │   └── settings/
│   ├── stores/
│   ├── hooks/
│   └── lib/
│
├── shared/                     (IPC contracts, Zod schemas, shared types)
├── resources/
│   ├── adb/
│   └── icons/
├── docs/
├── tests/
├── package.json
└── README.md
```

The exact folder names may follow the conventions of the selected
Electron + Vite starter. Do not create a separate package for every
small module. Keep the architecture understandable and easy to
maintain.

------------------------------------------------------------------------

# 8. Implementation roadmap

Build incrementally. Do not implement all modules at once.

## Milestone 0 --- Technical proof of concept

Goal: Connect the developer's Android phone to a basic Electron app.

Tasks: 1. Create the Electron + React + TypeScript project. 2. Configure
secure preload and IPC. 3. Bundle or configure ADB for macOS. 4. Detect
connected devices. 5. Display ADB device states. 6. Read model and
Android version. 7. List accessible shared-storage directories. 8.
Download one test image. 9. Upload one test file. 10. Disconnect and
reconnect the device.

Acceptance criteria: - App starts on macOS. - ADB is launched and
managed safely. - A connected, authorized Android device is detected. -
Unauthorized/offline states are explained. - Device information is
displayed. - A file can be downloaded and uploaded. - No shell command
is assembled from untrusted strings.

## Milestone 1 --- Device dashboard

-   Device selection.
-   Device information.
-   Connection status.
-   Reconnection handling.
-   Helpful no-device and unauthorized states.

## Milestone 2 --- File explorer

-   Browse shared storage.
-   Navigate directories.
-   Sort and select items.
-   Create folders.
-   Rename and delete with confirmation.
-   Refresh and error states.

## Milestone 3 --- Transfer engine

-   Android-to-Mac transfer.
-   Mac-to-Android transfer.
-   Multi-file and folder transfer.
-   Queue.
-   Progress.
-   Cancellation.
-   Conflict handling.
-   Retry during current session.
-   Safe handling of partial transfers.

## Milestone 4 --- Polish and reliability

-   Keyboard shortcuts.
-   Context menus.
-   Empty states.
-   Accessibility.
-   Performance testing.
-   Large file testing.
-   Unicode filenames.
-   Device disconnect testing.
-   Disk-space error handling.
-   Security review.

## Milestone 5 --- Application manager

Only after the file-management experience is reliable: - List installed
packages. - Display package metadata. - Install APKs. - Uninstall
eligible packages with confirmation. - Export accessible APKs with clear
limitations.

## Milestone 6 --- macOS release

-   Apple Silicon packaging.
-   Intel packaging if supported.
-   DMG installer.
-   Code signing and notarization.
-   ADB license/redistribution review.
-   User documentation.
-   GitHub release.
-   Bug-reporting process.

Windows support should follow after the macOS architecture and transfer
engine are stable.

------------------------------------------------------------------------

# 9. Testing strategy

Use automated tests for core logic and real Android hardware for
integration testing.

Test cases: - No device connected. - One device connected. - Multiple
devices connected. - Device unauthorized. - Device offline. - USB
unplugged during transfer. - USB reconnected. - Android device locked
during transfer. - Filename with spaces. - Unicode filename. - Very long
filename. - Empty directory. - Large file. - Existing destination
file. - Insufficient Mac disk space. - Insufficient Android storage. -
Read-only or inaccessible directory. - Transfer cancellation. - ADB
process failure. - Malformed ADB output.

Test on: - Xiaomi/MIUI or HyperOS device. - Samsung device. - Pixel or
emulator/reference Android environment.

Do not claim broad OEM compatibility based on testing only one phone.

------------------------------------------------------------------------

# 10. Android and ADB limitations

Be explicit in the product and documentation:

-   USB debugging must be enabled.
-   The user must authorize the computer.
-   ADB access is not root access.
-   ADB cannot universally read protected application-private data.
-   Some Android/OEM versions restrict access differently.
-   App APK export may be incomplete for split APK applications.
-   Installing an APK does not restore app data.
-   Some storage paths may be inaccessible.
-   Device properties and battery/storage information may not be
    available consistently.
-   MTP and ADB are different protocols. DroidVault's initial USB
    workflow is ADB-based.
-   Xiaomi (MIUI/HyperOS) devices additionally require **Install via
    USB** for APK installation and **USB debugging (Security settings)**
    for some operations. Both are in Developer Options and may require a
    Mi account and SIM card to enable.

Do not promise: - Complete Android device backups. - Complete app-data
backups. - Recovery of deleted internal-storage files. - Access to all
system directories. - Universal support for every Android device.

------------------------------------------------------------------------

# 11. Development workflow and instructions for Claude

Claude should act as a senior desktop application engineer and work
incrementally.

## Rules for implementation

1.  Read this entire specification before proposing architecture
    changes.
2.  Treat the finalized product decisions as requirements.
3.  Do not add a database.
4.  Do not add backup history, backup profiles, manifests, snapshots, or
    incremental backup functionality.
5.  Do not add cloud services, accounts, analytics, or telemetry.
6.  Do not introduce features outside the current milestone without
    asking.
7.  Do not generate the entire application in one enormous response.
8.  Work in small, testable steps.
9.  Before editing files, inspect the existing project structure.
10. If a project already exists, preserve working code and adapt it
    rather than replacing it unnecessarily.
11. Explain commands before asking the user to run them.
12. Do not claim code has been tested unless it was actually executed.
13. Include error handling and types, not just happy-path code.
14. Keep Electron main/preload/renderer responsibilities separated.
15. Keep all privileged operations out of the renderer.
16. Use `spawn` with argument arrays for ADB; never interpolate user
    input into shell commands. For `adb shell`, quote every dynamic
    value for the device shell through the dedicated module (see §4.5,
    "Device-side shell safety").
17. Prefer simple solutions over unnecessary abstractions.
18. Keep macOS-specific behavior isolated so Windows support remains
    possible.
19. Ask before introducing a dependency with a significant security,
    licensing, maintenance, or architectural impact.
20. Update documentation when behavior or setup instructions change.

## How Claude should work with the developer

For each task: 1. State the goal. 2. Inspect relevant files. 3. Explain
the proposed changes briefly. 4. Implement only the current task. 5.
List files created or changed. 6. Provide exact commands to run. 7.
Provide expected output/behavior. 8. Provide a manual test checklist. 9.
Identify limitations or unverified assumptions. 10. Wait for the
developer's results before proceeding when hardware testing is required.

If a requirement is ambiguous, ask one focused question rather than
inventing product behavior.

## First task for Claude

Start with **Milestone 0 --- Technical proof of concept**.

Do not start by building the complete UI or every product module.

First: 1. Inspect the developer's environment and repository. 2.
Recommend a maintained Electron + Vite + React + TypeScript setup. 3.
Create the minimal project skeleton. 4. Configure secure Electron
main/preload/renderer separation. 5. Add a narrow typed IPC API. 6.
Implement ADB executable discovery/bundling strategy for macOS. 7.
Implement device detection and parsing. 8. Display connected device
state and basic device information. 9. Test the flow with a real
USB-connected Android device. 10. Only then implement the first file
listing and transfer proof of concept.

The developer uses macOS and has access to a Xiaomi Mi 10i Android phone
for initial hardware testing.

Do not assume the device is currently connected. Ask the developer to
connect it when the integration test is ready.

------------------------------------------------------------------------

# 12. Definition of success

The first useful public version of DroidVault should allow a user to:

1.  Install DroidVault on macOS.
2.  Connect an Android phone over USB.
3.  Authorize USB debugging.
4.  See the connected device.
5.  Browse accessible shared storage.
6.  Select files and folders.
7.  Copy them from Android to Mac.
8.  Select local files and copy them to Android.
9.  Understand transfer progress and failures.
10. Use the application without creating an account or relying on cloud
    services.

**The product succeeds when file management and transfers are reliable,
understandable, and safe.**

Do not measure success by the number of features. Prioritize
reliability, simplicity, privacy, and a polished user experience.

------------------------------------------------------------------------

# 13. Reference links

-   OpenMTP: https://github.com/ganeshrvel/openmtp
-   Android Debug Bridge: https://developer.android.com/tools/adb
-   Electron documentation: https://www.electronjs.org/docs/latest/
-   Electron security:
    https://www.electronjs.org/docs/latest/tutorial/security
-   React: https://react.dev/
-   Vite: https://vite.dev/
-   Tailwind CSS: https://tailwindcss.com/docs
-   shadcn/ui: https://ui.shadcn.com/
-   Zustand: https://zustand.docs.pmnd.rs/
-   Zod: https://zod.dev/

------------------------------------------------------------------------

**End of specification.**

When in doubt, preserve the core principle: DroidVault is a
user-controlled Android desktop management utility. It copies and
manages the files the user selects; it does not take ownership of their
data or impose a backup-management workflow.
