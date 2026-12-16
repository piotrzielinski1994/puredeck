# puredeck

Briefing for Claude Code. Read [README.md](README.md) first - setup, commands, repo layout. This file lists conventions and the non-obvious bits not visible from reading individual files.

## Shell: this is a Windows checkout

Check where the repo lives before running anything. A path under `/mnt/c/...` (plus `$OS_TYPE=windows`) means the toolchain - Node, npm, cargo, tauri - is the Windows one. Run every command except `git` through PowerShell, never WSL bash: WSL tools on `/mnt/c` cross the slow WSL-Windows filesystem bridge. Single-quote the `-Command` text (in double quotes bash expands `$env` to nothing); `powershell.exe` starts in the current repo dir:

```bash
powershell.exe -NoProfile -Command '$env:PATH="$env:LOCALAPPDATA\mise\shims;"+$env:PATH; npm run tauri:fast'
```

Node, npm and cargo come from mise on Windows - a bare `powershell.exe` has no PATH entry for them, hence the prepend.
A build started from WSL produces a Linux binary (`src-tauri/target/release/puredeck`, own settings dir under `~/.local/share/...`) - a different app the user does not run, so it never verifies their UI.

## Rebuild after every change

After any code change, run the build with the PowerShell command above, so the user can launch the real `.exe`. Do not call the work done before the build passes.

## Platform targets (mobile is a first-class target)

puredeck must be usable on mobile - **especially Android** - not just desktop. Tauri 2 supports mobile targets, so treat phone/tablet as a shipping platform, not an afterthought:

- **Responsive by default.** Every layout must degrade gracefully to a narrow, touch-first viewport. The requi-style resizable sidebar-beside-content shell assumes a wide screen and a pointer; on a phone it must collapse to a single-column, stack/drawer, or tab-switched layout. Never ship a screen that only works at desktop widths.
- **Touch-first interaction.** Hit targets must be finger-sized; do not rely on hover, right-click, or a physical keyboard for any core action. Every keyboard shortcut needs an on-screen affordance (button/menu) that reaches the same action, since a phone has no `Mod+K`.
- **No desktop-only assumptions.** Features that lean on the filesystem (e.g. the `collections/` directory, hand-editing JSON), a menu bar, window chrome, or multi-window must have a mobile-viable path or degrade cleanly. Check the Android/iOS story before wiring a desktop-only API.
- When building or reviewing any UI, verify it works at a phone breakpoint (~360-400px wide) with touch, not only in the desktop webview.
- **Browser default guards**: `installBrowserDefaultGuards(window)` from `@pziel/pureui` is mounted once in [src/app/providers.tsx](src/app/providers.tsx). It calls `preventDefault` (never `stopPropagation`) on `contextmenu` and on the reserved Cmd/Ctrl slice (`r = + - _ 0 f g p s u`), so the webview never reloads/zooms/prints/saves/view-sources or opens native find, while app hotkeys on a reserved combo (`Mod+S`) keep firing.

## Communication

- Keep replies short and to the point. No filler, no pleasantries, no recap of what the user just said.
- Status updates fit in one or two sentences.

## Running the app

- Always shut the app down when finished - never leave it running in the background.
- `TaskStop` (or killing `npm start`) only stops the `npm`/`tauri dev`/`vite` node procs; the spawned native `target/debug/puredeck` window keeps running detached. Kill all: `pkill -f "target/debug/puredeck"` AND `pkill -f "node_modules/.bin/tauri"` AND `pkill -f "puredeck/node_modules/.bin/vite"`, then confirm with `pgrep -fl "tauri dev|target/debug/puredeck"`.

## Logging (mandatory)

- Every new or extended user action (button, shortcut, palette entry, menu item, drop, dialog choice, touch control) writes one line in the same change, through `log` / `logError` / `logOutcome` from `@/lib/logging/log`. Put the line in the action function all triggers share, never per trigger. Never import `createAppLog` or a pureui log sink factory outside `src/lib/logging/`, and never `console.error` in `src/lib/`.
- Levels: `debug` (high-frequency or persistence records), `info` (action ran, cancel), `warn` (rejected input, degraded outcome), `error` (failure). A user cancel is `info` with the verb `cancelled` (`transfer: import cancelled`, `deck: delete cancelled deck=<id>`), never `error`.
- Line shape: `<area>: <verb> key=value ...`. Identify things by id (`deck=<id>`, `card=<id>`, `tab=<id>`). Area prefixes: `tabs:`, `deck:`, `card:`, `study:`, `transfer:`, `layout:`, `palette:`, `settings:`, `shortcuts:`, `google:`, `update:`, `app:`.
- A persist-backed action logs after the write settles (`logOutcome`), so a failed write emits only the `error` line.
- Every `#[tauri::command]` (except `log_message`) logs its success and each failure branch with `log::` macros. `debug` reaches the file only for `puredeck_lib` (frontend lines arrive through `log_message`, so they count); other crates stay at `info`.
- Logging setup (per-launch `puredeck-<YYYYMMDDHHMMSS>.log`, targets, levels) lives in the shared `pure-logging` crate (pureui repo, tag `pure-logging-v0.2.0`, a git dependency like `pure-delta-update`); `src-tauri/src/logging.rs` keeps only the `LogConfig` const and the thin `init` / `log_message` / `read_launch_log` wrappers (the last feeds the Logs panel the launch log history through `createLogStreamForEnv`).
- High-frequency input (panel drag, Logs search keystrokes, theme editor keystrokes, tab drag-move) logs nothing per event; only the committed result logs.
- Never log card front/back text, OAuth codes, access tokens or refresh tokens. A deck name appears only in the `deck: create` and `deck: rename` lines.

## On-disk state

All app state is JSON under the OS app-data dir (see README for the file list). Details to respect
when touching persistence:

- `settings.json` - panel layout, sidebar-collapsed, window fullscreen (restored on launch), open tabs, theme mode + per-mode color
  overrides (sparse: only tokens differing from the built-in default; customized in Settings >
  Theme), `sessionSize` (cards per study session, 1 to 999, default 10; Settings > Study; a
  session that ends with cards still due offers Next session), the optional `collectionPath` (custom deck folder; unset = default app-data
  `collections/`), and the optional `googleAccount` (`{ email }`; the display cache for a connected
  Google Drive account - the OAuth refresh token is never stored here, only in the OS keychain).
- `keymap.json` - `actionId -> hotkey[]` overrides; an action can hold several bindings, an empty
  list disables it, a missing entry falls back to the registry default. Rebind/add/remove/reset in
  Settings > Shortcuts.
- `collections/<deck-slug>.json` - one JSON file per deck (id, name, cards). Read on launch;
  hand-editable. Any empty deck folder is seeded with one demo deck on first load. On desktop the
  deck folder is configurable in Settings > Storage (any path); picking a folder reloads decks in
  place and the choice survives restarts. Cards are editable in-app (add / edit / delete); each
  change rewrites the deck's file. Whole decks are also managed in-app (create / rename / delete,
  with a confirm dialog); deleting removes the deck's file.
- `review-state.json` - per-card SRS scheduling state (FSRS-6: stability, difficulty, due, state,
  reps, lapses), keyed by card id, kept separate from deck content. Study grades
  (Again/Hard/Good/Easy) reschedule the card via the `ts-fsrs` library; the study session shows
  only due cards, one card per mirror pair.
- `review-log.json` - append-only review history (one entry per grade), the training input for a
  future FSRS optimizer / stats.

## Learning from conversation

If during a session you learn something project-specific that future-you would otherwise have to re-derive - a non-obvious convention the user prefers, a constraint that bit us, a gotcha worth recording - append it to [docs/learnings.md](docs/learnings.md). Examples: formatting rules the user repeated, gotchas that broke a hook/CI, naming conventions enforced via review.

For architectural trade-offs (significant, costly-to-reverse, or contested choices) use [docs/adr.md](docs/adr.md) instead - that's a separate log.

Don't add: one-off task context, debugging notes, things obvious from the code itself, or anything that would fit better in [README.md](README.md). Don't ask permission for small additions - just keep the file tight and the diff visible in the next commit.

## Features

- Each feature lives in its own folder: `docs/features/<timestamp>-<slug>/`.
  - `<timestamp>` = `YYYYMMDDHHMMSS` (creation time). `<slug>` = short kebab-case name.
  - Example: `docs/features/20260717015300-bootstrap/`.
- Every feature folder holds two files:
  - `spec.md` - what + why. Follows the spec template structure (overview, acceptance criteria, user test cases, data model, edge cases, dependencies).
  - `plan.md` - how. Follows the plan template structure (task breakdown, execution order, file changes, acceptance verification).
- Adding a new feature:
  1. Create the folder with current timestamp + slug.
  2. Write `spec.md` first. Get it approved before planning.
  3. Write `plan.md` from the approved spec.
  4. Log any significant choices made while specing to [docs/adr.md](docs/adr.md).
- Branch naming: when working on a feature (not a quick fix), the branch name must match the feature's folder name under `docs/features/` exactly (e.g. folder `20260618223203-layout` -> branch `20260618223203-layout`). Quick fixes are exempt.

## Architectural Decisions

- Log only significant, costly-to-reverse or contested decisions to [docs/adr.md](docs/adr.md).
- Significant = changes architecture/data model, hard to undo later, or had real alternatives debated. NOT routine config (script aliases, package manager, default lib options).

## Before committing

- After every code change, rebuild the app with `npm run tauri:fast` (release, no bundle) - passing tests is not enough. On WSL2 run it, and every other `npm`/`npx`/`cargo` command, through `powershell.exe` on Windows, never in WSL: a WSL run puts Linux binaries in `node_modules` and breaks the Windows tree.
- Check whether the change makes README.md or CLAUDE.md drift:
  - New script / removed dependency / renamed module -> update README.
  - New convention or gotcha that future-you would miss -> add to CLAUDE.md (or docs/learnings.md).
  - Removed feature or file referenced in either doc -> remove the reference.
- No duplicates between README.md and CLAUDE.md. Each fact lives in exactly one place:
  - README.md = human onboarding: what the app is, install/run steps, commands, repo layout, a short data-location summary. No agent-facing internals.
  - CLAUDE.md = working rules for an agent editing this repo: conventions, gotchas, architecture/format internals, "how to add a feature", invariants.
  - If a fact would fit both, put it in CLAUDE.md and link from README only if a human reader needs the pointer.
- If neither doc needs to change, say so explicitly in the pre-commit summary so it's a deliberate decision, not an oversight.

## TDD

Write code red-green-refactor:

1. Red - add a failing test that pins the behaviour you want. Run the relevant suite and confirm it fails for the right reason (not a typo, not a missing import).
2. Green - write the smallest production change that makes it pass. No speculative branches, no helper extraction yet.
3. Refactor - once green, clean up names, extract duplication, tighten types. Tests stay green throughout.

Two test layers, pick the one that owns the behaviour:
- Frontend (React/TS) -> `npm test` (Vitest).
- Rust backend / Tauri commands -> `cargo test` in `src-tauri/`.

Don't skip red. A test that's never seen failing is a test you can't trust. Don't refactor on red - get to green first, then improve.
