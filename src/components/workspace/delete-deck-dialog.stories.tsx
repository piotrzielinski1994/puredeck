import { Button } from "@pziel/pureui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { DeleteDeckDialog } from "@/components/workspace/delete-deck-dialog";
import { useWorkspace } from "@/components/workspace/workspace-context";
import { OnMount, withWorkspace } from "@/test/stories";

function DeleteTrigger() {
  const { requestDeleteDeck } = useWorkspace();
  return (
    <Button
      type="button"
      variant="outline"
      onClick={() => requestDeleteDeck("capitals")}
    >
      Delete Capitals
    </Button>
  );
}

const meta = {
  title: "Workspace/DeleteDeckDialog",
  component: DeleteDeckDialog,
  tags: ["autodocs"],
  decorators: [withWorkspace],
} satisfies Meta<typeof DeleteDeckDialog>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Open: Story = {
  render: () => (
    <OnMount run={(workspace) => workspace.requestDeleteDeck("spanish")}>
      <DeleteDeckDialog />
    </OnMount>
  ),
};

export const FromTrigger: Story = {
  render: () => (
    <>
      <DeleteTrigger />
      <DeleteDeckDialog />
    </>
  ),
};
