import { expect, type Page, test } from "@playwright/test";

type Box = { x: number; y: number; width: number; height: number };
type GradeName = "Again" | "Hard" | "Good" | "Easy";

const GRADE_NAMES: readonly GradeName[] = ["Again", "Hard", "Good", "Easy"];
const TOLERANCE = 1;

const flipCard = (page: Page) =>
  page.getByRole("button", { name: "Flip card", exact: true });

const gradeButton = (page: Page, name: GradeName) =>
  page.getByRole("button", { name, exact: true });

async function openStudy(page: Page): Promise<void> {
  await page.goto("/");
  const viewport = page.viewportSize();
  if (viewport !== null && viewport.width < 768) {
    await page.getByRole("button", { name: "Open menu" }).click();
  }
  await page.getByText("Spanish").click();
  await page.getByRole("button", { name: "Study", exact: true }).click();
  await expect(flipCard(page)).toHaveText("hola");
}

async function flip(page: Page): Promise<void> {
  await flipCard(page).click();
  await expect(gradeButton(page, "Again")).toBeVisible();
}

async function boxOf(locator: ReturnType<Page["getByRole"]>): Promise<Box> {
  const box = await locator.boundingBox();
  if (box === null) {
    throw new Error("element has no bounding box");
  }
  return box;
}

async function gradeBoxes(page: Page): Promise<Record<GradeName, Box>> {
  const entries = await Promise.all(
    GRADE_NAMES.map(
      async (name) => [name, await boxOf(gradeButton(page, name))] as const,
    ),
  );
  return Object.fromEntries(entries) as Record<GradeName, Box>;
}

const right = (box: Box) => box.x + box.width;
const bottom = (box: Box) => box.y + box.height;

function expectNarrow(boxes: Record<GradeName, Box>): void {
  const { Again, Hard, Good, Easy } = boxes;
  expect(Math.abs(Good.y - Hard.y)).toBeLessThanOrEqual(TOLERANCE);
  expect(Math.abs(Easy.y - Hard.y)).toBeLessThanOrEqual(TOLERANCE);
  expect(Hard.x).toBeLessThan(Good.x);
  expect(Good.x).toBeLessThan(Easy.x);
  expect(Math.abs(Good.width - Hard.width)).toBeLessThanOrEqual(TOLERANCE);
  expect(Math.abs(Easy.width - Hard.width)).toBeLessThanOrEqual(TOLERANCE);
  expect(Again.y).toBeGreaterThanOrEqual(
    Math.max(bottom(Hard), bottom(Good), bottom(Easy)) - TOLERANCE,
  );
  expect(Math.abs(Again.x - Hard.x)).toBeLessThanOrEqual(TOLERANCE);
  expect(Math.abs(right(Again) - right(Easy))).toBeLessThanOrEqual(TOLERANCE);
}

function expectWide(boxes: Record<GradeName, Box>, card: Box): void {
  const { Again, Hard, Good, Easy } = boxes;
  for (const box of [Hard, Good, Easy]) {
    expect(Math.abs(box.y - Again.y)).toBeLessThanOrEqual(TOLERANCE);
  }
  expect(Again.x).toBeLessThan(Hard.x);
  expect(Hard.x).toBeLessThan(Good.x);
  expect(Good.x).toBeLessThan(Easy.x);
  const rowCenter = (Again.x + right(Easy)) / 2;
  const cardCenter = card.x + card.width / 2;
  expect(Math.abs(rowCenter - cardCenter)).toBeLessThanOrEqual(TOLERANCE);
}

async function expectNoGradeButtons(page: Page): Promise<void> {
  for (const name of GRADE_NAMES) {
    await expect(gradeButton(page, name)).toHaveCount(0);
  }
}

test.describe("study grade layout on a narrow viewport (F2 AC-001)", () => {
  test("should place Hard Good Easy on row 1 and Again alone across row 2 if the viewport is 360 px wide (TC-001)", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await openStudy(page);
    await flip(page);

    expectNarrow(await gradeBoxes(page));
  });

  test("should place Hard Good Easy on row 1 and Again alone across row 2 if the viewport is 767 px wide (TC-002)", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 767, height: 800 });
    await openStudy(page);
    await flip(page);

    expectNarrow(await gradeBoxes(page));
  });
});

test.describe("study grade layout on a wide viewport (F2 AC-002)", () => {
  test("should keep Again Hard Good Easy in one row centered under the card if the viewport is 1280 px wide (TC-003)", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openStudy(page);
    await flip(page);

    expectWide(await gradeBoxes(page), await boxOf(flipCard(page)));
  });

  test("should keep Again Hard Good Easy in one row centered under the card if the viewport is 768 px wide (TC-004)", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 768, height: 800 });
    await openStudy(page);
    await flip(page);

    expectWide(await gradeBoxes(page), await boxOf(flipCard(page)));
  });
});

test.describe("study grade grid fits a phone (F2 AC-003)", () => {
  for (const width of [360, 400]) {
    test(`should fit the grade grid inside the card and the viewport with finger-sized buttons if the viewport is ${width} px wide (${width === 360 ? "TC-005" : "TC-006"})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await openStudy(page);
      await flip(page);

      const boxes = Object.values(await gradeBoxes(page));
      const card = await boxOf(flipCard(page));
      const gridLeft = Math.min(...boxes.map((box) => box.x));
      const gridRight = Math.max(...boxes.map(right));
      expect(gridRight - gridLeft).toBeLessThanOrEqual(card.width + TOLERANCE);
      for (const box of boxes) {
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(right(box)).toBeLessThanOrEqual(width);
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(box.width).toBeGreaterThanOrEqual(80);
      }
      const scrollWidth = await page.evaluate(
        () => document.documentElement.scrollWidth,
      );
      expect(scrollWidth).toBeLessThanOrEqual(width);
    });
  }
});

test.describe("study grade order for keyboard and screen reader (F2 AC-004)", () => {
  test("should focus Again Hard Good Easy in this order on Tab from the card if the viewport is 360 px wide (TC-007)", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await openStudy(page);
    await flip(page);

    await flipCard(page).focus();
    for (const name of GRADE_NAMES) {
      await page.keyboard.press("Tab");
      await expect(gradeButton(page, name)).toBeFocused();
    }
  });
});

test.describe("study grade log on a narrow viewport (F2 AC-005)", () => {
  test("should emit one study flip and one study grade line and nothing else if Again is tapped at 360 px (TC-009)", async ({
    page,
  }) => {
    const lines: { level: string; text: string }[] = [];
    page.on("console", (message) => {
      if (/^[a-z]+: /.test(message.text())) {
        lines.push({ level: message.type(), text: message.text() });
      }
    });
    await page.setViewportSize({ width: 360, height: 800 });
    await openStudy(page);

    const start = lines.length;
    await flip(page);
    await gradeButton(page, "Again").click();
    await expect
      .poll(() =>
        lines.slice(start).some((line) => line.text.startsWith("study: grade")),
      )
      .toBe(true);

    const fresh = lines.slice(start);
    expect(fresh).toHaveLength(2);
    expect(fresh[0].level).toBe("info");
    expect(fresh[0].text).toMatch(/^study: flip card=\S+$/);
    const cardId = fresh[0].text.slice("study: flip card=".length);
    expect(fresh[1].level).toBe("info");
    expect(
      fresh[1].text.startsWith(`study: grade card=${cardId} grade=Again`),
    ).toBe(true);
  });
});

test.describe("study grade layout follows a resize across 768 px (F2 AC-006)", () => {
  test("should keep the same card and switch the grade layout if the window is resized 1280 to 360 to 1280 px (TC-010)", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openStudy(page);
    await flip(page);

    await page.setViewportSize({ width: 360, height: 800 });
    await expect(flipCard(page)).toHaveText("hola");
    await expectNoGradeButtons(page);
    await flip(page);
    expectNarrow(await gradeBoxes(page));

    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(flipCard(page)).toHaveText("hola");
    await expectNoGradeButtons(page);
    await flip(page);
    expectWide(await gradeBoxes(page), await boxOf(flipCard(page)));
  });
});

test.describe("study grade grid after an Again requeue (F2 AC-001 AC-007)", () => {
  test("should show the next card front without grade buttons and the narrow grid once flipped if Again is tapped at 360 px (TC-012)", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await openStudy(page);
    await flip(page);

    await gradeButton(page, "Again").click();

    await expect(flipCard(page)).toHaveText("gato");
    await expectNoGradeButtons(page);
    await flip(page);
    expectNarrow(await gradeBoxes(page));
  });
});
