import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { boardInclude, serializeBoard } from "@/lib/serialize";
import { BoardShell } from "@/components/board/BoardShell";

export const dynamic = "force-dynamic";

export default async function BoardPage({
  params,
  searchParams,
}: {
  params: Promise<{ boardId: string }>;
  searchParams: Promise<{ card?: string }>;
}) {
  const { boardId } = await params;
  const { card } = await searchParams;
  const board = await prisma.board.findUnique({ where: { id: boardId }, include: boardInclude });
  if (!board) notFound();
  return <BoardShell initialBoard={serializeBoard(board)} initialCardId={card ?? null} />;
}
