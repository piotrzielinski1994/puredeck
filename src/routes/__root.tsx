import {
  CommandPalette,
  createAppVersionGetter,
  createNoopWindowController,
  Toaster,
  UpdateChecker,
  UpdaterProvider,
  useActionHotkeys,
  useWindowController,
  type WindowController,
  WindowControllerProvider,
  WindowFullscreenSync,
} from "@pziel/pureui";
import { createRootRoute, Outlet } from "@tanstack/react-router";
import { getVersion } from "@tauri-apps/api/app";
import { isTauri } from "@tauri-apps/api/core";
import { useState } from "react";
import { useCollectionFolder } from "@/components/settings/use-collection-folder";
import { DeleteDeckDialog } from "@/components/workspace/delete-deck-dialog";
import { useCollectionTransfer } from "@/components/workspace/use-collection-transfer";
import {
  useLogLines,
  useWorkspace,
  WorkspaceProvider,
} from "@/components/workspace/workspace-context";
import { demoFiles, demoSettings } from "@/lib/collection/demo-seed";
import { log } from "@/lib/logging/log";
import { createLogStreamForEnv } from "@/lib/logging/log-stream-for-env";
import { PaletteProvider, usePalette } from "@/lib/palette/palette-context";
import { isDevBrowser } from "@/lib/runtime/environment";
import { createInMemorySettingsStore } from "@/lib/settings/in-memory-store";
import { SettingsProvider, useSettings } from "@/lib/settings/settings-context";
import { createSettingsStore } from "@/lib/settings/store-factory";
import {
  SHORTCUT_ACTIONS,
  type ShortcutAction,
  type ShortcutActionId,
} from "@/lib/shortcuts/registry";
import { useEffectiveShortcuts } from "@/lib/shortcuts/use-effective-shortcuts";
import { ThemeProvider, useThemeToggle } from "@/lib/theme/theme-context";
import { createUpdateControllerForEnv } from "@/lib/updater/update-controller-for-env";
import { updateToastSink } from "@/lib/updater/update-toast-sink";
import { toggleFullscreen } from "@/lib/window/toggle-fullscreen";
import { createWindowController } from "@/lib/window/window-controller";
import { createInMemoryCollectionStore } from "@/lib/workspace/in-memory-collection";

type PaletteActionId = Exclude<ShortcutActionId, "open-command-palette">;

const PALETTE_ACTIONS = SHORTCUT_ACTIONS.filter(
  (action): action is ShortcutAction & { id: PaletteActionId } =>
    action.id !== "open-command-palette",
);

function ShellPalette() {
  const {
    decks,
    selectedDeckId,
    openDeck,
    openStudy,
    openSettings,
    createDeck,
    beginRename,
    requestDeleteDeck,
    saveActiveDeck,
    closeActiveTab,
  } = useWorkspace();
  const { clearLogLines } = useLogLines();
  const { exportToFile, importFromFile } = useCollectionTransfer();
  const { chooseFolder, resetFolder } = useCollectionFolder();
  const {
    isOpen: isPaletteOpen,
    setOpen: setIsPaletteOpen,
    runAction,
  } = usePalette();
  const { saveLogsPanelOpen, saveSidebarCollapsed, settings } = useSettings();
  const windowController = useWindowController();
  const toggleTheme = useThemeToggle();
  const effective = useEffectiveShortcuts();

  const onSelectedDeck =
    (verb: string, run: (deckId: string) => void) => (): void => {
      if (selectedDeckId === null) {
        log.info(`deck: ${verb} skipped reason=no-deck`);
        return;
      }
      run(selectedDeckId);
    };

  const runs: Record<PaletteActionId, () => void> = {
    "open-settings": openSettings,
    "flip-card": () => runAction("flip-card"),
    "toggle-sidebar": () => saveSidebarCollapsed(!settings.sidebarCollapsed),
    "panel-expand": () => runAction("panel-expand"),
    "panel-shrink": () => runAction("panel-shrink"),
    "save-active-deck": saveActiveDeck,
    "toggle-logs-panel": () => saveLogsPanelOpen(!settings.logsPanelOpen),
    "toggle-fullscreen": () => void toggleFullscreen(windowController),
    "toggle-theme": toggleTheme,
    "new-deck": () => void createDeck(),
    "rename-deck": onSelectedDeck("rename", beginRename),
    "delete-deck": onSelectedDeck("delete", requestDeleteDeck),
    "study-deck": onSelectedDeck("study", openStudy),
    "close-tab": closeActiveTab,
    "grade-again": () => runAction("grade-again"),
    "grade-hard": () => runAction("grade-hard"),
    "grade-good": () => runAction("grade-good"),
    "grade-easy": () => runAction("grade-easy"),
    "next-study-session": () => runAction("next-study-session"),
    "export-collection": () => void exportToFile(),
    "import-collection": () => void importFromFile(),
    "clear-logs": clearLogLines,
    "choose-collection-folder": () => void chooseFolder(),
    "reset-collection-folder": resetFolder,
    "connect-google-drive": () => runAction("connect-google-drive"),
    "disconnect-google-drive": () => runAction("disconnect-google-drive"),
  };

  useActionHotkeys(
    {
      "open-command-palette": () => setIsPaletteOpen(!isPaletteOpen),
      "open-settings": runs["open-settings"],
      "toggle-logs-panel": runs["toggle-logs-panel"],
      "toggle-fullscreen": runs["toggle-fullscreen"],
      "toggle-theme": runs["toggle-theme"],
      "new-deck": runs["new-deck"],
      "study-deck": runs["study-deck"],
      "close-tab": runs["close-tab"],
      "export-collection": runs["export-collection"],
      "import-collection": runs["import-collection"],
      "clear-logs": runs["clear-logs"],
      "choose-collection-folder": runs["choose-collection-folder"],
      "reset-collection-folder": runs["reset-collection-folder"],
    },
    effective,
    { preventDefault: true },
  );

  useActionHotkeys(
    {
      "rename-deck": runs["rename-deck"],
      "delete-deck": runs["delete-deck"],
    },
    effective,
    { preventDefault: true, ignoreInputs: true },
  );

  const deckCommands = decks.map((deck) => ({
    key: `open-deck-${deck.id}`,
    name: `Open deck: ${deck.name}`,
    run: () => openDeck(deck.id),
  }));

  return (
    <CommandPalette
      open={isPaletteOpen}
      onOpenChange={setIsPaletteOpen}
      commands={[
        ...PALETTE_ACTIONS.map((action) => ({
          key: action.id,
          name: action.name,
          binding: effective[action.id][0] ?? "",
          run: runs[action.id],
        })),
        ...decks.map((deck) => ({
          key: `study-${deck.id}`,
          name: `Study: ${deck.name}`,
          run: () => openStudy(deck.id),
        })),
        ...deckCommands,
        ...decks.map((deck) => ({
          key: `delete-deck-${deck.id}`,
          name: `Delete deck: ${deck.name}`,
          run: () => requestDeleteDeck(deck.id),
        })),
      ].map((command) => ({
        ...command,
        run: () => {
          log.info(`palette: run command=${command.key}`);
          command.run();
        },
      }))}
    />
  );
}

const getAppVersion = createAppVersionGetter({ isTauri, getVersion });

function createWindowControllerForEnv() {
  return isTauri() ? createWindowController() : createNoopWindowController();
}

function WindowFullscreenSettingsSync({
  controller,
}: {
  controller: WindowController;
}) {
  const { settings, saveWindowFullscreen } = useSettings();
  return (
    <WindowFullscreenSync
      controller={controller}
      saved={settings.windowFullscreen}
      onSave={saveWindowFullscreen}
    />
  );
}

function RootLayout() {
  const [store] = useState(() =>
    isDevBrowser()
      ? createInMemorySettingsStore(demoSettings())
      : createSettingsStore(),
  );
  const [updateController] = useState(createUpdateControllerForEnv);
  const [windowController] = useState(createWindowControllerForEnv);
  const [logStream] = useState(createLogStreamForEnv);
  const [collectionStore] = useState(() =>
    isDevBrowser() ? createInMemoryCollectionStore(demoFiles()) : undefined,
  );

  return (
    <SettingsProvider store={store}>
      <WindowFullscreenSettingsSync controller={windowController} />
      <WindowControllerProvider controller={windowController}>
        <ThemeProvider>
          <PaletteProvider>
            <UpdaterProvider
              controller={updateController}
              getVersion={getAppVersion}
            >
              <WorkspaceProvider logStream={logStream} store={collectionStore}>
                <div className="relative h-screen pt-[env(safe-area-inset-top)] before:absolute before:inset-x-0 before:top-0 before:h-[env(safe-area-inset-top)] before:bg-muted/30 pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]">
                  <Outlet />
                </div>
                <ShellPalette />
                <DeleteDeckDialog />
              </WorkspaceProvider>
              <UpdateChecker
                controller={updateController}
                sink={updateToastSink}
              />
            </UpdaterProvider>
            <Toaster />
          </PaletteProvider>
        </ThemeProvider>
      </WindowControllerProvider>
    </SettingsProvider>
  );
}

export const rootRoute = createRootRoute({
  component: RootLayout,
});
