import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { CardGrid } from "@/components/workspace/card-grid";
import { frame, STORY_DECK } from "@/test/stories";

const meta = {
  title: "Workspace/CardGrid",
  component: CardGrid,
  tags: ["autodocs"],
  args: {
    cards: STORY_DECK.cards,
    onEditCard: fn(),
    onRemoveCard: fn(),
    onAddCard: fn(),
  },
  decorators: [frame("w-[40rem]")],
} satisfies Meta<typeof CardGrid>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Populated: Story = {};

export const Empty: Story = {
  args: { cards: [] },
};

export const ThousandsOfCards: Story = {
  args: {
    cards: Array.from({ length: 3000 }, (_, index) => ({
      id: `many-${index}`,
      front: `front ${index}`,
      back: `back ${index}`,
    })),
  },
  decorators: [frame("h-[30rem]")],
};

export const LongText: Story = {
  args: {
    cards: [
      {
        id: "long-1",
        front:
          "photosynthesis (the full light-dependent and Calvin cycle stages)",
        back: "the process by which green plants turn light, water and carbon dioxide into glucose and oxygen",
      },
      {
        id: "long-2",
        front: "mitochondria",
        back: "the powerhouse of the cell",
      },
    ],
  },
};
