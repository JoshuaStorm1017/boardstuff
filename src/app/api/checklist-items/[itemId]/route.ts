import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { logActivity } from "@/lib/activity";
import { jsonError, readJson, asTrimmedString } from "@/lib/http";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ itemId: string }> };

export async function PATCH(req: Request, { params }: Params) {
  const { itemId } = await params;
  const item = await prisma.checklistItem.findUnique({
    where: { id: itemId },
    include: {
      checklist: {
        include: {
          items: { select: { id: true, done: true } },
          card: { include: { list: { select: { boardId: true } } } },
        },
      },
    },
  });
  if (!item) return jsonError("Item not found.", 404);
  const body = await readJson(req);
  if (!body) return jsonError("Invalid JSON body.");

  const data: { text?: string; done?: boolean } = {};
  if ("text" in body) {
    const text = asTrimmedString(body.text);
    if (!text) return jsonError("Item text cannot be empty.");
    if (text.length > 500) return jsonError("Item text is too long (max 500).");
    data.text = text;
  }
  if ("done" in body) {
    if (typeof body.done !== "boolean") return jsonError("done must be a boolean.");
    data.done = body.done;
  }
  if (Object.keys(data).length === 0) return jsonError("Nothing to update.");

  const updated = await prisma.checklistItem.update({ where: { id: itemId }, data });

  // Log when this tick completes the whole checklist.
  if (data.done === true && !item.done) {
    const others = item.checklist.items.filter((i) => i.id !== itemId);
    if (others.every((i) => i.done)) {
      await logActivity(
        item.checklist.card.list.boardId,
        "checklist.completed",
        `Completed checklist "${item.checklist.title}" on "${item.checklist.card.title}"`,
        item.checklist.cardId
      );
    }
  }

  return NextResponse.json({ id: updated.id, text: updated.text, done: updated.done, position: updated.position });
}

export async function DELETE(_req: Request, { params }: Params) {
  const { itemId } = await params;
  const item = await prisma.checklistItem.findUnique({ where: { id: itemId } });
  if (!item) return jsonError("Item not found.", 404);
  await prisma.checklistItem.delete({ where: { id: itemId } });
  return NextResponse.json({ ok: true });
}
