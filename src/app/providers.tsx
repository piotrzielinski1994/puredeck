import { installBrowserDefaultGuards } from "@pziel/pureui";
import { HotkeysProvider } from "@tanstack/react-hotkeys";
import { type ReactNode, useEffect } from "react";

export function AppProviders({ children }: { children: ReactNode }) {
  useEffect(() => installBrowserDefaultGuards(window), []);

  return <HotkeysProvider>{children}</HotkeysProvider>;
}
