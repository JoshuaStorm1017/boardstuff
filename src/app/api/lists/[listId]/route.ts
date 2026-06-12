import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { logActivity } from "@/lib/activity";
import { jsonError, readJson, asTrimmedString } from "@/lib/http";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ listId: string }> };

export async function PATCH(req: Request, { params }: Params) {
  const { listId } = await params;
  const list = await prisma.list.findUnique({ where: { id: listId } });
  if (!list) return jsonError("List not found.", 404);
  const body = await readJson(req);
  if (!body) return jsonError("Invalid JSON body.");

  const data: { name?: string; wipLimit?: number | null; archived?: boolean } = {};
  if ("name" in body) {
    const name = asTrimmedString(body.name);
    if (!name) return jsonError("List name cannot be empty.");
    if (name.length > 120) return jsonError("List name is too long (max 120).");
    data.name = name;
  }
  if ("wipLimit" in body) {
    if (body.wipLimit === null) data.wipLimit = null;
    else if (typeof body.wipLimit === "number" && Number.isInteger(body.wipLimit) && body.wipLimit >= 1) {
      data.wipLimit = body.wipLimit;
    } else return jsonError("wipLimit must be a positive integer or null.");
  }
  if ("archived" in body) {
    if (typeof body.archived !== "boolean") return jsonError("archived must be a boolean.");
    data.archived = body.archived;
  }
  if (Object.keys(data).length === 0) return jsonError("Nothing to update.");

  const updated = await prisma.list.update({ where: { id: listId }, data });

  if (data.name && data.name !== list.name) {
    await logActivity(list.boardId, "list.renamed", `Renamed list "${list.name}" to "${data.name}"`);
  }
  if (data.archived === true && !list.archived) {
    await logActivity(list.boardId, "list.archived", `Archived list "${updated.name}"`);
  }
  if (data.archived === false && list.archived) {
    await logActivity(list.boardId, "list.restored", `Restored list "${updated.name}"`);
  }

  return NextResponse.json({
    id: updated.id,
    boardId: updated.boardId,
    name: updated.name,
    position: updated.position,
    wipLimit: updated.wipLimit,
    archived: updated.archived,
  });
}

export async function DELETE(_req: Request, { params }: Params) {
  const { listId } = await params;
  const list = await prisma.list.findUnique({ where: { id: listId } });
  if (!list) return jsonError("List not found.", 404);
  await prisma.list.delete({ where: { id: listId } });
  return NextResponse.json({ ok: true });
}
