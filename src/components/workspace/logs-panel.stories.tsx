import type { Meta, StoryObj } from "@storybook/react-vite";
import { LogsPanel } from "@/components/workspace/logs-panel";
import { frame, STORY_LOG_LINES, withWorkspace } from "@/test/stories";

const meta = {
  title: "Workspace/LogsPanel",
  component: LogsPanel,
  tags: ["autodocs"],
  decorators: [withWorkspace, frame("h-80 w-[48rem] border")],
  parameters: { workspace: { logLines: STORY_LOG_LINES } },
} satisfies Meta<typeof LogsPanel>;

export default meta;

type Story = StoryObj<typeof meta>;

export const WithLines: Story = {};

export const Empty: Story = {
  parameters: { workspace: { logLines: [] } },
};

export const Filtered: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(
      await canvas.findByRole("searchbox", { name: "Search logs" }),
      "level:info tabs",
    );
  },
};

export const NoMatches: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(
      await canvas.findByRole("searchbox", { name: "Search logs" }),
      "nothing-matches-this",
    );
  },
};
