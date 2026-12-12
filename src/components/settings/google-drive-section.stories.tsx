import type { Meta, StoryObj } from "@storybook/react-vite";
import { GoogleDriveSection } from "@/components/settings/google-drive-section";
import type { GoogleAuth } from "@/lib/google/google-auth";
import { createInMemoryGoogleAuth } from "@/lib/google/in-memory-google-auth";
import { frame } from "@/test/stories";

const ACCOUNT = { email: "jane@example.com" };

const pendingAuth: GoogleAuth = {
  status: () => Promise.resolve(null),
  connect: () => new Promise(() => {}),
  disconnect: () => Promise.resolve(),
};

const clickConnect: Story["play"] = async ({ canvas, userEvent }) => {
  await userEvent.click(
    await canvas.findByRole("button", { name: "Connect Google Drive" }),
  );
};

const meta = {
  title: "Settings/GoogleDriveSection",
  component: GoogleDriveSection,
  tags: ["autodocs"],
  args: { auth: createInMemoryGoogleAuth() },
  argTypes: { auth: { control: false } },
  decorators: [frame("w-[32rem] px-6")],
} satisfies Meta<typeof GoogleDriveSection>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Disconnected: Story = {};

export const Connected: Story = {
  args: { auth: createInMemoryGoogleAuth({ account: ACCOUNT }) },
  parameters: { settings: { googleAccount: ACCOUNT } },
};

export const Connecting: Story = {
  args: { auth: pendingAuth },
  play: clickConnect,
};

export const ConnectFailed: Story = {
  args: {
    auth: createInMemoryGoogleAuth({
      onConnect: () => ({ ok: false, reason: "failed" }),
    }),
  },
  play: clickConnect,
};

export const Unconfigured: Story = {
  args: {
    auth: createInMemoryGoogleAuth({
      onConnect: () => ({ ok: false, reason: "unconfigured" }),
    }),
  },
  play: clickConnect,
};
