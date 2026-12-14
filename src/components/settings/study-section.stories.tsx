import type { Meta, StoryObj } from "@storybook/react-vite";
import { StudySection } from "@/components/settings/study-section";
import { frame } from "@/test/stories";

const meta = {
  title: "Settings/StudySection",
  component: StudySection,
  tags: ["autodocs"],
  decorators: [frame("w-[40rem]")],
} satisfies Meta<typeof StudySection>;

export default meta;

type Story = StoryObj<typeof meta>;

export const DefaultSize: Story = {};

export const CustomSize: Story = {
  parameters: {
    settings: { sessionSize: 25 },
  },
};
