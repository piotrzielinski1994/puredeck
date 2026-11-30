import type { LogSinkLevel } from "@pziel/pureui";
import { logMessage } from "./tauri-log-sink";

export type LogLevel = LogSinkLevel;

function hasTauriHost(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

function write(level: LogLevel, message: string): void {
  if (!hasTauriHost()) {
    console[level](message);
    return;
  }
  try {
    logMessage(level, message).catch(() => undefined);
  } catch {
    return;
  }
}

export const log: Record<LogLevel, (message: string) => void> = {
  debug: (message) => write("debug", message),
  info: (message) => write("info", message),
  warn: (message) => write("warn", message),
  error: (message) => write("error", message),
};

export function logError(message: string, error: unknown): void {
  log.error(`${message}: ${String(error)}`);
}

export function logOutcome(
  work: Promise<unknown>,
  ok: string,
  fail: string,
): Promise<void> {
  return work.then(
    () => log.info(ok),
    (error: unknown) => logError(fail, error),
  );
}
