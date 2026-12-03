# STACK-F3 - Plan: Delta updates via bsdiff patch

Derived from [spec.md](spec.md). Port of the purequery STACK-F3 code.

Coverage threshold: none (no threshold enforced in `vitest.config.ts`).

## Design gate verdict

- DDD - N/A: update plumbing, no domain model or invariant.
- Archetypes - N/A: the manifest is a lookup table.
- Codebase design - applies: `obtain_artifact` is the deep module (manifest fetch, entry pick, patch, hashes, signature and fallback behind one call) with injected `client`, `full`, `progress` and `install` seams, because `tauri_plugin_updater::Update` cannot be built in tests.

## Approach

- Rust commands own check, delta, verify, cache and install; the frontend adapts the two commands `update_check` / `update_install` and the `update-progress` event to the unchanged pureui `UpdateController` port.
- The delta controller writes the `update: check ...` lines itself (pureui `createUpdateController` percent math cannot meet TC-015); the toast sink keeps `update now` / `installing` / `failed`; Rust uses `lookup`, `install requested/offer/done/error`, `delta`, `full download`, `installer run`.
- Delta HTTP client on the existing `reqwest` 0.12 with a 60 s read timeout.
- Desktop-only: `#[cfg(desktop)]` on `mod delta_update` and its two `generate_handler!` entries; `qbsdiff` + `minisign-verify` in a `cfg(not(any(target_os = "android", target_os = "ios")))` table; the frontend picks the noop controller when the build-time `TAURI_ENV_PLATFORM` (Vite `envPrefix`) matches `/android|ios/`.
- Manifest and patch URLs are siblings of the resolved artifact URL, so they always belong to the offered release.

## File Structure

| File | Create/Modify | Responsibility |
| ---- | ------------- | -------------- |
| `src-tauri/patchgen/` | Create | Standalone CI tool crate: pair artifacts by `latest.json` platform key, write patches + `deltas.json` |
| `.github/workflows/release.yml` | Modify | `deltas` job: `needs: build`, `if: ${{ !cancelled() }}`, base = newest published non-prerelease release, upload into the draft |
| `src-tauri/Cargo.toml` | Modify | Desktop-only target table; dev-dependencies |
| `src-tauri/src/delta_update.rs` | Create | Manifest, entry pick, patch base cache, verify, `obtain_artifact`, `cache_then_install`, two commands |
| `src-tauri/src/lib.rs` | Modify | `#[cfg(desktop)]` module and handler entries |
| `src-tauri/test-fixtures/delta/` | Create | Fake artifacts, public test keys and signatures |
| `src/lib/updater/delta-controller.ts` | Create | `UpdateController` over the commands; `percentOf`; in-progress guard; check lines |
| `src/lib/updater/update-controller-for-env.ts` | Create | Noop without a Tauri host or on mobile, else delta controller |
| `src/routes/__root.tsx` | Modify | Use the factory; drop `loggedCheck` and the JS plugin `check` |
| `vite.config.ts`, `src/vite-env.d.ts` | Modify | `envPrefix` + `TAURI_ENV_PLATFORM` type |
| `tests/delta-*.test.ts(x)`, `tests/update-controller-for-env.test.ts` | Create | Vitest TCs |

## Execution Order

1. patchgen + `deltas` job (AC-001..AC-004).
2. Delta primitives and runtime, desktop-only (AC-005..AC-009, AC-013, AC-014).
3. Frontend controller and wiring (AC-010..AC-014).
4. Docs (AC-015).

## Acceptance Verification

- `cargo test` in `src-tauri` and `src-tauri/patchgen`; `npm test`; `npm run lint`; `npm run typecheck`; `npm run tauri:fast`.
- TC-020: `cargo tree --target aarch64-linux-android -e normal` and `--target aarch64-apple-ios` list no `qbsdiff`; the host tree lists it.
- TC-022..TC-024 are manual after the first releases with this feature.
