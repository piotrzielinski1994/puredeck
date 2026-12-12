import type { Meta, StoryObj } from "@storybook/react-vite";
import { ThemeSection } from "@/components/settings/theme-section";
import { frame } from "@/test/stories";

const meta = {
  title: "Settings/ThemeSection",
  component: ThemeSection,
  tags: ["autodocs"],
  decorators: [frame("w-[40rem]")],
} satisfies Meta<typeof ThemeSection>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Light: Story = {
  parameters: { settings: { theme: { mode: "light" } } },
};

export const Dark: Story = {
  parameters: { settings: { theme: { mode: "dark" } } },
};

export const FollowSystem: Story = {
  parameters: { settings: { theme: { mode: "system" } } },
};

export const CustomColors: Story = {
  parameters: {
    settings: {
      theme: {
        mode: "light",
        colors: {
          light: {
            tokens: { primary: "oklch(0.55 0.2 260)" },
            editor: { string: "oklch(0.5 0.15 150)" },
          },
          dark: { tokens: {}, editor: {} },
        },
      },
    },
  },
};
