import {
  createTauriUpdateController,
  type UpdateController,
} from "@pziel/pureui";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { relaunch } from "@tauri-apps/plugin-process";
import { log } from "@/lib/logging/log";

export function createUpdateControllerForEnv(
  platform: string | undefined = import.meta.env.TAURI_ENV_PLATFORM,
): UpdateController {
  return createTauriUpdateController({
    isTauri,
    invoke,
    listen,
    relaunch,
    log,
    logPrefix: "update: ",
    platform,
  });
}
