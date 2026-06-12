import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { logActivity } from "@/lib/activity";
import { jsonError, readJson, asTrimmedString } from "@/lib/http";
import { GRADIENTS, LABEL_COLORS } from "@/lib/palette";
import type { BoardSummary } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const boards = await prisma.board.findMany({
    orderBy: { updatedAt: "desc" },
    include: {
      lists: {
        where: { archived: false },
        select: { id: true, _count: { select: { cards: { where: { archived: false, isTemplate: false } } } } },
      },
    },
  });
  const summaries: BoardSummary[] = boards.map((b) => ({
    id: b.id,
    name: b.name,
    emoji: b.emoji,
    gradient: b.gradient,
    listCount: b.lists.length,
    cardCount: b.lists.reduce((n, l) => n + l._count.cards, 0),
    updatedAt: b.updatedAt.toISOString(),
  }));
  return NextResponse.json(summaries);
}

const DEFAULT_LABELS = [
  { name: "Priority", color: "red" },
  { name: "In review", color: "yellow" },
  { name: "Ready", color: "green" },
  { name: "Idea", color: "purple" },
];

export async function POST(req: Request) {
  const body = await readJson(req);
  if (!body) return jsonError("Invalid JSON body.");
  const name = asTrimmedString(body.name);
  if (!name) return jsonError("Board name is required.");
  if (name.length > 120) return jsonError("Board name is too long (max 120).");
  const gradient =
    typeof body.gradient === "string" && GRADIENTS.some((g) => g.key === body.gradient)
      ? body.gradient
      : GRADIENTS[Math.floor(Math.random() * GRADIENTS.length)].key;
  const emoji = typeof body.emoji === "string" && body.emoji.trim() !== "" ? body.emoji.trim().slice(0, 8) : null;

  const withDefaults = body.withDefaults !== false; // default lists + labels on

  const board = await prisma.board.create({
    data: {
      name,
      emoji,
      gradient,
      ...(withDefaults
        ? {
            labels: { create: DEFAULT_LABELS.filter((l) => LABEL_COLORS.some((c) => c.key === l.color)) },
            lists: {
              create: [
                { name: "To do", position: 1024 },
                { name: "Doing", position: 2048 },
                { name: "Done", position: 3072 },
              ],
            },
          }
        : {}),
    },
  });
  await logActivity(board.id, "board.created", `Created board "${board.name}"`);
  return NextResponse.json({ id: board.id, name: board.name, emoji: board.emoji, gradient: board.gradient }, { status: 201 });
}
