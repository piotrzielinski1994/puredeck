# STACK-F3 - Spec: Delta updates via bsdiff patch

## Overview

- What: the `Release` workflow publishes a delta patch per updater artifact from the base release plus a `deltas.json` delta manifest; the desktop app applies the matching patch to its patch base, verifies the result, and installs it; every miss falls back to the full download.
- Why: every in-app update downloaded the whole updater artifact, even when only the app binary changed.
- Port of pureplayer `4f2e237` through the fixed purerequest and purequery STACK-F3 ports, with their later fixes folded in.
- Mobile (Android/iOS) builds contain no patch path; the updater backend stays desktop-only.
- No UI change: pureui `UpdaterProvider` / `UpdateChecker` / `UpdatesSection` and the puredeck toast sink keep their contracts.

### Artifact sizes (`v0.1.0`, 2026-12-03)

| Platform key(s) in `latest.json` | Updater artifact | Bytes |
| --- | --- | --- |
| `windows-x86_64-nsis` | `puredeck_0.1.0_x64-setup.exe` | 4,105,825 (4.1 MB) |
| `windows-x86_64`, `windows-x86_64-msi` | `puredeck_0.1.0_x64_en-US.msi` | 6,000,640 (6.0 MB) |
| `linux-x86_64`, `linux-x86_64-appimage` | `puredeck_0.1.0_amd64.AppImage` | 86,694,392 (86.7 MB) |
| `linux-x86_64-deb` | `puredeck_0.1.0_amd64.deb` | 7,747,378 (7.7 MB) |
| `linux-x86_64-rpm` | `puredeck-0.1.0-1.x86_64.rpm` | 7,747,047 (7.7 MB) |
| `darwin-{aarch64,x86_64}` (+ `-app`) | `puredeck_universal.app.tar.gz` | 12,399,526 (12.4 MB) |

- Not an updater artifact: `puredeck_0.1.0_universal.dmg` 12,151,257.
- Expected saving: largest on the AppImage (squashfs keeps unchanged WebKitGTK blocks byte-equal); small on NSIS/MSI/deb/rpm/tarball, where one compressed stream holds the changed binary. Patch sizes are measured by TC-022.

## Acceptance Criteria

- AC-001: Given a `Release` run for tag N and a base release B with a `latest.json`, the workflow uploads to the (draft) release N one delta patch for each distinct artifact URL in N's `latest.json` whose platform key also exists in B's `latest.json`, plus one `deltas.json`; the base of each patch is the artifact B's `latest.json` lists for the same platform key. This also runs when one platform build job failed, for the artifacts N's `latest.json` lists.
- AC-002: Given no base release exists, B has no `latest.json`, or no platform key is shared, the workflow uploads no `deltas.json` and no patch, and the build and draft release of N behave as today. A B whose asset list holds `latest.json` (today: `v0.1.0`, 14 assets) is never treated as lacking it: the job reads B's whole asset list before it matches `latest.json`.
- AC-003: `patchgen` writes patches that round-trip: for every entry, applying the patch file to the base artifact gives bytes whose sha256 equals the entry `artifact_sha256`, and the patch file sha256 equals the entry `sha256`; this holds for all six artifact kinds in the size table, including the versionless `puredeck_universal.app.tar.gz`, which is paired by platform key, not by file name.
- AC-004: Each `deltas.json` entry carries `from_version` (B), `to_version` (N), the new artifact file name, the platform keys it serves, the patch file name, `sha256` and `artifact_sha256`; `deltas.json` has a top-level `version` equal to N.
- AC-005: The app uses an entry only when `deltas.json` `version` equals the offered version, `from_version` equals the running version, and the entry artifact file name equals the file name of the URL the updater plugin resolved for this install; an MSI install never applies the NSIS patch and a `.deb` install never applies the AppImage patch.
- AC-006: Given a patch base tagged with the running version and a usable entry (AC-005), "Update now" (toast or Settings -> Updates) downloads the patch file, not the updater artifact, and writes one `info` line `update: delta from=<running> to=<offered> patch_bytes=<n> artifact_bytes=<n>`.
- AC-007: A patched artifact is installed only when the downloaded patch sha256 equals `sha256`, the patched bytes sha256 equals `artifact_sha256`, and the minisign signature that `latest.json` lists for the resolved artifact verifies the patched bytes against `plugins.updater.pubkey`; any failed check writes one `warn` line with the reason and the update continues with the full download.
- AC-008: Given no patch base, a patch base tagged with another version, `deltas.json` missing (HTTP 404), returning another HTTP error, for another version or not valid JSON, no usable entry, a patch download error, a patch download that receives no bytes for 60 s, or a patch apply error, the update completes through the full download (plugin signature check as today) and writes one line naming the reason (`info` for a miss, `warn` for an error); the user sees a failure (Settings -> Updates error state, `update: failed` line) only when the full download fails too.
- AC-009: The app keeps exactly one patch base in `<app_data_dir>/updates/` (`artifact.bin` plus a `version` file); before the installer runs it replaces the cache with the bytes it is about to install, tagged with the offered version; the `version` file is removed before `artifact.bin` is written, so an interrupted write leaves a miss, never a stale match; a cache write failure writes a `warn` line and the install still runs.
- AC-010: No UI change: `UpdaterProvider`, `UpdateChecker`, `UpdatesSection` and the puredeck toast sink keep their contracts and states (the toast still shows no installing/error toast); the progress percent comes from the bytes of whichever download runs (patch or full download), is a whole number clamped to 0..100, and is 0 while the total size is unknown (never `NaN`).
- AC-011: A second install request while one is in progress (startup toast and Settings -> Updates share one controller) is rejected with an "update already in progress" error and a `warn` line, and starts no second download and no second installer.
- AC-012: Without a Tauri host (dev browser, Vitest/jsdom) the noop update controller stays in use and no update command is invoked.
- AC-013: Android and iOS builds contain no patch path: the delta Rust module, its `#[tauri::command]`s, their `generate_handler!` entries and the crates only it needs (`qbsdiff` at least) compile for desktop targets only; on an Android/iOS Tauri host the frontend uses the noop update controller and invokes no update command. Desktop builds keep the patch path.
- AC-014: Every new `#[tauri::command]` and the frontend controller follow `CLAUDE.md` `## Logging (mandatory)`: `update: ` area prefix, whitespace-free `key=value` identifiers, entry (`install requested`), success (`install done`), outcome and each failure branch logged at the rule's level; lines carry versions, URLs, file names, byte counts and reasons, never signature or key text. Today's `update: check available=true version=<v>`, `update: check available=false`, `update: check failed`, `update: update now`, `update: installing` and `update: failed` lines keep appearing, once per action.
- AC-015: `README.md` updater paragraph (lines 13-16) gains the fact that CI publishes patches and `deltas.json`, the app falls back to the full download, and the first delta comes on the second in-app update; `docs/learnings.md` gains the gotchas that `Update.target` is `{os}-{arch}` for every installer kind and that v2 updater artifacts keep their installer names (versionless macOS tarball); `docs/glossary.md` gains the six terms of Glossary additions.

## User Test Cases

- TC-001 (happy path, patchgen): two fixture release dirs, each with a `latest.json` listing NSIS, MSI, AppImage, deb, rpm and `puredeck_universal.app.tar.gz` URLs (the 11 keys of `v0.1.0`) and small fake artifacts -> `patchgen` writes 6 patches and a `deltas.json` with `version` = new, one entry per distinct artifact, platform keys `darwin-aarch64`, `darwin-x86_64`, `darwin-aarch64-app`, `darwin-x86_64-app` on the tarball entry, `windows-x86_64` and `windows-x86_64-msi` on the MSI entry. Maps to: AC-001, AC-004
- TC-002 (round trip): for each entry of TC-001, apply the patch to the old fixture -> sha256 equals `artifact_sha256` and equals the new fixture sha256; patch file sha256 equals `sha256`. Maps to: AC-003
- TC-003 (edge, patchgen): new `latest.json` has a platform key absent from the old one (`linux-x86_64-rpm`) -> no entry for it, the other 5 still written. Maps to: AC-001
- TC-004 (edge, patchgen): old dir has no `latest.json` -> exit 0, no `deltas.json`, no patch written. Maps to: AC-002
- TC-005 (CI review): `release.yml` -> the `deltas` job `needs: build` with `if: ${{ !cancelled() }}`, picks B with `gh` as the newest release that is neither draft nor prerelease and not N, stores B's full asset-name list before it matches `latest.json` (no `gh ... | grep -q` pipe under `pipefail`), downloads N's assets from the draft, and skips download, `patchgen` and upload when B is empty or B has no `latest.json`; the `build` job is unchanged. Maps to: AC-001, AC-002
- TC-006 (match): manifest `version` 0.1.2, entry `from_version` 0.1.1, artifact `puredeck_0.1.2_x64_en-US.msi`; resolved URL ends in `puredeck_0.1.2_x64-setup.exe` -> no entry selected; resolved URL ends in `_x64_en-US.msi` -> entry selected. Maps to: AC-005
- TC-007 (match edge): running 0.1.0, entry `from_version` 0.1.1 -> no entry; manifest `version` 0.1.3 while 0.1.2 is offered -> no entry. Maps to: AC-005, AC-008
- TC-008 (happy path, Rust): fake HTTP server serves `deltas.json` and a patch, cache holds the 0.1.1 fixture tagged 0.1.1, signature made with a test minisign key -> result bytes equal the new fixture, the full-download path is not called, one `update: delta` line with both byte counts. Maps to: AC-006, AC-014
- TC-009 (security): same as TC-008 but the patch is altered by one byte -> `warn` with `sha256` reason, full download used; patch valid but `artifact_sha256` altered -> `warn`, full download; hashes valid but signature from another key -> `warn` with signature reason, full download. Maps to: AC-007
- TC-010 (fallback): cases empty cache, cache tagged 0.1.0 while 0.1.1 runs, `deltas.json` 404, `deltas.json` 500, `deltas.json` = `not json`, `deltas.json` for another version, no entry for the resolved file name, patch URL 500, patch that does not apply -> each ends in the full download and writes exactly one reason line at the level in AC-008. Maps to: AC-008
- TC-011 (stall): fake server sends response headers for the patch, then no bytes -> after the read timeout the full download runs and one `warn` line names the reason. Maps to: AC-008
- TC-012 (full download fails after a miss): miss, then the full-download seam rejects -> the error reaches the caller and is logged. Maps to: AC-008
- TC-013 (cache): store 0.1.1 then 0.1.2 -> base for 0.1.2 returns the new bytes, base for 0.1.1 is a miss; `version` file present but `artifact.bin` missing -> miss; `artifact.bin` present but `version` missing -> miss; the install seam receives the bytes after the cache holds them tagged with the offered version. Maps to: AC-009
- TC-014 (cache failure): cache dir not writable -> `warn` line and install still called with the bytes. Maps to: AC-009
- TC-015 (progress): controller test with a fake progress stream `{downloaded: 50, total: 200}`, `{downloaded: 250, total: 200}`, `{downloaded: 10, total: null}` -> `onProgress` gets 25, 100, 0; the progress listener is removed after install resolves and after it rejects. Maps to: AC-010
- TC-016 (toast states): existing `tests/update-toast-sink.test.tsx` and `tests/settings-updates-section.test.tsx` pass unchanged; a delta install shows the same progress label flow as a full download. Maps to: AC-010
- TC-017 (concurrency): call install twice without awaiting -> the second rejects with "update already in progress", one `warn` line, the fake download runs once. Maps to: AC-011
- TC-018 (no host): the env controller factory without `__TAURI_INTERNALS__` -> noop controller, mocked `invoke` never called with an update command. Maps to: AC-012
- TC-019 (mobile host): the env controller factory on a Tauri host that reports Android, then iOS -> noop controller, mocked `invoke` never called with an update command; on Windows -> the delta controller. Maps to: AC-013
- TC-020 (mobile build review): `src-tauri/Cargo.toml` lists the delta-only crates under a desktop-only target table; the delta module and its handler entries carry a desktop-only `cfg`; `cargo tree --target aarch64-linux-android -e normal` and `cargo tree --target aarch64-apple-ios -e normal` (dependency resolution only, no NDK/Xcode needed) list no `qbsdiff`, while `cargo tree` for the host lists it. Maps to: AC-013
- TC-021 (logging): grep the new Rust and TS update code -> every line starts with `update: `, uses `key=value`, and no line formats `signature` or `pubkey`; an install run logs `install requested` and `install done`; a check, an update-now click, an install and a failing install each write the today lines of AC-014 exactly once; `tests/logging-rule-doc.test.ts` still passes. Maps to: AC-014
- TC-022 (manual, release): run `Release` for R1 -> the draft R1 holds one patch per artifact plus `deltas.json` with `from_version` 0.1.0 (B = `v0.1.0` has `latest.json`); copy patch and artifact byte counts from the job log into this file. Maps to: AC-001, AC-002
- TC-023 (manual, native Windows): install R1 from the NSIS installer, update in-app to R2 (full download, cache seeded), then to R3 -> the log file shows `update: delta` with `patch_bytes` below `artifact_bytes` and the app runs R3; delete `<app_data_dir>/updates/` before the step to R3 -> full download and the app runs R3. Maps to: AC-006, AC-008, AC-009
- TC-024 (manual, race): publish N before its `deltas` job uploads, then "Check for updates" -> full download, `info` line with the 404 reason, no error state. Maps to: AC-008
- TC-025 (doc): read `README.md`, `docs/learnings.md` and `docs/glossary.md` -> the paragraph, the two gotchas and the six terms of AC-015 are present. Maps to: AC-015

## Data Model

- `deltas.json` (release asset): `{ "version": "<N>", "patches": [ { "from_version", "to_version", "artifact", "platforms": ["<key>", ...], "patch", "sha256", "artifact_sha256" } ] }`; `artifact` is the last URL path segment of the new artifact, `patch` is `<artifact>.from-<B>.patch`, `platforms` is sorted.
- Patch base: `<app_data_dir>/updates/artifact.bin` plus a `version` file; one copy only.
- Event `update-progress`: `{ downloaded: number, total: number | null }`.

## Edge Cases

- `deltas.json` absent between publish and upload (TC-024) is an `info` miss
- one new artifact whose keys map to different base files gets the base of its first sorted key and only the keys that agree
- GitHub asset redirects are followed by `reqwest` by default
- on fallback after a partial patch download the percent restarts at 0
- a check during an install is allowed (only install is guarded)
- `TAURI_ENV_PLATFORM` unset on a Tauri host -> delta controller (desktop never loses updates).

## Dependencies

- `qbsdiff` 1 and `minisign-verify` 0.2 in a desktop-only target table; existing `reqwest` 0.12, `sha2`, `base64`, `tauri-plugin-updater` 2.10.1.
- Dev: `wiremock` 0.6, `tempfile` 3, `tokio` 1.
- CI: `gh` on `ubuntu-latest` with `contents: write`; the `TAURI_SIGNING_PRIVATE_KEY` secret that makes `tauri-action` write `latest.json`.
