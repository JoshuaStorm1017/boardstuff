import { NextResponse } from "next/server";
import { jsonError } from "@/lib/http";
import { logActivity } from "@/lib/activity";
import { validateBoardExport } from "@/lib/export";
import { importBoard } from "@/lib/export-server";

export const dynamic = "force-dynamic";

/** POST /api/import — body is a BoardStuff JSON export. Creates a new board. */
export async function POST(req: Request) {
  let doc: unknown;
  try {
    doc = await req.json();
  } catch {
    return jsonError("Body must be JSON.");
  }
  const result = validateBoardExport(doc);
  if (!result.ok) return jsonError(`Import failed: ${result.error}`);
  const boardId = await importBoard(result.data);
  await logActivity(boardId, "board.imported", `Imported board "${result.data.board.name}" from JSON`);
  return NextResponse.json({ id: boardId }, { status: 201 });
}
