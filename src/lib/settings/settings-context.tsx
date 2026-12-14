import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { log } from "@/lib/logging/log";
import {
  DEFAULT_SETTINGS,
  type PanelGroupKey,
  type PanelLayout,
  type Settings,
  type SettingsStore,
  type ThemeColors,
  type ThemeMode,
} from "@/lib/settings/settings";
import type { ShortcutActionId } from "@/lib/shortcuts/registry";
import { resolveShortcuts, safeNormalize } from "@/lib/shortcuts/resolve";

type SettingsContextValue = {
  settings: Settings;
  saveLayout: (group: PanelGroupKey, layout: PanelLayout) => void;
  saveSidebarCollapsed: (collapsed: boolean) => void;
  saveOpenTabs: (openTabIds: string[], activeTabId: string | null) => void;
  saveThemeMode: (mode: ThemeMode) => void;
  saveThemeColors: (colors: ThemeColors) => void;
  saveLogsPanelOpen: (open: boolean) => void;
  saveLogsPanelSize: (size: number) => void;
  saveWindowFullscreen: (fullscreen: boolean) => void;
  saveSessionSize: (size: number) => void;
  saveCollectionPath: (path: string | undefined) => void;
  saveGoogleAccount: (account: { email: string } | undefined) => void;
  addShortcut: (id: ShortcutActionId, hotkey: string) => void;
  removeShortcut: (id: ShortcutActionId, hotkey: string) => void;
  replaceShortcut: (
    id: ShortcutActionId,
    oldHotkey: string,
    newHotkey: string,
  ) => void;
  resetShortcut: (id: ShortcutActionId) => void;
};

export const SettingsContext = createContext<SettingsContextValue | null>(null);

type SettingsProviderProps = {
  store: SettingsStore;
  children: ReactNode;
};

export function SettingsProvider({ store, children }: SettingsProviderProps) {
  const [settings, setSettings] = useState<Settings | null>(null);

  useEffect(() => {
    let isMounted = true;
    store.load().then((loaded) => {
      if (isMounted) {
        setSettings(loaded);
      }
    });
    return () => {
      isMounted = false;
    };
  }, [store]);

  const update = useCallback(
    (mutate: (base: Settings) => Settings) => {
      setSettings((current) => {
        const next = mutate(current ?? DEFAULT_SETTINGS);
        store.save(next);
        return next;
      });
    },
    [store],
  );

  const saveLayout = useCallback(
    (group: PanelGroupKey, layout: PanelLayout) => {
      log.debug(
        `layout: persist group=${group} size=${Math.round(layout.sidebar ?? 0)}`,
      );
      update((base) => ({
        ...base,
        layouts: { ...base.layouts, [group]: layout },
      }));
    },
    [update],
  );

  const saveSidebarCollapsed = useCallback(
    (collapsed: boolean) => {
      log.info(`layout: sidebar collapsed=${collapsed}`);
      update((base) => ({ ...base, sidebarCollapsed: collapsed }));
    },
    [update],
  );

  const saveOpenTabs = useCallback(
    (openTabIds: string[], activeTabId: string | null) =>
      update((base) => ({ ...base, openTabIds, activeTabId })),
    [update],
  );

  const saveThemeMode = useCallback(
    (mode: ThemeMode) => {
      log.info(`settings: theme mode=${mode}`);
      update((base) => ({ ...base, theme: { ...base.theme, mode } }));
    },
    [update],
  );

  const saveThemeColors = useCallback(
    (colors: ThemeColors) =>
      update((base) => ({ ...base, theme: { ...base.theme, colors } })),
    [update],
  );

  const saveLogsPanelOpen = useCallback(
    (open: boolean) => {
      log.info(`layout: logs panel open=${open}`);
      update((base) => ({ ...base, logsPanelOpen: open }));
    },
    [update],
  );

  const saveWindowFullscreen = useCallback(
    (fullscreen: boolean) => {
      log.debug(`layout: persist window fullscreen=${fullscreen}`);
      update((base) => ({ ...base, windowFullscreen: fullscreen }));
    },
    [update],
  );

  const saveLogsPanelSize = useCallback(
    (size: number) => {
      log.debug(`layout: persist logs panel size=${Math.round(size)}`);
      update((base) => ({ ...base, logsPanelSize: size }));
    },
    [update],
  );

  const saveSessionSize = useCallback(
    (size: number) => {
      log.info(`settings: session size value=${size}`);
      update((base) => ({ ...base, sessionSize: size }));
    },
    [update],
  );

  const saveCollectionPath = useCallback(
    (path: string | undefined) => {
      log.info(
        path === undefined
          ? "settings: collection folder reset"
          : `settings: collection folder path=${path}`,
      );
      update((base) => {
        const next = { ...base };
        if (path === undefined) {
          delete next.collectionPath;
          return next;
        }
        next.collectionPath = path;
        return next;
      });
    },
    [update],
  );

  const saveGoogleAccount = useCallback(
    (account: { email: string } | undefined) =>
      update((base) => {
        const next = { ...base };
        if (account === undefined) {
          delete next.googleAccount;
          return next;
        }
        next.googleAccount = account;
        return next;
      }),
    [update],
  );

  const addShortcut = useCallback(
    (id: ShortcutActionId, hotkey: string) => {
      if (safeNormalize(hotkey) !== null) {
        log.info(`shortcuts: add action=${id} hotkey=${hotkey}`);
      }
      update((base) => {
        const normalized = safeNormalize(hotkey);
        if (normalized === null) {
          return base;
        }
        const current = resolveShortcuts(base.shortcuts)[id];
        if (current.includes(normalized)) {
          return base;
        }
        return {
          ...base,
          shortcuts: { ...base.shortcuts, [id]: [...current, normalized] },
        };
      });
    },
    [update],
  );

  const removeShortcut = useCallback(
    (id: ShortcutActionId, hotkey: string) => {
      log.info(`shortcuts: remove action=${id} hotkey=${hotkey}`);
      update((base) => {
        const normalized = safeNormalize(hotkey) ?? hotkey;
        const current = resolveShortcuts(base.shortcuts)[id];
        return {
          ...base,
          shortcuts: {
            ...base.shortcuts,
            [id]: current.filter((binding) => binding !== normalized),
          },
        };
      });
    },
    [update],
  );

  const replaceShortcut = useCallback(
    (id: ShortcutActionId, oldHotkey: string, newHotkey: string) => {
      if (safeNormalize(newHotkey) !== null) {
        log.info(
          `shortcuts: replace action=${id} hotkey=${newHotkey} old=${oldHotkey}`,
        );
      }
      update((base) => {
        const normalizedNew = safeNormalize(newHotkey);
        if (normalizedNew === null) {
          return base;
        }
        const normalizedOld = safeNormalize(oldHotkey) ?? oldHotkey;
        const current = resolveShortcuts(base.shortcuts)[id];
        if (!current.includes(normalizedOld)) {
          return base;
        }
        const swapped = current.map((binding) =>
          binding === normalizedOld ? normalizedNew : binding,
        );
        return {
          ...base,
          shortcuts: {
            ...base.shortcuts,
            [id]: swapped.filter(
              (binding, index) => swapped.indexOf(binding) === index,
            ),
          },
        };
      });
    },
    [update],
  );

  const resetShortcut = useCallback(
    (id: ShortcutActionId) => {
      log.info(`shortcuts: reset action=${id}`);
      update((base) => ({
        ...base,
        shortcuts: Object.fromEntries(
          Object.entries(base.shortcuts).filter(([key]) => key !== id),
        ),
      }));
    },
    [update],
  );

  const value = useMemo<SettingsContextValue | null>(() => {
    if (!settings) {
      return null;
    }
    return {
      settings,
      saveLayout,
      saveSidebarCollapsed,
      saveOpenTabs,
      saveThemeMode,
      saveThemeColors,
      saveLogsPanelOpen,
      saveLogsPanelSize,
      saveWindowFullscreen,
      saveSessionSize,
      saveCollectionPath,
      saveGoogleAccount,
      addShortcut,
      removeShortcut,
      replaceShortcut,
      resetShortcut,
    };
  }, [
    settings,
    saveLayout,
    saveSidebarCollapsed,
    saveOpenTabs,
    saveThemeMode,
    saveThemeColors,
    saveLogsPanelOpen,
    saveLogsPanelSize,
    saveWindowFullscreen,
    saveSessionSize,
    saveCollectionPath,
    saveGoogleAccount,
    addShortcut,
    removeShortcut,
    replaceShortcut,
    resetShortcut,
  ]);

  if (!value) {
    return null;
  }

  return (
    <SettingsContext.Provider value={value}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings(): SettingsContextValue {
  const value = useContext(SettingsContext);
  if (!value) {
    throw new Error("useSettings must be used within a SettingsProvider");
  }
  return value;
}
