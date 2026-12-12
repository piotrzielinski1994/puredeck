import type { Meta, StoryObj } from "@storybook/react-vite";
import { WorkspaceLayout } from "@/components/workspace/workspace-layout";
import { SETTINGS_TAB_ID, studyTabId } from "@/lib/workspace/model";
import { frame, STORY_LOG_LINES, withWorkspace } from "@/test/stories";

const OPEN_TABS = ["spanish", studyTabId("capitals"), SETTINGS_TAB_ID];

const meta = {
  title: "Workspace/WorkspaceLayout",
  component: WorkspaceLayout,
  tags: ["autodocs"],
  decorators: [withWorkspace, frame("h-[40rem] w-full border")],
  parameters: {
    layout: "fullscreen",
    settings: { openTabIds: OPEN_TABS, activeTabId: "spanish" },
    workspace: { logLines: STORY_LOG_LINES },
  },
} satisfies Meta<typeof WorkspaceLayout>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Desktop: Story = {};

export const SidebarCollapsed: Story = {
  parameters: {
    settings: {
      openTabIds: OPEN_TABS,
      activeTabId: "spanish",
      sidebarCollapsed: true,
    },
  },
};

export const WithLogsPanel: Story = {
  parameters: {
    settings: {
      openTabIds: OPEN_TABS,
      activeTabId: "spanish",
      logsPanelOpen: true,
    },
  },
};

export const NoTabs: Story = {
  parameters: { settings: { openTabIds: [], activeTabId: null } },
};
