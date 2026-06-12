import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { jsonError, readJson, asTrimmedString } from "@/lib/http";
import { LABEL_COLORS } from "@/lib/palette";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ boardId: string }> };

export async function POST(req: Request, { params }: Params) {
  const { boardId } = await params;
  const board = await prisma.board.findUnique({ where: { id: boardId } });
  if (!board) return jsonError("Board not found.", 404);
  const body = await readJson(req);
  if (!body) return jsonError("Invalid JSON body.");
  const name = asTrimmedString(body.name);
  if (!name) return jsonError("Label name is required.");
  if (name.length > 60) return jsonError("Label name is too long (max 60).");
  if (typeof body.color !== "string" || !LABEL_COLORS.some((c) => c.key === body.color)) {
    return jsonError("Unknown label color.");
  }
  const label = await prisma.label.create({ data: { boardId, name, color: body.color } });
  return NextResponse.json({ id: label.id, name: label.name, color: label.color }, { status: 201 });
}
