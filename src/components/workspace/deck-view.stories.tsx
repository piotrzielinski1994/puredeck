import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { DeckView } from "@/components/workspace/deck-view";
import { EMPTY_DECK, frame, STORY_DECK } from "@/test/stories";

const meta = {
  title: "Workspace/DeckView",
  component: DeckView,
  tags: ["autodocs"],
  args: {
    deck: STORY_DECK,
    onStudy: fn(),
    onSaveDeck: fn(),
  },
  decorators: [frame("h-[28rem] w-[48rem] border")],
} satisfies Meta<typeof DeckView>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Populated: Story = {};

export const Empty: Story = {
  args: { deck: EMPTY_DECK },
};

export const ManyCards: Story = {
  args: {
    deck: {
      id: "numbers",
      name: "Numbers",
      cards: Array.from({ length: 40 }, (_, index) => ({
        id: `n-${index + 1}`,
        front: String(index + 1),
        back: `number ${index + 1}`,
      })),
    },
  },
};
