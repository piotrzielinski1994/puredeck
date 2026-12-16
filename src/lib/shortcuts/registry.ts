export type ShortcutActionId =
  | "open-command-palette"
  | "open-settings"
  | "flip-card"
  | "toggle-sidebar"
  | "panel-expand"
  | "panel-shrink"
  | "save-active-deck"
  | "toggle-logs-panel"
  | "toggle-fullscreen"
  | "toggle-theme"
  | "new-deck"
  | "rename-deck"
  | "delete-deck"
  | "study-deck"
  | "close-tab"
  | "grade-again"
  | "grade-hard"
  | "grade-good"
  | "grade-easy"
  | "next-study-session"
  | "export-collection"
  | "import-collection"
  | "clear-logs"
  | "choose-collection-folder"
  | "reset-collection-folder"
  | "connect-google-drive"
  | "disconnect-google-drive";

export type ShortcutAction = {
  id: ShortcutActionId;
  name: string;
  description: string;
  defaultHotkey: string;
};

export type ShortcutOverrides = Partial<Record<ShortcutActionId, string[]>>;

export const SHORTCUT_ACTIONS: readonly ShortcutAction[] = [
  {
    id: "open-command-palette",
    name: "Open command palette",
    description: "Search and run any action from a command list.",
    defaultHotkey: "Mod+K",
  },
  {
    id: "open-settings",
    name: "Open settings",
    description: "Go to the settings page.",
    defaultHotkey: "Mod+,",
  },
  {
    id: "flip-card",
    name: "Flip card",
    description: "Reveal the back of the current study card.",
    defaultHotkey: "Space",
  },
  {
    id: "toggle-sidebar",
    name: "Toggle sidebar",
    description: "Show or hide the deck sidebar.",
    defaultHotkey: "Mod+B",
  },
  {
    id: "panel-expand",
    name: "Expand sidebar",
    description: "Widen the deck sidebar.",
    defaultHotkey: "Mod+Alt+=",
  },
  {
    id: "panel-shrink",
    name: "Shrink sidebar",
    description: "Narrow the deck sidebar.",
    defaultHotkey: "Mod+Alt+-",
  },
  {
    id: "save-active-deck",
    name: "Save",
    description: "Save the active deck.",
    defaultHotkey: "Mod+S",
  },
  {
    id: "toggle-logs-panel",
    name: "Toggle logs panel",
    description: "Show or hide the bottom logs panel.",
    defaultHotkey: "Mod+J",
  },
  {
    id: "toggle-fullscreen",
    name: "Toggle fullscreen",
    description: "Enter or leave fullscreen.",
    defaultHotkey: "F11",
  },
  {
    id: "toggle-theme",
    name: "Toggle theme",
    description: "Cycle the theme: light, dark, system.",
    defaultHotkey: "Mod+Shift+L",
  },
  {
    id: "new-deck",
    name: "New deck",
    description: "Create a deck and start renaming it.",
    defaultHotkey: "Mod+N",
  },
  {
    id: "rename-deck",
    name: "Rename deck",
    description: "Rename the deck of the active tab.",
    defaultHotkey: "F2",
  },
  {
    id: "delete-deck",
    name: "Delete deck",
    description: "Delete the deck of the active tab, after a confirm.",
    defaultHotkey: "Mod+Backspace",
  },
  {
    id: "study-deck",
    name: "Study deck",
    description: "Study the deck of the active tab.",
    defaultHotkey: "Mod+Enter",
  },
  {
    id: "close-tab",
    name: "Close tab",
    description: "Close the active tab.",
    defaultHotkey: "Mod+W",
  },
  {
    id: "grade-again",
    name: "Grade Again",
    description: "Grade the flipped study card Again.",
    defaultHotkey: "1",
  },
  {
    id: "grade-hard",
    name: "Grade Hard",
    description: "Grade the flipped study card Hard.",
    defaultHotkey: "2",
  },
  {
    id: "grade-good",
    name: "Grade Good",
    description: "Grade the flipped study card Good.",
    defaultHotkey: "3",
  },
  {
    id: "grade-easy",
    name: "Grade Easy",
    description: "Grade the flipped study card Easy.",
    defaultHotkey: "4",
  },
  {
    id: "next-study-session",
    name: "Next study session",
    description: "Start the next session if more cards are due.",
    defaultHotkey: "N",
  },
  {
    id: "export-collection",
    name: "Export collection",
    description: "Save every deck to one JSON file.",
    defaultHotkey: "Mod+Shift+E",
  },
  {
    id: "import-collection",
    name: "Import collection",
    description: "Add the decks of a collection JSON file.",
    defaultHotkey: "Mod+Shift+O",
  },
  {
    id: "clear-logs",
    name: "Clear logs",
    description: "Clear the logs panel.",
    defaultHotkey: "Mod+Shift+K",
  },
  {
    id: "choose-collection-folder",
    name: "Choose deck folder",
    description: "Pick the folder that stores the decks (desktop only).",
    defaultHotkey: "Mod+Alt+F",
  },
  {
    id: "reset-collection-folder",
    name: "Reset deck folder",
    description: "Store the decks in the default app data folder again.",
    defaultHotkey: "Mod+Alt+R",
  },
  {
    id: "connect-google-drive",
    name: "Connect Google Drive",
    description: "Connect a Google Drive account (Settings > Storage open).",
    defaultHotkey: "Mod+Alt+G",
  },
  {
    id: "disconnect-google-drive",
    name: "Disconnect Google Drive",
    description: "Disconnect Google Drive (Settings > Storage open).",
    defaultHotkey: "Mod+Alt+D",
  },
];
