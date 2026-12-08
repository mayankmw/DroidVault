# DroidVault --- Product & Engineering Specification

**Document purpose:** Use this document as the source of truth when
asking Claude to plan, implement, review, or extend DroidVault.

**Product status:** Initial scope finalized; revised 2026-12-08 to a
hybrid MTP + ADB connection model (see §1.3, §4.8, Appendix A)\
**Target platform:** macOS first; Windows later\
**Connection:** USB only --- MTP by default, ADB optional\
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

-   Connecting to Android devices with no phone setup beyond choosing
    **File transfer** in Android's USB prompt (MTP).
-   Optionally using **USB debugging** (ADB) for faster transfers,
    richer device information, and application management.
-   Browsing accessible Android shared storage.
-   Copying files and folders from Android to the Mac.
-   Copying files and folders from the Mac to Android.
-   Managing transfer progress and errors.
-   Viewing basic device information.
-   Managing Android applications where ADB permits it (ADB only).

DroidVault is inspired by the simplicity and usefulness of OpenMTP, but
aims to provide a broader Android desktop management experience.

**Connection principle:** "Connect and go." File management must work
without Developer options. ADB is an optional upgrade the user can turn
on later; DroidVault never requires it for browsing or copying files.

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
  Device communication   MTP by default; ADB optional (faster, advanced features)
  MTP implementation     Native helper process, not an Electron native module (§4.8)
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

-   Detect Android devices connected over USB, whether they expose MTP,
    ADB, or both.
-   Show each physical phone **once**, merging its MTP and ADB
    connections (§4.9), with the connection modes currently available.
-   Support selecting a device when multiple devices are connected.
-   Handle MTP situations:
    -   phone connected but in "No data transfer"/charging mode --- ask
        the user to choose **File transfer**;
    -   phone locked --- ask the user to unlock it;
    -   phone dropped out of File transfer mode during use (observed on
        MIUI, Appendix A) --- detect it and ask the user to choose File
        transfer again;
    -   another app (OpenMTP, Android File Transfer, Image Capture)
        holding the device --- name the likely app and ask the user to
        quit it.
-   Handle ADB states (when USB debugging is on):
    -   `device`
    -   `unauthorized`
    -   `offline`
    -   no devices detected
-   Optional ADB onboarding: explain how to enable Developer options and
    USB debugging and approve the RSA prompt, presented as an upgrade
    ("faster transfers and app management"), never as a requirement.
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
-   Connection state and available connection modes (MTP, ADB).

Source per field: manufacturer, model, storage and battery are
available over MTP; Android release, SDK level and build fingerprint
require ADB. Do not assume all device properties are available on every
OEM or Android version. Show unavailable values honestly, and say when
a value needs USB debugging.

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

Transport: each transfer uses ADB when it is authorized for that device
(measured 1.3--1.75× faster, Appendix A) and MTP otherwise, subject to
a "Prefer ADB when available" setting (default on). The UI shows which
transport a task uses. A task does not switch transport midway.

### E. Application manager --- post-MVP

Requires ADB; not available over MTP. Potential features: - List installed packages. - Display package name. -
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
  +-- DeviceRegistry        (one entry per phone; merges MTP + ADB, §4.9)
  |     +-- MtpService      (default transport)
  |     +-- AdbService      (optional transport)
  |
  +-- FileExplorerService   (MTP or ADB backend per device)
  |
  +-- TransferService       (picks transport per task)
  |
  +-- ApplicationService    (post-MVP, ADB only)
  |
  +-- SettingsService
  |
  +-- PlatformAdapter
  |
  +---------------------------+
  v                           v
MTP helper process        ADB executable
(libusb, stdio protocol)  (Android Platform Tools)
  |                           |
  +------------ USB ----------+
                |
                v
         Android device
   (File transfer mode exposes MTP;
    USB debugging adds the ADB interface;
    both can be active at the same time)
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
  Android communication   MTP (default) via native helper; ADB (optional)
  Persistence             JSON settings only, if required
  Database                None

Use a maintained Electron + Vite + React + TypeScript
starter/configuration. Verify current package compatibility before
selecting versions.

## 4.4 ADB integration (optional transport)

ADB is the optional, faster transport and the only route to
application management and full device properties. DroidVault must
work without it (§1.1). Use Android Platform Tools and ADB.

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

If no adb executable is found, DroidVault still works over MTP; the ADB
panel only offers setup guidance.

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
task. - Choose the transport (§4.9) and execute the ADB or MTP
operation. - Emit progress events. - Handle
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
without explicit user confirmation. - Over MTP, an interrupted upload
can leave a partial object; delete it (it was created by this task) and
report the failure.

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

## 4.8 MTP integration (default transport)

macOS has no built-in MTP support. DroidVault talks MTP through a
**native helper process** that it spawns and controls, the same way it
runs adb:

-   The helper is a small standalone executable (bundled per
    architecture). It is **not** a Node/Electron native module, so
    Electron upgrades never require native rebuilds and a helper crash
    cannot take down the app.
-   Main ↔ helper communication is a line-delimited JSON request/response
    protocol over stdin/stdout, with request IDs, cancellation, and
    progress events. The main process validates every message from the
    helper with Zod, like IPC input.
-   The helper exposes a fixed set of operations (list storages, list
    folder, stat, download, upload, create folder, rename, delete,
    device info, battery). It never executes arbitrary MTP opcodes on
    request.
-   The helper's MTP library choice (e.g. libmtp/libusb in C, or another
    maintained MTP implementation) is made in Milestone 0 against the
    requirements below and approved by the product owner before
    adoption (rule 19). Its license must allow distribution with an MIT
    app (LGPL with dynamic linking is acceptable; bundle its notices).

Requirements, from the feasibility spike (Appendix A):

1.  **One persistent session per device.** Open the device once and keep
    the session for the life of the connection. Rapid close/re-open
    failed on the test phone.
2.  **Open without a whole-device scan.** Never enumerate all objects on
    open (libmtp's "cached" mode took minutes on a full phone). List one
    folder at a time.
3.  **Bulk folder listing.** Use `GetObjectPropList` (0x9805) for a
    folder's children instead of one `GetObjectInfo` per object.
    Per-object listing took 121.6 s for 6,551 files in DCIM/Camera ---
    unacceptable. Stream entries to the UI as they arrive; support
    cancelling a listing.
4.  **Android root handle.** Use `0xFFFFFFFF` as the parent for the
    storage root when creating objects; Android rejects `0`.
5.  **Detect loss of MTP mode.** The test phone (MIUI) twice switched
    itself from File transfer to "No data transfer" right after an MTP
    protocol error. Watch for the device re-enumerating without an MTP
    interface, end the session cleanly, and show "Choose File transfer
    again" guidance. Avoid triggering protocol errors (never kill the
    helper mid-transaction except on explicit cancellation, which must
    use MTP's cancel mechanism where possible).
6.  **Device-busy detection.** If the interface cannot be claimed, tell
    the user another app (OpenMTP, Android File Transfer, Image Capture)
    may be holding the phone.
7.  **Large-file support.** Use 64-bit partial reads/writes (Android
    extensions 0x95C1/0x95C2) where needed; report exact progress from
    bytes transferred.
8.  **Locked phone.** A locked phone exposes MTP without storages; show
    "Unlock your phone" rather than an empty device.

## 4.9 Device identity and transport selection

-   A physical phone is identified by its **USB serial number** (USB
    descriptor `iSerialNumber`). On the test phone this equals the adb
    serial. The MTP `DeviceInfo` serial is a hash on modern
    Android and must **not** be used for matching.
-   The DeviceRegistry merges MTP and ADB observations with the same USB
    serial into one device with `transports: { mtp?, adb? }`.
-   If a serial cannot be determined or two devices share one, do not
    merge; show them separately and never auto-select.
-   Operation routing: transfers prefer ADB when authorized (setting,
    default on); browsing may use either; application management and
    Android version/SDK require ADB. The choice is per operation, never
    switched mid-operation.
-   Mixing transports on the same files needs care: Android's MTP view
    comes from MediaStore, so files written via adb may not appear over
    MTP until media scanning catches up (unverified; Appendix A). After
    an ADB write, refresh listings through ADB or trigger a media scan
    for the written paths before relying on MTP listings.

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

Helper processes (adb, the MTP helper): - Spawned only by the main
process with argument arrays, never through a shell. - The MTP helper
accepts only its fixed operation set; every request field (object
handles, names, paths) is validated in main before sending, and every
response is validated before use. - Helper binaries are bundled with the
app and code-signed with it; they are not downloaded at runtime.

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

Show: - Connection status and mode (File transfer / USB debugging /
both). - Connected device name/model. - Android version (ADB) or "Turn
on USB debugging to see this". - Storage information when available. -
Quick actions: - Open File Explorer. - Download files. - Upload files. -
View device information.

When no device is connected, show a helpful connection guide whose
default path is: connect → unlock → choose **File transfer**. USB
debugging setup is a separate, optional "Faster transfers" guide.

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
destination. - Transport (MTP or ADB). - Progress. - Speed, if
measurable. - Status. - Cancel or retry action where appropriate.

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
│   │   │   ├── mtp/            (talks to the MTP helper)
│   │   │   ├── device/         (registry merging MTP + ADB)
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
├── native/
│   └── mtp-helper/             (MTP helper source + build script)
├── resources/
│   ├── adb/
│   ├── mtp-helper/             (built helper per platform-arch)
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

Goal: Connect the developer's Android phone to a basic Electron app,
over MTP with no Developer options, and optionally over ADB.

Done:

-   [x] Electron + React + TypeScript project with secure preload and
    typed, validated IPC.
-   [x] ADB discovery and verification (§4.4) with a safe process runner.
-   [x] ADB device tracking (`adb track-devices`), states, and basic
    properties (unit-tested; hardware check pending).
-   [x] MTP feasibility spike on the Xiaomi Mi 10i (Appendix A).

Remaining:

1.  Choose the MTP helper implementation against §4.8 (prototype the
    bulk `GetObjectPropList` listing first --- it is the main risk) and
    get product-owner approval for the dependency.
2.  Build the helper with the stdio protocol: open/persistent session,
    device info, storages, list folder (streamed), download, upload.
3.  MtpService in main: spawn/supervise the helper, detect MTP devices,
    detect loss of MTP mode, device-busy and locked-phone states.
4.  DeviceRegistry: merge MTP and ADB by USB serial; one device in the
    UI with its available modes.
5.  List accessible shared-storage directories, download one test image,
    upload one test file --- over MTP, and over ADB when available.
6.  Disconnect/reconnect and mode-switch testing on the Mi 10i.

Acceptance criteria: - App starts on macOS. - With only File transfer
mode, the phone is detected and a folder can be listed, a file
downloaded and a file uploaded. - DCIM/Camera (6,500+ files) lists in a
reasonable time (target: first entries in < 1 s, full list in < 10 s).
- Leaving File transfer mode is detected and explained. - With USB
debugging also on, the same phone appears once with both modes. - ADB
and the MTP helper are launched and managed safely. - No shell command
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
-   Code signing and notarization (including the MTP helper binary).
-   ADB license/redistribution review.
-   MTP library license notices (e.g. LGPL) and dynamic-linking check.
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
process failure. - Malformed ADB output. - Phone in "No data transfer"
mode. - Phone switches out of File transfer mode during use. - Phone
locked while in File transfer mode. - Another app holding the MTP
device. - MTP helper crash or hang. - Very large folder (thousands of
files) over MTP. - MTP and ADB active at the same time; same phone shown
once. - File written over ADB, then listed over MTP.

Test on: - Xiaomi/MIUI or HyperOS device. - Samsung device. - Pixel or
emulator/reference Android environment.

Do not claim broad OEM compatibility based on testing only one phone.

------------------------------------------------------------------------

# 10. Android, MTP and ADB limitations

Be explicit in the product and documentation:

-   MTP needs the phone unlocked and set to **File transfer** each time
    it is connected (Android defaults to "No data transfer" for
    security). Some OEMs may revert to charging mode on their own.
-   Only one app at a time can use a phone's MTP connection.
-   MTP sees shared storage only, through Android's media index; it
    cannot show Android version, run commands, or manage apps.
-   For ADB features, USB debugging must be enabled.
-   For ADB, the user must authorize the computer.
-   ADB access is not root access.
-   ADB cannot universally read protected application-private data.
-   Some Android/OEM versions restrict access differently.
-   App APK export may be incomplete for split APK applications.
-   Installing an APK does not restore app data.
-   Some storage paths may be inaccessible.
-   Device properties and battery/storage information may not be
    available consistently.
-   MTP and ADB are different protocols. DroidVault uses MTP by default
    and ADB when the user has enabled it (§4.9).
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
16. Use `spawn` with argument arrays for ADB and the MTP helper; never
    interpolate user input into shell commands. For `adb shell`, quote
    every dynamic value for the device shell through the dedicated
    module (see §4.5, "Device-side shell safety").
21. Never make ADB a requirement for browsing or copying files; every
    MVP file feature must work over MTP alone.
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

## Current task for Claude

Continue **Milestone 0 --- Technical proof of concept** from its
"Remaining" list (§8). The next step is choosing and prototyping the MTP
helper, starting with bulk folder listing (`GetObjectPropList`), then
asking the product owner to approve the MTP library.

Do not start by building the complete UI or every product module.

The developer uses macOS and has access to a Xiaomi Mi 10i Android phone
for initial hardware testing.

Do not assume the device is currently connected. Ask the developer to
connect it when the integration test is ready.

------------------------------------------------------------------------

# 12. Definition of success

The first useful public version of DroidVault should allow a user to:

1.  Install DroidVault on macOS.
2.  Connect an Android phone over USB.
3.  Unlock it and choose **File transfer** --- no Developer options.
4.  See the connected device.
5.  Browse accessible shared storage.
6.  Select files and folders.
7.  Copy them from Android to Mac.
8.  Select local files and copy them to Android.
9.  Understand transfer progress and failures.
10. Use the application without creating an account or relying on cloud
    services.
11. Optionally turn on USB debugging for faster transfers.

**The product succeeds when file management and transfers are reliable,
understandable, and safe.**

Do not measure success by the number of features. Prioritize
reliability, simplicity, privacy, and a polished user experience.

------------------------------------------------------------------------

# 13. Reference links

-   OpenMTP: https://github.com/ganeshrvel/openmtp
-   libmtp: https://libmtp.sourceforge.net/
-   MTP specification (USB-IF, "Media Transfer Protocol v1.1")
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

# Appendix A. MTP feasibility spike (2026-12-08)

**Setup:** MacBook (Apple Silicon, macOS 26.6), Xiaomi Mi 10i
(M2007J17I, MIUI), USB 2.0 link, libmtp 1.1.23 (Homebrew) driven by a
small C prototype that opens the device uncached; adb from
platform-tools 37.0.3. Phone storage: 114.9 GB, 4.2 GB free.

**USB identities observed**

  Mode                              USB VID:PID   Interfaces
  --------------------------------- ------------- --------------------
  File transfer + USB debugging     2717:ff48     MTP, ADB
  No data transfer + USB debugging  18d1:4ee7     ADB only

USB serial number (`iSerialNumber`) = adb serial (8 hex digits; value omitted). MTP
DeviceInfo serial = a different 32-hex-digit hash (unusable for matching).

**Results**

  Test                                  MTP                    ADB
  ------------------------------------- ---------------------- --------------------
  Open session                          0.03 s (uncached)      n/a
  Device info                           model, manufacturer,   full getprop
                                        storage, battery 62%
  List root (80 entries)                0.3--0.9 s             not measured
  List Download (369 entries)           2.5--3.2 s             not measured
  List DCIM/Camera (6,551 entries)      121.6 s (per-object)   not measured
  Create folder in root                 OK with parent         n/a
                                        0xFFFFFFFF; `0` → 2009
                                        Invalid Object Handle
  Upload 200 MB                         10.2 s, 19.6 MB/s      5.8 s, 34.5 MB/s
  Download 200 MB                       6.8 s, 29.4 MB/s       5.3 s, 38.0 MB/s
  Round-trip integrity (SHA-256)        identical              identical

**Supported MTP operations of note:** GetObjectPropList (0x9805),
GetPartialObject64 (0x95C1), SendPartialObject (0x95C2), Truncate,
Begin/End Edit Object, Move/Copy Object, object-name set (rename),
Battery Level property, ObjectAdded/Removed/InfoChanged events.

**Problems found**

1.  libmtp's bundled CLI tools (`mtp-folders`, `mtp-files`, …) open the
    device in cached mode and enumerate every object first; on this
    phone that ran > 120 s without finishing.
2.  Re-opening a session immediately after closing one failed
    repeatedly ("no MTP device").
3.  Twice, right after an MTP protocol error (a killed mid-session
    process; a "PTP Data Expected" 0x02FE error on GetObjectHandles after
    adb had written files), the phone switched itself from File
    transfer to "No data transfer" (2717:ff48 → 18d1:4ee7). ADB kept
    working throughout. Root cause not yet confirmed (MIUI behavior vs.
    protocol state); to be re-tested with the real helper.
4.  OpenMTP was running on the Mac and had to be quit first; macOS
    `icdd` (Image Capture) was also running but did not block access.

**Not yet verified:** fast bulk listing via GetObjectPropList; whether
files written via adb appear over MTP without a media scan; stability of
a long-lived session; behavior when the phone locks mid-session.

------------------------------------------------------------------------

**End of specification.**

When in doubt, preserve the core principle: DroidVault is a
user-controlled Android desktop management utility. It copies and
manages the files the user selects; it does not take ownership of their
data or impose a backup-management workflow.
