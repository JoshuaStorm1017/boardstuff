import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { logActivity } from "@/lib/activity";
import { jsonError, readJson, asTrimmedString } from "@/lib/http";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ checklistId: string }> };

export async function PATCH(req: Request, { params }: Params) {
  const { checklistId } = await params;
  const checklist = await prisma.checklist.findUnique({ where: { id: checklistId } });
  if (!checklist) return jsonError("Checklist not found.", 404);
  const body = await readJson(req);
  if (!body) return jsonError("Invalid JSON body.");
  const title = asTrimmedString(body.title);
  if (!title) return jsonError("Checklist title cannot be empty.");
  if (title.length > 120) return jsonError("Checklist title is too long (max 120).");
  const updated = await prisma.checklist.update({ where: { id: checklistId }, data: { title } });
  return NextResponse.json({ id: updated.id, title: updated.title, position: updated.position });
}

export async function DELETE(_req: Request, { params }: Params) {
  const { checklistId } = await params;
  const checklist = await prisma.checklist.findUnique({
    where: { id: checklistId },
    include: { card: { include: { list: { select: { boardId: true } } } } },
  });
  if (!checklist) return jsonError("Checklist not found.", 404);
  await prisma.checklist.delete({ where: { id: checklistId } });
  await logActivity(
    checklist.card.list.boardId,
    "checklist.removed",
    `Removed checklist "${checklist.title}" from "${checklist.card.title}"`,
    checklist.cardId
  );
  return NextResponse.json({ ok: true });
}
