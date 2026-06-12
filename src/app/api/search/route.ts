import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import type { SearchResult } from "@/lib/types";

export const dynamic = "force-dynamic";

/** GET /api/search?q=... — boards by name, cards by title/description. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") ?? "").trim();
  if (q === "") return NextResponse.json([] satisfies SearchResult[]);

  const [boards, cards] = await Promise.all([
    prisma.board.findMany({
      where: { name: { contains: q } },
      orderBy: { updatedAt: "desc" },
      take: 8,
    }),
    prisma.card.findMany({
      where: {
        isTemplate: false,
        OR: [{ title: { contains: q } }, { description: { contains: q } }],
      },
      include: { list: { select: { name: true, archived: true, board: { select: { id: true, name: true, emoji: true } } } } },
      orderBy: { updatedAt: "desc" },
      take: 20,
    }),
  ]);

  const results: SearchResult[] = [
    ...boards.map((b) => ({
      kind: "board" as const,
      id: b.id,
      name: b.name,
      emoji: b.emoji,
      gradient: b.gradient,
    })),
    ...cards.map((c) => ({
      kind: "card" as const,
      id: c.id,
      title: c.title,
      boardId: c.list.board.id,
      boardName: c.list.board.name,
      boardEmoji: c.list.board.emoji,
      listName: c.list.name,
      archived: c.archived || c.list.archived,
    })),
  ];
  return NextResponse.json(results);
}
