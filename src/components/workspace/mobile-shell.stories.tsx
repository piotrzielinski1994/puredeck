import type { Meta, StoryObj } from "@storybook/react-vite";
import { MobileShell } from "@/components/workspace/mobile-shell";
import { frame, STORY_LOG_LINES, withWorkspace } from "@/test/stories";

const meta = {
  title: "Workspace/MobileShell",
  component: MobileShell,
  tags: ["autodocs"],
  decorators: [withWorkspace, frame("h-[40rem] w-[24rem] border")],
  parameters: {
    settings: { openTabIds: ["spanish"], activeTabId: "spanish" },
    workspace: { logLines: STORY_LOG_LINES },
  },
} satisfies Meta<typeof MobileShell>;

export default meta;

type Story = StoryObj<typeof meta>;

export const DeckOpen: Story = {};

export const NoDeckOpen: Story = {
  parameters: { settings: { openTabIds: [], activeTabId: null } },
};

export const DrawerOpen: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      await canvas.findByRole("button", { name: "Open menu" }),
    );
  },
};

export const LogsOpen: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Logs" }));
  },
};
