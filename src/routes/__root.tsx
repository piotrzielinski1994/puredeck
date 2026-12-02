import {
  CommandPalette,
  createAppVersionGetter,
  createNoopUpdateController,
  createNoopWindowController,
  createUpdateController,
  UpdateChecker,
  UpdaterProvider,
  useActionHotkeys,
} from "@pziel/pureui";
import { createRootRoute, Outlet } from "@tanstack/react-router";
import { getVersion } from "@tauri-apps/api/app";
import { isTauri } from "@tauri-apps/api/core";
import { relaunch } from "@tauri-apps/plugin-process";
import { check } from "@tauri-apps/plugin-updater";
import { useState } from "react";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { DeleteDeckDialog } from "@/components/workspace/delete-deck-dialog";
import {
  useWorkspace,
  WorkspaceProvider,
} from "@/components/workspace/workspace-context";
import { demoFiles, demoSettings } from "@/lib/collection/demo-seed";
import { log, logError } from "@/lib/logging/log";
import {
  createNoopLogStream,
  createTauriLogStream,
} from "@/lib/logging/log-stream";
import { PaletteProvider, usePalette } from "@/lib/palette/palette-context";
import { isDevBrowser } from "@/lib/runtime/environment";
import { createInMemorySettingsStore } from "@/lib/settings/in-memory-store";
import { SettingsProvider, useSettings } from "@/lib/settings/settings-context";
import { createSettingsStore } from "@/lib/settings/store-factory";
import { useEffectiveShortcuts } from "@/lib/shortcuts/use-effective-shortcuts";
import { ThemeProvider } from "@/lib/theme/theme-context";
import { createPuredeckUpdateToastSink } from "@/lib/updater/update-toast-sink";
import { toggleFullscreen } from "@/lib/window/toggle-fullscreen";
import { createWindowController } from "@/lib/window/window-controller";
import {
  useWindowController,
  WindowControllerProvider,
} from "@/lib/window/window-controller-context";
import { WindowFullscreenSync } from "@/lib/window/window-fullscreen-sync";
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

  useActionHotkeys(
    {
      "open-command-palette": () => setIsPaletteOpen(!isPaletteOpen),
      "toggle-logs-panel": () => saveLogsPanelOpen(!settings.logsPanelOpen),
      "toggle-fullscreen": () => void toggleFullscreen(windowController),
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
        { key: "open-settings", name: "Open Settings", run: openSettings },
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

// The Tauri updater/process bindings are injected here because pureui declares
// no @tauri-apps dep; the dev-browser and jsdom (both non-Tauri) get the noop.
const loggedCheck: typeof check = async (...args) => {
  try {
    const update = await check(...args);
    log.info(
      update
        ? `update: check available=true version=${update.version}`
        : "update: check available=false",
    );
    return update;
  } catch (error) {
    logError("update: check failed", error);
    throw error;
  }
};

function createUpdateControllerForEnv() {
  return isTauri()
    ? createUpdateController({ check: loggedCheck, relaunch })
    : createNoopUpdateController();
}

const getAppVersion = createAppVersionGetter({ isTauri, getVersion });

function createWindowControllerForEnv() {
  return isTauri() ? createWindowController() : createNoopWindowController();
}

// Bridges the injected controller into the ToastProvider's `show`, so the
// startup checker drives puredeck's own toast presentation (the sink is the
// app-owned half of the DI seam; pureui owns the flow).
function UpdateCheckerBridge({
  controller,
}: {
  controller: ReturnType<typeof createUpdateControllerForEnv>;
}) {
  const { show } = useToast();
  const [sink] = useState(() => createPuredeckUpdateToastSink(show));
  return <UpdateChecker controller={controller} sink={sink} />;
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
    isTauri() ? createTauriLogStream() : createNoopLogStream(),
  );
  const [collectionStore] = useState(() =>
    isDevBrowser() ? createInMemoryCollectionStore(demoFiles()) : undefined,
  );

  return (
    <SettingsProvider store={store}>
      <WindowFullscreenSync controller={windowController} />
      <WindowControllerProvider controller={windowController}>
        <ThemeProvider>
          <PaletteProvider>
            <ToastProvider>
              <UpdaterProvider
                controller={updateController}
                getVersion={getAppVersion}
              >
                <WorkspaceProvider
                  logStream={logStream}
                  store={collectionStore}
                >
                  <div className="h-screen">
                    <Outlet />
                  </div>
                  <ShellPalette />
                  <DeleteDeckDialog />
                </WorkspaceProvider>
                <UpdateCheckerBridge controller={updateController} />
              </UpdaterProvider>
            </ToastProvider>
          </PaletteProvider>
        </ThemeProvider>
      </WindowControllerProvider>
    </SettingsProvider>
  );
}

export const rootRoute = createRootRoute({
  component: RootLayout,
});
