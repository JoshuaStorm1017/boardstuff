import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { logActivity } from "@/lib/activity";
import { jsonError, readJson, asTrimmedString } from "@/lib/http";
import { appendPosition } from "@/lib/positioning";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ boardId: string }> };

export async function POST(req: Request, { params }: Params) {
  const { boardId } = await params;
  const board = await prisma.board.findUnique({ where: { id: boardId } });
  if (!board) return jsonError("Board not found.", 404);
  const body = await readJson(req);
  if (!body) return jsonError("Invalid JSON body.");
  const name = asTrimmedString(body.name);
  if (!name) return jsonError("List name is required.");
  if (name.length > 120) return jsonError("List name is too long (max 120).");

  let wipLimit: number | null = null;
  if (body.wipLimit !== undefined && body.wipLimit !== null) {
    if (typeof body.wipLimit !== "number" || !Number.isInteger(body.wipLimit) || body.wipLimit < 1) {
      return jsonError("wipLimit must be a positive integer.");
    }
    wipLimit = body.wipLimit;
  }

  const existing = await prisma.list.findMany({
    where: { boardId },
    orderBy: { position: "asc" },
    select: { position: true },
  });
  const list = await prisma.list.create({
    data: { boardId, name, wipLimit, position: appendPosition(existing.map((l) => l.position)) },
  });
  await logActivity(boardId, "list.created", `Added list "${name}"`);
  return NextResponse.json(
    { id: list.id, boardId, name: list.name, position: list.position, wipLimit: list.wipLimit, archived: false, cards: [] },
    { status: 201 }
  );
}
