import { prisma } from "@/lib/db";
import type { BoardSummary } from "@/lib/types";
import { HomeView } from "@/components/home/HomeView";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const boards = await prisma.board.findMany({
    orderBy: { updatedAt: "desc" },
    include: {
      lists: {
        where: { archived: false },
        select: {
          id: true,
          _count: { select: { cards: { where: { archived: false, isTemplate: false } } } },
        },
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
  return <HomeView initialBoards={summaries} />;
}
