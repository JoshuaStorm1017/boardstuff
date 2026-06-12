import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { logActivity } from "@/lib/activity";
import { jsonError, readJson } from "@/lib/http";
import { placeCardInList } from "@/lib/positioning";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ listId: string }> };

/** Move ALL visible cards in this list to another list (appended, order kept). Body: { targetListId }. */
export async function POST(req: Request, { params }: Params) {
  const { listId } = await params;
  const list = await prisma.list.findUnique({ where: { id: listId } });
  if (!list) return jsonError("List not found.", 404);
  const body = await readJson(req);
  if (!body || typeof body.targetListId !== "string") return jsonError("targetListId is required.");
  const target = await prisma.list.findUnique({ where: { id: body.targetListId } });
  if (!target) return jsonError("Target list not found.", 404);
  if (target.boardId !== list.boardId) return jsonError("Target list is on another board.");
  if (target.id === list.id) return jsonError("Target list is the same list.");

  const moved = await prisma.$transaction(async (tx) => {
    const cards = await tx.card.findMany({
      where: { listId, archived: false, isTemplate: false },
      orderBy: { position: "asc" },
    });
    for (const card of cards) {
      const visibleCount = await tx.card.count({
        where: { listId: target.id, archived: false, isTemplate: false },
      });
      const position = await placeCardInList(tx, target.id, visibleCount, card.id);
      await tx.card.update({ where: { id: card.id }, data: { listId: target.id, position } });
    }
    return cards.length;
  });

  if (moved > 0) {
    await logActivity(
      list.boardId,
      "list.cards-moved",
      `Moved ${moved} card${moved === 1 ? "" : "s"} from ${list.name} to ${target.name}`
    );
  }
  return NextResponse.json({ moved });
}
