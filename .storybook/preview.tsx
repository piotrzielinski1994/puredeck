import { createNoopUpdateController, UpdaterProvider } from "@pziel/pureui";
import type { Decorator, Preview } from "@storybook/react-vite";
import { type ReactNode, useState } from "react";
import { AppProviders } from "@/app/providers";
import { ToastProvider } from "@/components/ui/toast";
import { PaletteProvider } from "@/lib/palette/palette-context";
import { createInMemorySettingsStore } from "@/lib/settings/in-memory-store";
import {
  DEFAULT_SETTINGS,
  type Settings,
  type ThemeMode,
} from "@/lib/settings/settings";
import { SettingsProvider } from "@/lib/settings/settings-context";
import { ThemeProvider } from "@/lib/theme/theme-context";
import "@/index.css";

const getVersion = () => Promise.resolve("0.0.0-storybook");

function StoryProviders({
  settings,
  children,
}: {
  settings: Settings;
  children: ReactNode;
}) {
  const [store] = useState(() => createInMemorySettingsStore(settings));
  const [updateController] = useState(createNoopUpdateController);
  return (
    <AppProviders>
      <SettingsProvider store={store}>
        <ThemeProvider>
          <PaletteProvider>
            <ToastProvider>
              <UpdaterProvider
                controller={updateController}
                getVersion={getVersion}
              >
                {children}
              </UpdaterProvider>
            </ToastProvider>
          </PaletteProvider>
        </ThemeProvider>
      </SettingsProvider>
    </AppProviders>
  );
}

const withAppProviders: Decorator = (Story, context) => {
  const overrides = (context.parameters.settings ?? {}) as Partial<Settings>;
  const settings: Settings = {
    ...DEFAULT_SETTINGS,
    ...overrides,
    theme: {
      ...DEFAULT_SETTINGS.theme,
      ...overrides.theme,
      mode: overrides.theme?.mode ?? (context.globals.theme as ThemeMode),
    },
  };
  return (
    <StoryProviders key={JSON.stringify(settings)} settings={settings}>
      <Story />
    </StoryProviders>
  );
};

const preview: Preview = {
  decorators: [withAppProviders],
  globalTypes: {
    theme: {
      description: "App theme mode",
      toolbar: {
        title: "Theme",
        icon: "mirror",
        items: ["light", "dark"],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: {
    theme: "light",
  },
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
  },
};

export default preview;
