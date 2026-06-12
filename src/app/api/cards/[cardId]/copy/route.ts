import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { logActivity } from "@/lib/activity";
import { jsonError, readJson, asTrimmedString } from "@/lib/http";
import { placeCardInList } from "@/lib/positioning";
import { cardInclude, serializeCard } from "@/lib/serialize";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ cardId: string }> };

/** Copy a card (deep: labels, checklists, cover, due). Body: { toListId?, title? }. */
export async function POST(req: Request, { params }: Params) {
  const { cardId } = await params;
  const card = await prisma.card.findUnique({
    where: { id: cardId },
    include: { ...cardInclude, list: { select: { boardId: true, name: true } } },
  });
  if (!card) return jsonError("Card not found.", 404);

  const body = (await readJson(req)) ?? {};
  const toListId = typeof body.toListId === "string" ? body.toListId : card.listId;
  const destList = await prisma.list.findUnique({ where: { id: toListId } });
  if (!destList) return jsonError("Destination list not found.", 404);
  if (destList.boardId !== card.list.boardId) return jsonError("Cannot copy a card to another board.");
  const title = asTrimmedString(body.title) ?? `${card.title} (copy)`;
  if (title.length > 300) return jsonError("Card title is too long (max 300).");

  const copy = await prisma.$transaction(async (tx) => {
    const visibleCount = await tx.card.count({ where: { listId: toListId, archived: false, isTemplate: false } });
    const position = await placeCardInList(tx, toListId, visibleCount);
    return tx.card.create({
      data: {
        listId: toListId,
        title,
        position,
        description: card.description,
        dueDate: card.dueDate,
        coverColor: card.coverColor,
        coverImage: card.coverImage,
        isTemplate: false,
        labels: { create: card.labels.map((l) => ({ labelId: l.labelId })) },
        checklists: {
          create: card.checklists.map((cl, i) => ({
            title: cl.title,
            position: (i + 1) * 1024,
            items: { create: cl.items.map((it, j) => ({ text: it.text, done: it.done, position: (j + 1) * 1024 })) },
          })),
        },
      },
      include: cardInclude,
    });
  });

  await logActivity(card.list.boardId, "card.copied", `Copied "${card.title}" to ${destList.name}`, copy.id);
  return NextResponse.json(serializeCard(copy), { status: 201 });
}
