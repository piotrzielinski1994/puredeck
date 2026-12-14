import {
  LogsPanelClear,
  LogsPanelList,
  LogsPanelSearch,
  LogsPanel as SharedLogsPanel,
  useIsMobile,
} from "@pziel/pureui";
import { useLogLines } from "@/components/workspace/workspace-context";

const LOG_KV_FIELDS = ["email"] as const;

export function LogsPanel() {
  const { logLines, clearLogLines } = useLogLines();
  const size = useIsMobile() ? "touch" : "default";

  return (
    <section
      aria-label="Logs"
      className="flex h-full min-h-0 flex-col overflow-hidden bg-muted/30 font-mono text-xs"
    >
      <SharedLogsPanel
        lines={logLines}
        kvFields={LOG_KV_FIELDS}
        onClear={clearLogLines}
      >
        <div className="flex shrink-0 items-center gap-1 border-b">
          <LogsPanelSearch
            className="w-full"
            size={size}
            placeholder="level:error email:jane ..."
          />
          <LogsPanelClear size={size} />
        </div>
        <LogsPanelList className="min-h-0 flex-1" />
      </SharedLogsPanel>
    </section>
  );
}
