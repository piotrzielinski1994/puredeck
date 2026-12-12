import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { StudyView } from "@/components/workspace/study-view";
import {
  EMPTY_DECK,
  frame,
  reviewedUntilNextDay,
  STORY_DECK,
  STORY_NOW,
  scheduledNextDay,
} from "@/test/stories";

const meta = {
  title: "Workspace/StudyView",
  component: StudyView,
  tags: ["autodocs"],
  args: {
    deck: STORY_DECK,
    reviews: {},
    onGrade: fn(scheduledNextDay),
    now: STORY_NOW,
  },
  decorators: [frame("h-[32rem] w-[48rem] border")],
} satisfies Meta<typeof StudyView>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Front: Story = {};

export const Flipped: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      await canvas.findByRole("button", { name: "Flip card" }),
    );
  },
};

export const SessionSummary: Story = {
  args: {
    deck: { ...STORY_DECK, cards: STORY_DECK.cards.slice(0, 1) },
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      await canvas.findByRole("button", { name: "Flip card" }),
    );
    await userEvent.click(await canvas.findByRole("button", { name: "Good" }));
  },
};

export const AllCaughtUp: Story = {
  args: { reviews: reviewedUntilNextDay(STORY_DECK) },
};

export const NoCards: Story = {
  args: { deck: EMPTY_DECK },
};
