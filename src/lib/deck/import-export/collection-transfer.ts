import { open, save } from "@tauri-apps/plugin-dialog";
import { readTextFile, writeTextFile } from "@tauri-apps/plugin-fs";
import {
  parseCollectionFile,
  serializeCollection,
} from "@/lib/deck/import-export/collection-file";
import { log } from "@/lib/logging/log";
import type { Deck } from "@/lib/workspace/model";

export const SUGGESTED_FILE_NAME = "puredeck-collection.json";

const JSON_FILTER = { name: "puredeck-collection", extensions: ["json"] };

export type ExportResult =
  | { kind: "done"; count: number }
  | { kind: "cancelled" }
  | { kind: "error"; message: string };

export type ImportResult =
  | { kind: "done"; decks: Deck[]; path: string }
  | { kind: "cancelled" }
  | { kind: "error"; message: string };

type Failure = { kind: "error"; message: string };

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function failed(
  action: "export" | "import",
  message: string,
  path?: string,
): Failure {
  const where = path === undefined ? "" : ` path=${path}`;
  log.error(`transfer: ${action} failed${where}: ${message}`);
  return { kind: "error", message };
}

function cancelled(action: "export" | "import"): { kind: "cancelled" } {
  log.info(`transfer: ${action} cancelled`);
  return { kind: "cancelled" };
}

export async function exportCollection(decks: Deck[]): Promise<ExportResult> {
  let path: string | null;
  try {
    path = await save({
      defaultPath: SUGGESTED_FILE_NAME,
      filters: [JSON_FILTER],
    });
  } catch (error) {
    return failed("export", errorMessage(error));
  }
  if (path === null) {
    return cancelled("export");
  }
  try {
    await writeTextFile(path, serializeCollection(decks));
    log.info(`transfer: export decks=${decks.length} path=${path}`);
    return { kind: "done", count: decks.length };
  } catch (error) {
    return failed("export", errorMessage(error), path);
  }
}

export async function importCollection(): Promise<ImportResult> {
  let path: unknown;
  try {
    path = await open({
      multiple: false,
      filters: [JSON_FILTER],
    });
  } catch (error) {
    return failed("import", errorMessage(error));
  }
  if (typeof path !== "string") {
    return cancelled("import");
  }
  try {
    const raw = await readTextFile(path);
    const parsed = parseCollectionFile(raw);
    if (!parsed.ok) {
      return failed("import", parsed.message, path);
    }
    return { kind: "done", decks: parsed.decks, path };
  } catch (error) {
    return failed("import", errorMessage(error), path);
  }
}
