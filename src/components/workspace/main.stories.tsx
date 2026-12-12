import type { Meta, StoryObj } from "@storybook/react-vite";
import { Main } from "@/components/workspace/main";
import { SETTINGS_TAB_ID, studyTabId } from "@/lib/workspace/model";
import { frame, withWorkspace } from "@/test/stories";

const OPEN_TABS = ["spanish", studyTabId("capitals"), SETTINGS_TAB_ID];

const meta = {
  title: "Workspace/Main",
  component: Main,
  tags: ["autodocs"],
  decorators: [withWorkspace, frame("h-[32rem] w-[56rem] border")],
} satisfies Meta<typeof Main>;

export default meta;

type Story = StoryObj<typeof meta>;

export const NoDeckOpen: Story = {};

export const DeckTab: Story = {
  parameters: {
    settings: { openTabIds: OPEN_TABS, activeTabId: "spanish" },
  },
};

export const StudyTab: Story = {
  parameters: {
    settings: { openTabIds: OPEN_TABS, activeTabId: studyTabId("capitals") },
  },
};

export const SettingsTab: Story = {
  parameters: {
    settings: { openTabIds: OPEN_TABS, activeTabId: SETTINGS_TAB_ID },
  },
};
