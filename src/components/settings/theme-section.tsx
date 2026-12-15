import { Prec } from "@codemirror/state";
import { keymap } from "@codemirror/view";
import {
  APP_TOKENS,
  applyDefaults,
  Button,
  DEFAULT_THEME_COLORS,
  diffOverrides,
  EDITOR_TOKENS,
  parseThemeColors,
  ThemeModePicker,
} from "@pziel/pureui";
import CodeMirror from "@uiw/react-codemirror";
import { useCallback, useMemo, useState } from "react";
import { log } from "@/lib/logging/log";
import { useSettings } from "@/lib/settings/settings-context";
import {
  type EditorColors,
  makeJsonEditorExtensions,
} from "@/lib/theme/editor-theme";
import { useTheme } from "@/lib/theme/theme-context";

function ColorEditor() {
  const { settings, saveThemeColors } = useSettings();
  const { effectiveMode, effectiveColors } = useTheme();
  const effective = applyDefaults(settings.theme.colors, DEFAULT_THEME_COLORS);
  const [text, setText] = useState(() => JSON.stringify(effective, null, 2));
  const parsed = parseThemeColors(text);
  const canSave = parsed !== null;

  const commit = useCallback(
    (raw: string): void => {
      const value = parseThemeColors(raw);
      if (!value) {
        log.warn(
          `settings: theme colors rejected mode=${effectiveMode} (invalid JSON)`,
        );
        return;
      }
      const overrides = diffOverrides(
        value,
        DEFAULT_THEME_COLORS,
        APP_TOKENS,
        EDITOR_TOKENS,
      );
      const tokens = [overrides.light, overrides.dark].reduce(
        (sum, mode) =>
          sum +
          Object.keys(mode.tokens ?? {}).length +
          Object.keys(mode.editor ?? {}).length,
        0,
      );
      log.info(
        `settings: theme colors saved mode=${effectiveMode} tokens=${tokens}`,
      );
      saveThemeColors(overrides);
    },
    [effectiveMode, saveThemeColors],
  );

  const editorColors = effectiveColors[effectiveMode].editor as EditorColors;
  const isDark = effectiveMode === "dark";
  const extensions = useMemo(
    () => [
      Prec.highest(
        keymap.of([
          {
            key: "Mod-s",
            run: (view) => {
              commit(view.state.doc.toString());
              return true;
            },
          },
        ]),
      ),
      ...makeJsonEditorExtensions(editorColors, isDark),
    ],
    [editorColors, isDark, commit],
  );

  const save = () => commit(text);

  return (
    <div className="mt-2 flex flex-col gap-2">
      <div className="h-72 min-h-0 border border-border">
        <CodeMirror
          value={text}
          onChange={setText}
          theme="none"
          extensions={extensions}
          height="100%"
          className="h-full text-xs"
          basicSetup={{ lineNumbers: false, foldGutter: false }}
        />
      </div>
      <div className="flex">
        <Button type="button" onClick={save} disabled={!canSave}>
          Save
        </Button>
      </div>
    </div>
  );
}

export function ThemeSection() {
  const { mode, setMode } = useTheme();

  return (
    <section className="flex flex-col gap-1 p-6">
      <h2 className="text-lg font-medium">Theme</h2>
      <p className="text-sm text-muted-foreground">
        Choose the app appearance, or follow your OS preference.
      </p>
      <ThemeModePicker value={mode} onValueChange={setMode} className="mt-3" />
      <p className="mt-4 text-sm text-muted-foreground">
        Customize colors per mode. Edit a value to override it, or set it back
        to the default to clear the override, then Save.
      </p>
      <ColorEditor />
    </section>
  );
}
