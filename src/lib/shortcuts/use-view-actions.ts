import { useActionHotkeys } from "@pziel/pureui";
import {
  type ActionHandlers,
  useRegisterPaletteActions,
} from "@/lib/palette/palette-context";
import { useEffectiveShortcuts } from "@/lib/shortcuts/use-effective-shortcuts";

// View-owned actions: binds each handler to its effective hotkeys and exposes
// the same handler to the command palette while the view is mounted.
export function useViewActions(handlers: ActionHandlers): void {
  useActionHotkeys(handlers, useEffectiveShortcuts(), { preventDefault: true });
  useRegisterPaletteActions(handlers);
}
