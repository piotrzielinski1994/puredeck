import type { Meta, StoryObj } from "@storybook/react-vite";
import { SettingsView } from "@/components/workspace/settings-view";
import { frame, withWorkspace } from "@/test/stories";

const openSection =
  (name: string): Story["play"] =>
  async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("tab", { name }));
  };

const meta = {
  title: "Workspace/SettingsView",
  component: SettingsView,
  tags: ["autodocs"],
  decorators: [withWorkspace, frame("h-[36rem] w-[56rem] border")],
} satisfies Meta<typeof SettingsView>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Theme: Story = {};

export const Shortcuts: Story = {
  play: openSection("Shortcuts"),
};

export const Storage: Story = {
  play: openSection("Storage"),
};

export const Updates: Story = {
  play: openSection("Updates"),
};
