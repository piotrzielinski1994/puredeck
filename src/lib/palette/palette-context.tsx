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
import { log } from "@/lib/logging/log";
import type { ShortcutActionId } from "@/lib/shortcuts/registry";

export type ActionHandlers = Partial<Record<ShortcutActionId, () => void>>;

type ReadHandlers = () => ActionHandlers;

type PaletteContextValue = {
  isOpen: boolean;
  setOpen: (open: boolean) => void;
  registerActions: (read: ReadHandlers) => () => void;
  runAction: (id: ShortcutActionId) => void;
};

const PaletteContext = createContext<PaletteContextValue | null>(null);

export function PaletteProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const sourcesRef = useRef<ReadHandlers[]>([]);
  const setOpen = useCallback(
    (open: boolean) => {
      if (open && !isOpen) {
        log.info("palette: open");
      }
      setIsOpen(open);
    },
    [isOpen],
  );
  const registerActions = useCallback((read: ReadHandlers) => {
    sourcesRef.current = [...sourcesRef.current, read];
    return () => {
      sourcesRef.current = sourcesRef.current.filter(
        (source) => source !== read,
      );
    };
  }, []);
  const runAction = useCallback((id: ShortcutActionId) => {
    const handler = sourcesRef.current
      .map((read) => read()[id])
      .filter((candidate) => candidate !== undefined)
      .at(-1);
    if (!handler) {
      log.info(`palette: skipped command=${id} reason=no-target`);
      return;
    }
    handler();
  }, []);
  const value = useMemo(
    () => ({ isOpen, setOpen, registerActions, runAction }),
    [isOpen, setOpen, registerActions, runAction],
  );
  return (
    <PaletteContext.Provider value={value}>{children}</PaletteContext.Provider>
  );
}

export function usePalette(): PaletteContextValue {
  const context = useContext(PaletteContext);
  if (!context) {
    throw new Error("usePalette must be used within a PaletteProvider");
  }
  return context;
}

// Lets a mounted view expose its own action handlers to the palette, so the
// palette runs the same function the view's hotkey runs. No-op without a
// PaletteProvider (isolated component tests).
export function useRegisterPaletteActions(handlers: ActionHandlers): void {
  const register = useContext(PaletteContext)?.registerActions;
  const latest = useRef(handlers);
  useEffect(() => {
    latest.current = handlers;
  });
  useEffect(() => register?.(() => latest.current), [register]);
}
