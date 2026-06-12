import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { logActivity } from "@/lib/activity";
import { jsonError, readJson, asTrimmedString } from "@/lib/http";
import { placeListInBoard } from "@/lib/positioning";
import { boardInclude, serializeList } from "@/lib/serialize";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ listId: string }> };

/** Copy a list with all of its (non-archived) cards. Body: { name? }. */
export async function POST(req: Request, { params }: Params) {
  const { listId } = await params;
  const list = await prisma.list.findUnique({
    where: { id: listId },
    include: {
      cards: {
        where: { archived: false },
        orderBy: { position: "asc" },
        include: {
          labels: { select: { labelId: true } },
          checklists: { orderBy: { position: "asc" }, include: { items: { orderBy: { position: "asc" } } } },
        },
      },
    },
  });
  if (!list) return jsonError("List not found.", 404);

  const body = (await readJson(req)) ?? {};
  const name = asTrimmedString(body.name) ?? `${list.name} (copy)`;
  if (name.length > 120) return jsonError("List name is too long (max 120).");

  const newListId = await prisma.$transaction(async (tx) => {
    // Place the copy directly after the original among visible lists.
    const visible = await tx.list.findMany({
      where: { boardId: list.boardId, archived: false },
      orderBy: { position: "asc" },
      select: { id: true },
    });
    const originalIndex = visible.findIndex((l) => l.id === listId);
    const position = await placeListInBoard(tx, list.boardId, originalIndex === -1 ? visible.length : originalIndex + 1);
    const created = await tx.list.create({
      data: { boardId: list.boardId, name, wipLimit: list.wipLimit, position },
    });
    for (let i = 0; i < list.cards.length; i++) {
      const card = list.cards[i];
      await tx.card.create({
        data: {
          listId: created.id,
          title: card.title,
          position: (i + 1) * 1024,
          description: card.description,
          dueDate: card.dueDate,
          coverColor: card.coverColor,
          coverImage: card.coverImage,
          isTemplate: card.isTemplate,
          labels: { create: card.labels.map((l) => ({ labelId: l.labelId })) },
          checklists: {
            create: card.checklists.map((cl, j) => ({
              title: cl.title,
              position: (j + 1) * 1024,
              items: { create: cl.items.map((it, k) => ({ text: it.text, done: it.done, position: (k + 1) * 1024 })) },
            })),
          },
        },
      });
    }
    return created.id;
  });

  await logActivity(list.boardId, "list.copied", `Copied list "${list.name}" as "${name}"`);

  const full = await prisma.board.findUnique({ where: { id: list.boardId }, include: boardInclude });
  const newList = full!.lists.find((l) => l.id === newListId)!;
  return NextResponse.json(serializeList(newList), { status: 201 });
}
