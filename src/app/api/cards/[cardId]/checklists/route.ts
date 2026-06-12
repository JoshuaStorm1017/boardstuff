import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { logActivity } from "@/lib/activity";
import { jsonError, readJson, asTrimmedString } from "@/lib/http";
import { appendPosition } from "@/lib/positioning";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ cardId: string }> };

export async function POST(req: Request, { params }: Params) {
  const { cardId } = await params;
  const card = await prisma.card.findUnique({
    where: { id: cardId },
    include: { list: { select: { boardId: true } }, checklists: { select: { position: true } } },
  });
  if (!card) return jsonError("Card not found.", 404);
  const body = await readJson(req);
  if (!body) return jsonError("Invalid JSON body.");
  const title = asTrimmedString(body.title) ?? "Checklist";
  if (title.length > 120) return jsonError("Checklist title is too long (max 120).");

  const checklist = await prisma.checklist.create({
    data: { cardId, title, position: appendPosition(card.checklists.map((c) => c.position)) },
  });
  await logActivity(card.list.boardId, "checklist.added", `Added checklist "${title}" to "${card.title}"`, cardId);
  return NextResponse.json({ id: checklist.id, title: checklist.title, position: checklist.position, items: [] }, { status: 201 });
}
