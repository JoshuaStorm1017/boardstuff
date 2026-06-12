import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { jsonError } from "@/lib/http";
import { cardInclude, serializeCard } from "@/lib/serialize";

export const dynamic = "force-dynamic";

/** GET /api/templates?boardId= — template cards on a board. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const boardId = url.searchParams.get("boardId");
  if (!boardId) return jsonError("boardId is required.");
  const cards = await prisma.card.findMany({
    where: { isTemplate: true, list: { boardId } },
    include: cardInclude,
    orderBy: { createdAt: "asc" },
  });
  return NextResponse.json(cards.map(serializeCard));
}
