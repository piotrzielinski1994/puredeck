# Glossary

Ubiquitous-language terms for puredeck. One entry per domain concept: what it IS (not what it does), plus an `_Avoid_:` line listing aliases not to use. Domain terms only - not general programming concepts. `pz-implement` appends here as terms get sharpened.

## Terms

<!-- Format:
### Term
One-or-two-sentence definition of what it IS.
_Avoid_: alias1, alias2
-->

### Card
A single unit of study: a front (prompt) and a back (answer) that a learner reviews.
_Avoid_: note, item, flashcard (use "card").

### Deck
A named, ordered collection of cards that are studied together.
_Avoid_: collection, set, pack.

### Collection
The on-disk persistence root: a directory (`collections/`) holding one JSON file per deck (`<deck-slug>.json`). "Collection" names the *storage location for all decks*, never a single deck (that is a [[Deck]]).
_Avoid_: workspace, library, vault, folder (use "collection" for the decks directory).

### Slug
The filesystem-safe identifier derived from a deck name (lowercase, non-alphanumerics to `-`), used as the deck's on-disk file stem (`<slug>.json`) and de-duplicated within a collection.
_Avoid_: filename, key, path.

### Review state
The per-[[Card]] FSRS memory record the [[Scheduler]] keeps: stability, difficulty, due instant, card state (New/Learning/Review/Relearning), reps, and lapses. Persisted separately from card content, keyed by card id (Date fields as ISO strings). This is the `ts-fsrs` `Card` type.
_Avoid_: progress, srs data, ease/interval (SM-2 terms - FSRS uses stability/difficulty).

### Grade
The learner's self-rated recall on a reviewed [[Card]] - one of `Again`, `Hard`, `Good`, `Easy` - fed to the [[Scheduler]] to compute the next [[Review state]]. FSRS rating codes Again=1 / Hard=2 / Good=3 / Easy=4; `Again` is the only lapse.
_Avoid_: score, answer, difficulty (difficulty is an FSRS state variable, not the grade).

### Due
A [[Card]] is *due* when it has no [[Review state]] (new) or its stored due instant is at/before now, compared at datetime (sub-day) granularity. The study session studies only due cards.
_Avoid_: pending, ready, scheduled.

### Scheduler
The FSRS-6 engine (from the `ts-fsrs` library) that maps a [[Review state]] + a [[Grade]] + the current instant to the next review state and a [[Revlog]] entry. Owns all stability/difficulty/interval math; the repo wraps it behind a thin `fsrs.ts` seam with injected time.
_Avoid_: algorithm, planner, srs engine, SM-2.

### Revlog
The append-only review history: one entry per [[Grade]] (rating, prior state, stability/difficulty, elapsed/scheduled days, review instant), tagged with the [[Card]] id. Persisted separately (`review-log.json`); feeds future stats and FSRS parameter optimization, never the current scheduling decision.
_Avoid_: log, audit, history table.

### Data source
The active backend the [[Collection]] loads and saves decks through: exactly one of *Local folder* (an on-disk directory, the F7 path) or *Google Drive* (the [[Drive connection]]'s hidden app folder). Mutually exclusive - selecting one deactivates the other. Realized as which `CollectionStore` adapter is constructed.
_Avoid_: backend, provider, storage mode, sync target.

### Drive connection
The authenticated link between puredeck and one Google account, established by OAuth and represented by stored tokens. It is *connected* (valid tokens present) or *disconnected* (none); it is not a deck store itself - the Drive [[Data source]] uses it. Scoped to the hidden per-app Drive folder only (`drive.appdata`), never the user's visible files.
_Avoid_: login, session, account, sync, integration.

### User action
One run of a user-initiated operation (button, shortcut, palette entry, menu item, drop, dialog choice, touch control), or the backend command it triggers; the unit that gets exactly one log line.
_Avoid_: event, interaction, shortcut action (a `ShortcutActionId` is a bindable registry entry, not the run).

### Area prefix
The lower-case `<area>:` start of every log message (`deck:`, `study:`, ...) that groups lines in the Logs panel.
_Avoid_: tag, category, channel.

### Base release
The newest published release that is not a draft, not a prerelease and not the release being built; the version stable users run when the new release appears.
_Avoid_: previous release, old release, last release.

### Updater artifact
The file `latest.json` points at for one platform key (the installer itself in Tauri v2: `.exe`, `.msi`, `.AppImage`, `.deb`, `.rpm`, `.app.tar.gz`).
_Avoid_: bundle, package, installer (when the updater file is meant).

### Delta patch
A bsdiff patch that turns the [[Base release]] [[Updater artifact]] into the new release's artifact for the same platform key.
_Avoid_: diff, delta update, incremental update.

### Delta manifest
The `deltas.json` release asset that lists every [[Delta patch]] of a release with its versions, platform keys and hashes.
_Avoid_: patch index, delta list.

### Patch base
The cached [[Updater artifact]] of the running version (`<app_data_dir>/updates/`), the input a [[Delta patch]] applies to.
_Avoid_: cache, old bundle, base file.

### Full download
The pre-F3 update path: the updater plugin downloads the whole [[Updater artifact]]; every delta miss falls back to it.
_Avoid_: normal update, regular download, fallback (alone).

### Mirror
A [[Card]] in the same [[Deck]] whose front and back, after NFC normalization, trimming and lower-casing, equal another card's back and front. A mirror is a separate card with its own [[Review state]]; the model has no reverse link.
_Avoid_: reverse card, reversed card, inverse, twin, duplicate (a duplicate has the same direction).

### Study session
The queue of at most [[Session size]] [[Due]] cards of a [[Deck]], built when the study view mounts or when Next session is pressed, ending when the queue empties or the view unmounts (tab switch or close). A [[Mirror]] of a card graded in the open study view stays out until the view is opened again.
_Avoid_: lesson, round, review session (alone).

### Narrow viewport
A viewport narrower than 768 px, the `useIsMobile` breakpoint (`(max-width: 767px)`) and the Tailwind `md` boundary; the width class that gets the touch-first single-column layouts. Width-based, never a platform check.
_Avoid_: Android, mobile, phone (as layout conditions).

### Session size
The `sessionSize` setting: how many cards one [[Study session]] takes, a whole number from 1 to 999, default 10.
_Avoid_: daily limit, batch size, cards per day.
