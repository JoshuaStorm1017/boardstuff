import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { logActivity } from "@/lib/activity";
import { jsonError, readJson, asTrimmedString } from "@/lib/http";
import { boardInclude, serializeBoard } from "@/lib/serialize";
import { GRADIENTS } from "@/lib/palette";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ boardId: string }> };

export async function GET(_req: Request, { params }: Params) {
  const { boardId } = await params;
  const board = await prisma.board.findUnique({ where: { id: boardId }, include: boardInclude });
  if (!board) return jsonError("Board not found.", 404);
  return NextResponse.json(serializeBoard(board));
}

export async function PATCH(req: Request, { params }: Params) {
  const { boardId } = await params;
  const board = await prisma.board.findUnique({ where: { id: boardId } });
  if (!board) return jsonError("Board not found.", 404);
  const body = await readJson(req);
  if (!body) return jsonError("Invalid JSON body.");

  const data: { name?: string; emoji?: string | null; gradient?: string } = {};
  if ("name" in body) {
    const name = asTrimmedString(body.name);
    if (!name) return jsonError("Board name cannot be empty.");
    if (name.length > 120) return jsonError("Board name is too long (max 120).");
    data.name = name;
  }
  if ("emoji" in body) {
    if (body.emoji === null) data.emoji = null;
    else if (typeof body.emoji === "string") data.emoji = body.emoji.trim().slice(0, 8) || null;
    else return jsonError("emoji must be a string or null.");
  }
  if ("gradient" in body) {
    if (typeof body.gradient !== "string" || !GRADIENTS.some((g) => g.key === body.gradient)) {
      return jsonError("Unknown gradient.");
    }
    data.gradient = body.gradient;
  }
  if (Object.keys(data).length === 0) return jsonError("Nothing to update.");

  const updated = await prisma.board.update({ where: { id: boardId }, data });
  if (data.name && data.name !== board.name) {
    await logActivity(boardId, "board.renamed", `Renamed board "${board.name}" to "${data.name}"`);
  }
  return NextResponse.json({ id: updated.id, name: updated.name, emoji: updated.emoji, gradient: updated.gradient });
}

export async function DELETE(_req: Request, { params }: Params) {
  const { boardId } = await params;
  const board = await prisma.board.findUnique({ where: { id: boardId } });
  if (!board) return jsonError("Board not found.", 404);
  await prisma.board.delete({ where: { id: boardId } });
  return NextResponse.json({ ok: true });
}
