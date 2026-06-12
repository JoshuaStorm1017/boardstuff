import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { logActivity } from "@/lib/activity";
import { jsonError, readJson } from "@/lib/http";
import { placeCardInList } from "@/lib/positioning";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ cardId: string }> };

/**
 * THE move endpoint — same-list reorders and cross-list moves.
 * Body: { toListId, toIndex } where toIndex is the desired final index among
 * the destination's VISIBLE cards, with the moving card excluded (i.e. exactly
 * what a drag-and-drop UI computes after the card leaves its old slot).
 */
export async function POST(req: Request, { params }: Params) {
  const { cardId } = await params;
  const card = await prisma.card.findUnique({
    where: { id: cardId },
    include: { list: { select: { id: true, name: true, boardId: true } } },
  });
  if (!card) return jsonError("Card not found.", 404);

  const body = await readJson(req);
  if (!body) return jsonError("Invalid JSON body.");
  const toListId = typeof body.toListId === "string" ? body.toListId : card.listId;
  if (typeof body.toIndex !== "number") return jsonError("toIndex (number) is required.");
  const toIndex = body.toIndex;

  const destList = await prisma.list.findUnique({ where: { id: toListId } });
  if (!destList) return jsonError("Destination list not found.", 404);
  if (destList.boardId !== card.list.boardId) return jsonError("Cannot move a card to another board.");

  const result = await prisma.$transaction(async (tx) => {
    const position = await placeCardInList(tx, toListId, toIndex, cardId);
    const updated = await tx.card.update({
      where: { id: cardId },
      data: { listId: toListId, position },
    });
    return updated;
  });

  if (toListId !== card.listId) {
    await logActivity(
      card.list.boardId,
      "card.moved",
      `Moved "${card.title}" from ${card.list.name} to ${destList.name}`,
      cardId
    );
  }

  return NextResponse.json({ id: cardId, listId: result.listId, position: result.position });
}
