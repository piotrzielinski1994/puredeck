import type { Meta, StoryObj } from "@storybook/react-vite";
import { ContentTabs } from "@/components/workspace/content-tabs";
import { SETTINGS_TAB_ID, studyTabId } from "@/lib/workspace/model";
import { frame, withWorkspace } from "@/test/stories";

const OPEN_TABS = ["spanish", studyTabId("capitals"), "verbs", SETTINGS_TAB_ID];

const meta = {
  title: "Workspace/ContentTabs",
  component: ContentTabs,
  tags: ["autodocs"],
  decorators: [withWorkspace, frame("w-[48rem] border")],
  parameters: {
    settings: { openTabIds: OPEN_TABS, activeTabId: "spanish" },
  },
} satisfies Meta<typeof ContentTabs>;

export default meta;

type Story = StoryObj<typeof meta>;

export const DeckActive: Story = {};

export const SettingsActive: Story = {
  parameters: {
    settings: { openTabIds: OPEN_TABS, activeTabId: SETTINGS_TAB_ID },
  },
};

export const SingleTab: Story = {
  parameters: {
    settings: { openTabIds: ["capitals"], activeTabId: "capitals" },
  },
};

export const NoTabs: Story = {
  parameters: { settings: { openTabIds: [], activeTabId: null } },
};
