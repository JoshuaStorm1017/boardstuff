/**
 * BoardStuff seed — creates the "Welcome to BoardStuff" demo board so the app
 * demos instantly. Idempotent: re-running `npm run setup` won't duplicate it.
 */

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const GAP = 1024;
const DAY = 86400000;

function at(hour: number, daysFromNow: number): Date {
  const d = new Date(Date.now() + daysFromNow * DAY);
  d.setHours(hour, 0, 0, 0);
  return d;
}

async function main() {
  const existing = await prisma.board.findFirst({
    where: { name: "Welcome to BoardStuff" },
  });
  if (existing) {
    console.log("Demo board already present — skipping seed.");
    return;
  }

  const board = await prisma.board.create({
    data: {
      name: "Welcome to BoardStuff",
      emoji: "👋",
      gradient: "dusk",
      labels: {
        create: [
          { name: "Getting started", color: "green" },
          { name: "Power feature", color: "purple" },
          { name: "Tip", color: "yellow" },
          { name: "Keyboard", color: "blue" },
          { name: "Important", color: "red" },
        ],
      },
    },
    include: { labels: true },
  });

  const label = (name: string) => board.labels.find((l) => l.name === name)!.id;

  const todo = await prisma.list.create({
    data: { boardId: board.id, name: "To do", position: GAP },
  });
  const doing = await prisma.list.create({
    data: { boardId: board.id, name: "Doing", position: GAP * 2, wipLimit: 3 },
  });
  const done = await prisma.list.create({
    data: { boardId: board.id, name: "Done", position: GAP * 3 },
  });

  // --- To do ---------------------------------------------------------
  await prisma.card.create({
    data: {
      listId: todo.id,
      title: "Drag me to another list",
      position: GAP,
      description:
        "Pick this card up and drop it in **Doing**. Moves are optimistic — the UI updates instantly and the position persists.\n\nDrag lists by their header to reorder whole columns too.",
      labels: { create: [{ labelId: label("Getting started") }] },
    },
  });

  await prisma.card.create({
    data: {
      listId: todo.id,
      title: "Open the quick switcher with ⌘K",
      position: GAP * 2,
      description:
        "Press **Cmd-K** (or Ctrl-K) anywhere to search every board and card. Hit Enter to jump straight there.",
      labels: { create: [{ labelId: label("Keyboard") }, { labelId: label("Tip") }] },
    },
  });

  await prisma.card.create({
    data: {
      listId: todo.id,
      title: "This card is overdue on purpose",
      position: GAP * 3,
      dueDate: at(9, -2),
      description:
        "Overdue cards get a red due badge on the card face. Cards due within 48 hours show amber. Try the **Calendar** view to see everything laid out by date.",
      labels: { create: [{ labelId: label("Important") }] },
    },
  });

  await prisma.card.create({
    data: {
      listId: todo.id,
      title: "Filter this board",
      position: GAP * 4,
      dueDate: at(17, 1),
      description:
        "Use the filter bar to combine label, due-date and text filters. Try **Overdue** + the `Important` label.",
      labels: { create: [{ labelId: label("Tip") }] },
    },
  });

  // --- Doing ---------------------------------------------------------
  await prisma.card.create({
    data: {
      listId: doing.id,
      title: "Check off this checklist",
      position: GAP,
      dueDate: at(17, 2),
      coverColor: "#0c8599",
      description:
        "Checklists show a progress bar on the card face. The **Doing** list has a WIP limit of 3 — drop a fourth card in and watch it complain.",
      labels: { create: [{ labelId: label("Getting started") }] },
      checklists: {
        create: [
          {
            title: "Things to try",
            position: GAP,
            items: {
              create: [
                { text: "Check an item off", done: true, position: GAP },
                { text: "Add your own item", done: false, position: GAP * 2 },
                { text: "Watch the progress bar move", done: false, position: GAP * 3 },
              ],
            },
          },
        ],
      },
    },
  });

  await prisma.card.create({
    data: {
      listId: doing.id,
      title: "Write markdown descriptions",
      position: GAP * 2,
      description:
        "# Markdown works\n\nDescriptions render **bold**, *italic*, `code`, [links](https://example.com), lists and more:\n\n- bullets\n- like\n- this\n\n> and blockquotes\n\n```\neven code blocks\n```",
      labels: { create: [{ labelId: label("Power feature") }] },
    },
  });

  // --- Done ----------------------------------------------------------
  await prisma.card.create({
    data: {
      listId: done.id,
      title: "Export this board — your data is never stuck here",
      position: GAP,
      coverColor: "#2f9e44",
      description:
        "Board menu → **Export** gives you JSON (re-importable, round-trips exactly), Markdown, or CSV. Unlimited boards, every feature on, all of it on your own machine.",
      labels: { create: [{ labelId: label("Power feature") }] },
    },
  });

  await prisma.card.create({
    data: {
      listId: done.id,
      title: "Install BoardStuff",
      position: GAP * 2,
      description: "`npm install && npm run setup && npm run dev` — that was it. No accounts, no cloud, no telemetry.",
      labels: { create: [{ labelId: label("Getting started") }] },
      checklists: {
        create: [
          {
            title: "Setup",
            position: GAP,
            items: {
              create: [
                { text: "npm install", done: true, position: GAP },
                { text: "npm run setup", done: true, position: GAP * 2 },
                { text: "npm run dev", done: true, position: GAP * 3 },
              ],
            },
          },
        ],
      },
    },
  });

  // A card template to show off the templates feature.
  await prisma.card.create({
    data: {
      listId: todo.id,
      title: "Bug report",
      position: GAP * 100,
      isTemplate: true,
      description:
        "**Steps to reproduce**\n\n1. \n2. \n\n**Expected**\n\n**Actual**\n",
      labels: { create: [{ labelId: label("Important") }] },
      checklists: {
        create: [
          {
            title: "Triage",
            position: GAP,
            items: {
              create: [
                { text: "Reproduce locally", done: false, position: GAP },
                { text: "Find the cause", done: false, position: GAP * 2 },
                { text: "Fix + verify", done: false, position: GAP * 3 },
              ],
            },
          },
        ],
      },
    },
  });

  await prisma.activity.create({
    data: {
      boardId: board.id,
      type: "board.created",
      message: 'Created board "Welcome to BoardStuff"',
    },
  });

  console.log(`Seeded demo board "${board.name}" (${board.id}).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
