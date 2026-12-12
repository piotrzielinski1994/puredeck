import type { Meta, StoryObj } from "@storybook/react-vite";
import { StorageSection } from "@/components/settings/storage-section";
import { frame } from "@/test/stories";

const meta = {
  title: "Settings/StorageSection",
  component: StorageSection,
  tags: ["autodocs"],
  decorators: [frame("w-[40rem]")],
} satisfies Meta<typeof StorageSection>;

export default meta;

type Story = StoryObj<typeof meta>;

export const DefaultFolder: Story = {};

export const CustomFolder: Story = {
  parameters: {
    settings: { collectionPath: "C:/Users/demo/Documents/puredeck-decks" },
  },
};
