import type { WindowController } from "@pziel/pureui";
import { log, logError } from "@/lib/logging/log";

export async function toggleFullscreen(controller: WindowController) {
  try {
    const next = !(await controller.isFullscreen());
    log.info(`layout: toggle fullscreen=${next}`);
    await controller.setFullscreen(next);
  } catch (error) {
    logError("layout: toggle fullscreen failed", error);
  }
}
