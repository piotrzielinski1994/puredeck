import { useIsMobile } from "@pziel/pureui";
import { open } from "@tauri-apps/plugin-dialog";
import { log, logError } from "@/lib/logging/log";
import { useSettings } from "@/lib/settings/settings-context";

export function useCollectionFolder() {
  const { settings, saveCollectionPath } = useSettings();
  const isMobile = useIsMobile();
  const { collectionPath } = settings;

  const chooseFolder = async (): Promise<void> => {
    if (isMobile) {
      log.info("settings: collection folder skipped reason=mobile");
      return;
    }
    let selected: unknown;
    try {
      selected = await open({ directory: true, multiple: false });
    } catch (error) {
      logError("settings: collection folder failed", error);
      return;
    }
    if (typeof selected !== "string") {
      log.info("settings: collection folder cancelled");
      return;
    }
    saveCollectionPath(selected);
  };

  const resetFolder = (): void => {
    if (collectionPath === undefined) {
      log.info("settings: collection folder reset skipped reason=default");
      return;
    }
    saveCollectionPath(undefined);
  };

  return { collectionPath, isMobile, chooseFolder, resetFolder };
}
