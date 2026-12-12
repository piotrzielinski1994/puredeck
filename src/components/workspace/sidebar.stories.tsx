import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Sidebar } from "@/components/workspace/sidebar";
import { frame, OnMount, withWorkspace } from "@/test/stories";

const meta = {
  title: "Workspace/Sidebar",
  component: Sidebar,
  tags: ["autodocs"],
  args: { onNavigate: fn() },
  decorators: [withWorkspace, frame("h-[32rem] w-64 border")],
  parameters: {
    settings: { openTabIds: ["spanish"], activeTabId: "spanish" },
  },
} satisfies Meta<typeof Sidebar>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Populated: Story = {};

export const Empty: Story = {
  parameters: {
    workspace: { decks: [] },
    settings: { openTabIds: [], activeTabId: null },
  },
};

export const Renaming: Story = {
  render: (args) => (
    <OnMount run={(workspace) => workspace.beginRename("capitals")}>
      <Sidebar {...args} />
    </OnMount>
  ),
};
