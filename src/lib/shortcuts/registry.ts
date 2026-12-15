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
  | "toggle-theme";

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
];
