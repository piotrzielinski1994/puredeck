import { type KeyboardEvent, useState } from "react";
import { log } from "@/lib/logging/log";
import { parseSessionSize } from "@/lib/settings/settings";
import { useSettings } from "@/lib/settings/settings-context";

export function StudySection() {
  const { settings, saveSessionSize } = useSettings();
  const [draft, setDraft] = useState(String(settings.sessionSize));
  const [isInvalid, setIsInvalid] = useState(false);

  const commit = (): void => {
    const parsed = parseSessionSize(draft);
    if (parsed === null) {
      setIsInvalid(true);
      log.warn("settings: session size rejected");
      return;
    }
    setIsInvalid(false);
    setDraft(String(parsed));
    if (parsed !== settings.sessionSize) {
      saveSessionSize(parsed);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === "Enter") {
      event.currentTarget.blur();
    }
  };

  return (
    <section className="flex flex-col gap-1 p-6">
      <h2 className="text-lg font-medium">Study</h2>
      <p className="text-sm text-muted-foreground">
        How many cards one study session takes.
      </p>
      <div className="mt-3 flex flex-col gap-1">
        <label htmlFor="session-size" className="text-sm font-medium">
          Cards per session
        </label>
        <input
          id="session-size"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={draft}
          aria-invalid={isInvalid}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={handleKeyDown}
          className="min-h-11 w-32 rounded-md border bg-background px-3 py-1.5 text-sm outline-none focus-visible:ring-1 focus-visible:ring-ring md:min-h-0"
        />
        {isInvalid ? (
          <p role="alert" className="text-sm text-destructive">
            Enter a whole number from 1 to 999.
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">
            Whole number from 1 to 999.
          </p>
        )}
      </div>
    </section>
  );
}
