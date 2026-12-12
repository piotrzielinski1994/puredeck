import type { Decorator } from "@storybook/react-vite";
import { type ReactNode, useEffect, useRef, useState } from "react";
import {
  useWorkspace,
  WorkspaceProvider,
} from "@/components/workspace/workspace-context";
import type { LogStream } from "@/lib/logging/log-stream";
import {
  type Card as FsrsCard,
  newCard,
  type ReviewMap,
} from "@/lib/study/fsrs";
import { createInMemoryReviewStore } from "@/lib/study/in-memory-review-store";
import { createInMemoryRevlogStore } from "@/lib/study/in-memory-revlog-store";
import { seedFileMap } from "@/lib/workspace/collection";
import { DEMO_DECKS } from "@/lib/workspace/demo-data";
import { createInMemoryCollectionStore } from "@/lib/workspace/in-memory-collection";
import type { Deck } from "@/lib/workspace/model";

export const STORY_DECKS = DEMO_DECKS;
export const STORY_DECK = DEMO_DECKS[0];
export const EMPTY_DECK: Deck = { id: "empty", name: "Empty deck", cards: [] };

export const STORY_NOW = new Date("2026-07-19T12:00:00Z");
const NEXT_DAY = new Date("2026-07-20T12:00:00Z");

export function scheduledNextDay(): FsrsCard {
  return { ...newCard(STORY_NOW), due: NEXT_DAY };
}

export function reviewedUntilNextDay(deck: Deck): ReviewMap {
  return Object.fromEntries(
    deck.cards.map((card) => [card.id, scheduledNextDay()]),
  );
}

export type StoryLogLine = { raw: string; level: number };

export const STORY_LOG_LINES: StoryLogLine[] = [
  { raw: "[2026-07-19T12:00:00Z][INFO] app: frontend boot", level: 3 },
  {
    raw: "[2026-07-19T12:00:01Z][DEBUG] layout: persist group=workspace size=20",
    level: 2,
  },
  {
    raw: "[2026-07-19T12:00:02Z][INFO] tabs: open tab=spanish kind=deck",
    level: 3,
  },
  {
    raw: "[2026-07-19T12:00:05Z][INFO] study: grade card=es-1 grade=Good",
    level: 3,
  },
  {
    raw: "[2026-07-19T12:00:07Z][WARN] settings: theme colors rejected mode=light (invalid JSON)",
    level: 4,
  },
  {
    raw: "[2026-07-19T12:00:09Z][ERROR] transfer: export failed path=C:/decks/out.json: access denied",
    level: 5,
  },
];

function createStoryLogStream(lines: StoryLogLine[]): LogStream {
  return {
    subscribe: (onLine) => {
      for (const line of lines) {
        onLine(line.raw, line.level);
      }
      return Promise.resolve(() => {});
    },
  };
}

export type StoryWorkspace = {
  decks?: Deck[];
  reviews?: ReviewMap;
  logLines?: StoryLogLine[];
};

function StoryWorkspaceProvider({
  decks = STORY_DECKS,
  reviews = {},
  logLines = [],
  children,
}: StoryWorkspace & { children: ReactNode }) {
  const [deps] = useState(() => ({
    store: createInMemoryCollectionStore(seedFileMap(decks)),
    reviewStore: createInMemoryReviewStore(reviews),
    revlogStore: createInMemoryRevlogStore(),
    logStream: createStoryLogStream(logLines),
  }));
  return (
    <WorkspaceProvider decks={decks} {...deps}>
      {children}
    </WorkspaceProvider>
  );
}

export const withWorkspace: Decorator = (Story, context) => (
  <StoryWorkspaceProvider
    {...((context.parameters.workspace ?? {}) as StoryWorkspace)}
  >
    <Story />
  </StoryWorkspaceProvider>
);

export function frame(className: string): Decorator {
  return (Story) => (
    <div className={className}>
      <Story />
    </div>
  );
}

type Workspace = ReturnType<typeof useWorkspace>;

export function OnMount({
  run,
  children,
}: {
  run: (workspace: Workspace) => void;
  children?: ReactNode;
}) {
  const workspace = useWorkspace();
  const hasRun = useRef(false);
  useEffect(() => {
    if (hasRun.current) {
      return;
    }
    hasRun.current = true;
    run(workspace);
  }, [run, workspace]);
  return children;
}
