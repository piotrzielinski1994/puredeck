import {
  CommandPalette,
  createAppVersionGetter,
  createNoopLogStream,
  createNoopWindowController,
  createPluginLogStream,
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
import { attachLogger } from "@tauri-apps/plugin-log";
import { useState } from "react";
import { DeleteDeckDialog } from "@/components/workspace/delete-deck-dialog";
import {
  useWorkspace,
  WorkspaceProvider,
} from "@/components/workspace/workspace-context";
import { demoFiles, demoSettings } from "@/lib/collection/demo-seed";
import { log } from "@/lib/logging/log";
import { PaletteProvider, usePalette } from "@/lib/palette/palette-context";
import { isDevBrowser } from "@/lib/runtime/environment";
import { createInMemorySettingsStore } from "@/lib/settings/in-memory-store";
import { SettingsProvider, useSettings } from "@/lib/settings/settings-context";
import { createSettingsStore } from "@/lib/settings/store-factory";
import { useEffectiveShortcuts } from "@/lib/shortcuts/use-effective-shortcuts";
import { ThemeProvider, useThemeToggle } from "@/lib/theme/theme-context";
import { createUpdateControllerForEnv } from "@/lib/updater/update-controller-for-env";
import { updateToastSink } from "@/lib/updater/update-toast-sink";
import { toggleFullscreen } from "@/lib/window/toggle-fullscreen";
import { createWindowController } from "@/lib/window/window-controller";
import { createInMemoryCollectionStore } from "@/lib/workspace/in-memory-collection";

function ShellPalette() {
  const {
    decks,
    openDeck,
    openStudy,
    openSettings,
    createDeck,
    requestDeleteDeck,
  } = useWorkspace();
  const { isOpen: isPaletteOpen, setOpen: setIsPaletteOpen } = usePalette();
  const { saveLogsPanelOpen, settings } = useSettings();
  const windowController = useWindowController();
  const toggleTheme = useThemeToggle();

  useActionHotkeys(
    {
      "open-command-palette": () => setIsPaletteOpen(!isPaletteOpen),
      "open-settings": openSettings,
      "toggle-logs-panel": () => saveLogsPanelOpen(!settings.logsPanelOpen),
      "toggle-fullscreen": () => void toggleFullscreen(windowController),
      "toggle-theme": toggleTheme,
    },
    useEffectiveShortcuts(),
    { preventDefault: true },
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
        { key: "new-deck", name: "New deck", run: () => createDeck() },
        { key: "open-settings", name: "Open settings", run: openSettings },
        {
          key: "toggle-logs-panel",
          name: "Toggle logs panel",
          run: () => saveLogsPanelOpen(!settings.logsPanelOpen),
        },
        {
          key: "toggle-fullscreen",
          name: "Toggle fullscreen",
          run: () => void toggleFullscreen(windowController),
        },
        { key: "toggle-theme", name: "Toggle theme", run: toggleTheme },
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
  const [logStream] = useState(() =>
    isTauri() ? createPluginLogStream(attachLogger) : createNoopLogStream(),
  );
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
