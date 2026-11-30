import { slugify, uniqueSlug } from "@pziel/pureui";
import { appDataDir, join } from "@tauri-apps/api/path";
import {
  exists,
  mkdir,
  readDir,
  readTextFile,
  remove as removeFile,
  writeTextFile,
} from "@tauri-apps/plugin-fs";
import { log, logError } from "@/lib/logging/log";
import {
  type CollectionStore,
  parseDeck,
  seedFileMap,
  serializeDeck,
} from "@/lib/workspace/collection";
import { SEED_DECKS } from "@/lib/workspace/demo-data";
import type { Deck } from "@/lib/workspace/model";

const COLLECTION_DIR = "collections";

async function collectionRoot(override?: string): Promise<string> {
  if (override) {
    return override;
  }
  const dir = await appDataDir();
  return join(dir, COLLECTION_DIR);
}

async function jsonFileNames(root: string): Promise<string[]> {
  const entries = await readDir(root);
  return entries
    .filter((entry) => !entry.isDirectory && entry.name.endsWith(".json"))
    .map((entry) => entry.name);
}

async function seedDemoDecks(root: string): Promise<void> {
  await mkdir(root, { recursive: true });
  const files = seedFileMap(SEED_DECKS);
  await Promise.all(
    Object.entries(files).map(([slug, content]) =>
      writeTextFile(`${root}/${slug}.json`, content),
    ),
  );
}

async function readDecks(
  root: string,
  slugById: Map<string, string>,
): Promise<Deck[]> {
  const names = await jsonFileNames(root);
  const raws = await Promise.all(
    names.map((name) => readTextFile(`${root}/${name}`)),
  );
  return names
    .map((name, index) => {
      const deck = parseDeck(raws[index]);
      if (deck !== null) {
        slugById.set(deck.id, name.replace(/\.json$/, ""));
      }
      return deck;
    })
    .filter((deck): deck is Deck => deck !== null);
}

export function createTauriCollectionStore(
  collectionPath?: string,
): CollectionStore {
  const slugById = new Map<string, string>();

  const load = async (): Promise<Deck[]> => {
    try {
      const root = await collectionRoot(collectionPath);
      const dirExists = await exists(root);
      const names = dirExists ? await jsonFileNames(root) : [];
      const source = names.length === 0 ? "demo" : "local";
      if (source === "demo") {
        await seedDemoDecks(root);
      }
      const decks = await readDecks(root, slugById);
      log.info(`deck: loaded decks=${decks.length} source=${source}`);
      return decks;
    } catch (error) {
      logError("deck: load failed source=demo", error);
      return SEED_DECKS;
    }
  };

  const save = async (deck: Deck): Promise<void> => {
    const root = await collectionRoot(collectionPath);
    await mkdir(root, { recursive: true });
    const slug =
      slugById.get(deck.id) ??
      uniqueSlug(slugify(deck.name), new Set(slugById.values()));
    slugById.set(deck.id, slug);
    await writeTextFile(`${root}/${slug}.json`, serializeDeck(deck));
  };

  const remove = async (deckId: string): Promise<void> => {
    const slug = slugById.get(deckId);
    if (slug === undefined) {
      return;
    }
    const root = await collectionRoot(collectionPath);
    await removeFile(`${root}/${slug}.json`);
    slugById.delete(deckId);
  };

  return { load, save, remove };
}
