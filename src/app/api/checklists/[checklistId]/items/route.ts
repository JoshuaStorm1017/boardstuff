import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { jsonError, readJson, asTrimmedString } from "@/lib/http";
import { appendPosition } from "@/lib/positioning";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ checklistId: string }> };

export async function POST(req: Request, { params }: Params) {
  const { checklistId } = await params;
  const checklist = await prisma.checklist.findUnique({
    where: { id: checklistId },
    include: { items: { select: { position: true } } },
  });
  if (!checklist) return jsonError("Checklist not found.", 404);
  const body = await readJson(req);
  if (!body) return jsonError("Invalid JSON body.");
  const text = asTrimmedString(body.text);
  if (!text) return jsonError("Item text is required.");
  if (text.length > 500) return jsonError("Item text is too long (max 500).");

  const item = await prisma.checklistItem.create({
    data: { checklistId, text, position: appendPosition(checklist.items.map((i) => i.position)) },
  });
  return NextResponse.json({ id: item.id, text: item.text, done: item.done, position: item.position }, { status: 201 });
}
