import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { jsonError } from "@/lib/http";
import { serializeActivity } from "@/lib/serialize";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ boardId: string }> };

export async function GET(req: Request, { params }: Params) {
  const { boardId } = await params;
  const board = await prisma.board.findUnique({ where: { id: boardId }, select: { id: true } });
  if (!board) return jsonError("Board not found.", 404);
  const url = new URL(req.url);
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit")) || 50, 1), 200);
  const activities = await prisma.activity.findMany({
    where: { boardId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit,
  });
  return NextResponse.json(activities.map(serializeActivity));
}
