import {
  type LogLine,
  type LogStream,
  parseLogLine,
  useLogStream,
} from "@pziel/pureui";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";
import { log, logOutcome } from "@/lib/logging/log";
import { useSettings } from "@/lib/settings/settings-context";
import {
  createScheduler,
  type Card as FsrsCard,
  type Grade,
  gradeReview,
  newCard,
  Rating,
  type ReviewMap,
} from "@/lib/study/fsrs";
import { nowDate } from "@/lib/study/queue";
import type { ReviewStore } from "@/lib/study/review-store";
import { createReviewStore } from "@/lib/study/review-store-factory";
import type { Revlog, RevlogStore } from "@/lib/study/revlog-store";
import { createRevlogStore } from "@/lib/study/revlog-store-factory";
import type { CollectionStore } from "@/lib/workspace/collection";
import { createCollectionStore } from "@/lib/workspace/collection-store-factory";
import {
  newDeck,
  uniqueDeckName,
  withDeckRemoved,
  withDeckUpserted,
  withFreshIds,
} from "@/lib/workspace/deck-ops";
import {
  type Deck,
  isStudyTabId,
  pruneTabsToDecks,
  SETTINGS_TAB_ID,
  studyDeckId,
  studyTabId,
} from "@/lib/workspace/model";

export type TabKind = "deck" | "study" | "settings";

export type CardChange = { kind: "add" | "edit" | "remove"; cardId: string };

export type Tab = {
  id: string;
  kind: TabKind;
  label: string;
  deckId: string | null;
};

type WorkspaceContextValue = {
  decks: Deck[];
  selectedDeckId: string | null;
  openTabIds: string[];
  activeTabId: string | null;
  tabs: Tab[];
  deckById: (id: string) => Deck | undefined;
  saveDeck: (deck: Deck, change?: CardChange) => void;
  saveActiveDeck: () => void;
  createDeck: () => string;
  importDecks: (incoming: Deck[], path?: string) => number;
  renameDeck: (id: string, name: string) => void;
  deleteDeck: (id: string) => void;
  renamingDeckId: string | null;
  beginRename: (id: string) => void;
  cancelRename: () => void;
  pendingDeleteDeckId: string | null;
  requestDeleteDeck: (id: string) => void;
  confirmDeleteDeck: () => void;
  cancelDeleteDeck: () => void;
  reviews: ReviewMap;
  gradeCard: (cardId: string, grade: Grade) => FsrsCard;
  openDeck: (id: string) => void;
  openStudy: (deckId: string) => void;
  openSettings: () => void;
  setActiveTab: (id: string) => void;
  closeTab: (id: string) => void;
  closeActiveTab: () => void;
  reorderTabs: (ids: string[]) => void;
};

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

type LogLinesContextValue = {
  logLines: LogLine[];
  appendLogLine: (raw: string, level?: number) => void;
  clearLogLines: () => void;
};

const LogLinesContext = createContext<LogLinesContextValue | null>(null);

function neighbourAfterClose(
  openTabIds: string[],
  closedId: string,
): string | null {
  const index = openTabIds.indexOf(closedId);
  const remaining = openTabIds.filter((id) => id !== closedId);
  if (remaining.length === 0) {
    return null;
  }
  return remaining[Math.min(index, remaining.length - 1)];
}

export function WorkspaceProvider({
  children,
  decks: decksProp,
  store,
  reviewStore,
  revlogStore,
  logStream,
}: {
  children: ReactNode;
  decks?: Deck[];
  store?: CollectionStore;
  reviewStore?: ReviewStore;
  revlogStore?: RevlogStore;
  logStream?: LogStream;
}) {
  const { settings, saveOpenTabs } = useSettings();
  const collectionStore = useMemo(
    () => store ?? createCollectionStore(settings.collectionPath),
    [store, settings.collectionPath],
  );
  const tabStateRef = useRef<{
    openTabIds: string[];
    activeTabId: string | null;
    saveOpenTabs: (openTabIds: string[], activeTabId: string | null) => void;
  }>({ openTabIds: [], activeTabId: null, saveOpenTabs });
  const [reviewStoreInstance] = useState(
    () => reviewStore ?? createReviewStore(),
  );
  const [revlogStoreInstance] = useState(
    () => revlogStore ?? createRevlogStore(),
  );
  const [scheduler] = useState(createScheduler);
  const [loadedDecks, setLoadedDecks] = useState<Deck[]>(decksProp ?? []);
  const [reviews, setReviews] = useState<ReviewMap>({});
  const [revlog, setRevlog] = useState<Revlog>([]);
  const [renamingDeckId, setRenamingDeckId] = useState<string | null>(null);
  const [pendingDeleteDeckId, setPendingDeleteDeckId] = useState<string | null>(
    null,
  );
  const [logLines, setLogLines] = useState<LogLine[]>([]);

  useEffect(() => {
    if (decksProp) {
      return;
    }
    let isMounted = true;
    collectionStore.load().then((loaded) => {
      if (!isMounted) {
        return;
      }
      setLoadedDecks(loaded);
      const deckIds = new Set(loaded.map((deck) => deck.id));
      const current = tabStateRef.current;
      const pruned = pruneTabsToDecks(current.openTabIds, deckIds);
      if (pruned.length === current.openTabIds.length) {
        return;
      }
      const nextActive =
        current.activeTabId !== null && pruned.includes(current.activeTabId)
          ? current.activeTabId
          : (pruned[0] ?? null);
      current.saveOpenTabs(pruned, nextActive);
    });
    return () => {
      isMounted = false;
    };
  }, [collectionStore, decksProp]);

  useEffect(() => {
    let isMounted = true;
    Promise.all([reviewStoreInstance.load(), revlogStoreInstance.load()]).then(
      ([loadedReviews, loadedRevlog]) => {
        if (isMounted) {
          setReviews(loadedReviews);
          setRevlog(loadedRevlog);
        }
      },
    );
    return () => {
      isMounted = false;
    };
  }, [reviewStoreInstance, revlogStoreInstance]);

  const decks = loadedDecks;

  const gradeCard = useCallback(
    (cardId: string, grade: Grade) => {
      const now = nowDate();
      const current = reviews[cardId] ?? newCard(now);
      const { card, log: entry } = gradeReview(
        scheduler,
        current,
        grade,
        cardId,
        now,
      );
      const nextReviews = { ...reviews, [cardId]: card };
      const nextRevlog = [...revlog, { cid: cardId, ...entry }];
      setReviews(nextReviews);
      setRevlog(nextRevlog);
      const ids = `card=${cardId} grade=${Rating[grade]}`;
      void logOutcome(
        Promise.all([
          reviewStoreInstance.save(nextReviews),
          revlogStoreInstance.save(nextRevlog),
        ]),
        `study: grade ${ids} due=${card.due.toISOString()}`,
        `study: grade failed ${ids}`,
      );
      return card;
    },
    [reviews, revlog, scheduler, reviewStoreInstance, revlogStoreInstance],
  );

  const saveDeck = useCallback(
    (deck: Deck, change?: CardChange) => {
      setLoadedDecks((current) =>
        current.map((existing) => (existing.id === deck.id ? deck : existing)),
      );
      const [ok, fail] = change
        ? [
            `card: ${change.kind} deck=${deck.id} card=${change.cardId}`,
            `card: ${change.kind} failed deck=${deck.id} card=${change.cardId}`,
          ]
        : [
            `deck: save deck=${deck.id} cards=${deck.cards.length}`,
            `deck: save failed deck=${deck.id}`,
          ];
      void logOutcome(collectionStore.save(deck), ok, fail);
      toast("Saved");
    },
    [collectionStore],
  );

  const { openTabIds } = settings;
  const activeTabId =
    settings.activeTabId !== null && openTabIds.includes(settings.activeTabId)
      ? settings.activeTabId
      : (openTabIds[0] ?? null);

  useEffect(() => {
    tabStateRef.current = { openTabIds, activeTabId, saveOpenTabs };
  }, [openTabIds, activeTabId, saveOpenTabs]);

  const deckById = useCallback(
    (id: string) => decks.find((deck) => deck.id === id),
    [decks],
  );

  const tabLabel = useCallback(
    (
      tabId: string,
    ): { kind: TabKind; label: string; deckId: string | null } => {
      if (tabId === SETTINGS_TAB_ID) {
        return { kind: "settings", label: "Settings", deckId: null };
      }
      if (isStudyTabId(tabId)) {
        const deckId = studyDeckId(tabId);
        return {
          kind: "study",
          label: `Study: ${deckById(deckId)?.name ?? "deck"}`,
          deckId,
        };
      }
      return {
        kind: "deck",
        label: deckById(tabId)?.name ?? tabId,
        deckId: tabId,
      };
    },
    [deckById],
  );

  const tabs = useMemo<Tab[]>(
    () => openTabIds.map((id) => ({ id, ...tabLabel(id) })),
    [openTabIds, tabLabel],
  );

  const activeTab = tabs.find((tab) => tab.id === activeTabId) ?? null;
  const selectedDeckId = activeTab?.deckId ?? null;

  const openTab = useCallback(
    (id: string) => {
      const nextOpen = openTabIds.includes(id)
        ? openTabIds
        : [...openTabIds, id];
      saveOpenTabs(nextOpen, id);
    },
    [openTabIds, saveOpenTabs],
  );

  const openKindTab = useCallback(
    (id: string, kind: TabKind) => {
      log.info(`tabs: open tab=${id} kind=${kind}`);
      openTab(id);
    },
    [openTab],
  );
  const openDeck = useCallback(
    (id: string) => openKindTab(id, "deck"),
    [openKindTab],
  );
  const openStudy = useCallback(
    (deckId: string) => openKindTab(studyTabId(deckId), "study"),
    [openKindTab],
  );
  const openSettings = useCallback(
    () => openKindTab(SETTINGS_TAB_ID, "settings"),
    [openKindTab],
  );

  const setActiveTab = useCallback(
    (id: string) => {
      log.info(`tabs: activate tab=${id}`);
      saveOpenTabs(openTabIds, id);
    },
    [openTabIds, saveOpenTabs],
  );

  const closeTab = useCallback(
    (id: string) => {
      log.info(`tabs: close tab=${id}`);
      const nextOpen = openTabIds.filter((tabId) => tabId !== id);
      const nextActive =
        activeTabId === id ? neighbourAfterClose(openTabIds, id) : activeTabId;
      saveOpenTabs(nextOpen, nextActive);
    },
    [openTabIds, activeTabId, saveOpenTabs],
  );

  const closeActiveTab = useCallback(() => {
    if (activeTabId === null) {
      log.info("tabs: close skipped reason=no-tab");
      return;
    }
    closeTab(activeTabId);
  }, [activeTabId, closeTab]);

  const reorderTabs = useCallback(
    (ids: string[]) => saveOpenTabs(ids, activeTabId),
    [activeTabId, saveOpenTabs],
  );

  const saveActiveDeck = useCallback(() => {
    const deck =
      activeTab?.kind === "deck" && activeTab.deckId
        ? deckById(activeTab.deckId)
        : undefined;
    if (!deck) {
      log.info("deck: save skipped reason=no-deck");
      return;
    }
    const focused = document.activeElement;
    if (
      focused instanceof HTMLInputElement &&
      !focused.hasAttribute("cmdk-input")
    ) {
      focused.blur();
      return;
    }
    saveDeck(deck);
  }, [activeTab, deckById, saveDeck]);

  const createDeck = useCallback((): string => {
    const takenNames = new Set(decks.map((deck) => deck.name));
    const created = newDeck(uniqueDeckName("New Deck", takenNames));
    setLoadedDecks((current) => withDeckUpserted(current, created));
    void logOutcome(
      collectionStore.save(created),
      `deck: create deck=${created.id} name=${created.name}`,
      `deck: create failed deck=${created.id}`,
    );
    openTab(created.id);
    setRenamingDeckId(created.id);
    return created.id;
  }, [decks, collectionStore, openTab]);

  const importDecks = useCallback(
    (incoming: Deck[], path?: string): number => {
      const takenIds = new Set(decks.map((deck) => deck.id));
      const imported = incoming.map((deck) => {
        if (takenIds.has(deck.id)) {
          const copy = withFreshIds(deck);
          takenIds.add(copy.id);
          return copy;
        }
        takenIds.add(deck.id);
        return deck;
      });
      setLoadedDecks((current) => [...current, ...imported]);
      const ids = `decks=${imported.length}${path === undefined ? "" : ` path=${path}`}`;
      void logOutcome(
        Promise.all(imported.map((deck) => collectionStore.save(deck))),
        `transfer: import ${ids}`,
        `transfer: import failed ${ids}`,
      );
      toast(`Imported ${imported.length} decks.`);
      return imported.length;
    },
    [decks, collectionStore],
  );

  const beginRename = useCallback((id: string) => {
    log.info(`deck: rename begin deck=${id}`);
    setRenamingDeckId(id);
  }, []);
  const cancelRename = useCallback(() => {
    if (renamingDeckId === null) {
      return;
    }
    log.info(`deck: rename cancelled deck=${renamingDeckId}`);
    setRenamingDeckId(null);
  }, [renamingDeckId]);

  const renameDeck = useCallback(
    (id: string, name: string) => {
      setRenamingDeckId(null);
      const trimmed = name.trim();
      const target = decks.find((deck) => deck.id === id);
      if (trimmed === "" || !target || trimmed === target.name) {
        log.info(`deck: rename unchanged deck=${id}`);
        return;
      }
      const renamed = { ...target, name: trimmed };
      setLoadedDecks((current) => withDeckUpserted(current, renamed));
      void logOutcome(
        collectionStore.save(renamed),
        `deck: rename deck=${id} name=${trimmed}`,
        `deck: rename failed deck=${id}`,
      );
    },
    [decks, collectionStore],
  );

  const deleteDeck = useCallback(
    (id: string) => {
      setLoadedDecks((current) => withDeckRemoved(current, id));
      void logOutcome(
        collectionStore.remove(id),
        `deck: delete deck=${id}`,
        `deck: delete failed deck=${id}`,
      );
      const survivingIds = new Set(
        decks.filter((deck) => deck.id !== id).map((deck) => deck.id),
      );
      const pruned = pruneTabsToDecks(openTabIds, survivingIds);
      const nextActive =
        activeTabId !== null && pruned.includes(activeTabId)
          ? activeTabId
          : (pruned[0] ?? null);
      saveOpenTabs(pruned, nextActive);
    },
    [decks, collectionStore, openTabIds, activeTabId, saveOpenTabs],
  );

  const requestDeleteDeck = useCallback((id: string) => {
    log.info(`deck: delete requested deck=${id}`);
    setPendingDeleteDeckId(id);
  }, []);
  const cancelDeleteDeck = useCallback(() => {
    if (pendingDeleteDeckId === null) {
      return;
    }
    log.info(`deck: delete cancelled deck=${pendingDeleteDeckId}`);
    setPendingDeleteDeckId(null);
  }, [pendingDeleteDeckId]);
  const confirmDeleteDeck = useCallback(() => {
    if (pendingDeleteDeckId !== null) {
      deleteDeck(pendingDeleteDeckId);
    }
    setPendingDeleteDeckId(null);
  }, [pendingDeleteDeckId, deleteDeck]);

  const appendLogLine = useCallback(
    (raw: string, level?: number) =>
      setLogLines((current) => [...current, parseLogLine(raw, level)]),
    [],
  );
  const clearLogLines = useCallback(() => {
    log.info("layout: logs panel cleared");
    setLogLines([]);
  }, []);
  const logLinesValue = useMemo<LogLinesContextValue>(
    () => ({ logLines, appendLogLine, clearLogLines }),
    [logLines, appendLogLine, clearLogLines],
  );

  useLogStream(logStream, appendLogLine);

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      decks,
      selectedDeckId,
      openTabIds,
      activeTabId,
      tabs,
      deckById,
      saveDeck,
      saveActiveDeck,
      createDeck,
      importDecks,
      renameDeck,
      deleteDeck,
      renamingDeckId,
      beginRename,
      cancelRename,
      pendingDeleteDeckId,
      requestDeleteDeck,
      confirmDeleteDeck,
      cancelDeleteDeck,
      reviews,
      gradeCard,
      openDeck,
      openStudy,
      openSettings,
      setActiveTab,
      closeTab,
      closeActiveTab,
      reorderTabs,
    }),
    [
      decks,
      selectedDeckId,
      openTabIds,
      activeTabId,
      tabs,
      deckById,
      saveDeck,
      saveActiveDeck,
      createDeck,
      importDecks,
      renameDeck,
      deleteDeck,
      renamingDeckId,
      beginRename,
      cancelRename,
      pendingDeleteDeckId,
      requestDeleteDeck,
      confirmDeleteDeck,
      cancelDeleteDeck,
      reviews,
      gradeCard,
      openDeck,
      openStudy,
      openSettings,
      setActiveTab,
      closeTab,
      closeActiveTab,
      reorderTabs,
    ],
  );

  return (
    <WorkspaceContext.Provider value={value}>
      <LogLinesContext.Provider value={logLinesValue}>
        {children}
      </LogLinesContext.Provider>
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceContextValue {
  const value = useContext(WorkspaceContext);
  if (!value) {
    throw new Error("useWorkspace must be used within a WorkspaceProvider");
  }
  return value;
}

export function useLogLines(): LogLinesContextValue {
  return (
    useContext(LogLinesContext) ?? {
      logLines: [],
      appendLogLine: () => {},
      clearLogLines: () => {},
    }
  );
}
