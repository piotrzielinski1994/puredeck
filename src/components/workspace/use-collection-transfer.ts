import { toast } from "sonner";
import { useWorkspace } from "@/components/workspace/workspace-context";
import {
  exportCollection,
  importCollection,
} from "@/lib/deck/import-export/collection-transfer";

export function useCollectionTransfer() {
  const { decks, importDecks } = useWorkspace();

  const exportToFile = async (): Promise<void> => {
    const result = await exportCollection(decks);
    if (result.kind === "done") {
      toast(`Exported ${result.count} decks.`);
      return;
    }
    if (result.kind === "error") {
      toast.error(result.message);
    }
  };

  const importFromFile = async (): Promise<void> => {
    const result = await importCollection();
    if (result.kind === "cancelled") {
      return;
    }
    if (result.kind === "error") {
      toast.error(result.message);
      return;
    }
    importDecks(result.decks, result.path);
  };

  return { exportToFile, importFromFile };
}
