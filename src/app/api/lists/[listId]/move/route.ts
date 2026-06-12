import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { jsonError, readJson } from "@/lib/http";
import { placeListInBoard } from "@/lib/positioning";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ listId: string }> };

/** Reorder a list within its board. Body: { toIndex } — index among VISIBLE (non-archived) lists with this list excluded. */
export async function POST(req: Request, { params }: Params) {
  const { listId } = await params;
  const list = await prisma.list.findUnique({ where: { id: listId } });
  if (!list) return jsonError("List not found.", 404);
  const body = await readJson(req);
  if (!body || typeof body.toIndex !== "number") return jsonError("toIndex (number) is required.");
  const toIndex = body.toIndex;

  const position = await prisma.$transaction(async (tx) => {
    const pos = await placeListInBoard(tx, list.boardId, toIndex, listId);
    await tx.list.update({ where: { id: listId }, data: { position: pos } });
    return pos;
  });

  return NextResponse.json({ id: listId, position });
}
