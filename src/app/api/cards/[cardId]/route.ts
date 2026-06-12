import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { logActivity } from "@/lib/activity";
import { jsonError, readJson, asTrimmedString } from "@/lib/http";
import { cardInclude, serializeCard, serializeActivity } from "@/lib/serialize";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ cardId: string }> };

export async function GET(_req: Request, { params }: Params) {
  const { cardId } = await params;
  const card = await prisma.card.findUnique({
    where: { id: cardId },
    include: { ...cardInclude, activities: { orderBy: { createdAt: "desc" }, take: 50 } },
  });
  if (!card) return jsonError("Card not found.", 404);
  return NextResponse.json({
    ...serializeCard(card),
    activity: card.activities.map(serializeActivity),
  });
}

export async function PATCH(req: Request, { params }: Params) {
  const { cardId } = await params;
  const card = await prisma.card.findUnique({
    where: { id: cardId },
    include: { list: { select: { boardId: true, name: true } }, labels: true },
  });
  if (!card) return jsonError("Card not found.", 404);
  const body = await readJson(req);
  if (!body) return jsonError("Invalid JSON body.");
  const boardId = card.list.boardId;

  const data: {
    title?: string;
    description?: string;
    dueDate?: Date | null;
    coverColor?: string | null;
    coverImage?: string | null;
    archived?: boolean;
    isTemplate?: boolean;
  } = {};
  const logs: Array<{ type: Parameters<typeof logActivity>[1]; message: string }> = [];

  if ("title" in body) {
    const title = asTrimmedString(body.title);
    if (!title) return jsonError("Card title cannot be empty.");
    if (title.length > 300) return jsonError("Card title is too long (max 300).");
    data.title = title;
    if (title !== card.title) logs.push({ type: "card.renamed", message: `Renamed card "${card.title}" to "${title}"` });
  }
  if ("description" in body) {
    if (typeof body.description !== "string") return jsonError("description must be a string.");
    if (body.description.length > 20000) return jsonError("Description is too long (max 20000).");
    data.description = body.description;
    if (body.description !== card.description) {
      logs.push({ type: "card.edited", message: `Updated the description of "${card.title}"` });
    }
  }
  if ("dueDate" in body) {
    if (body.dueDate === null) {
      data.dueDate = null;
      if (card.dueDate) logs.push({ type: "card.due", message: `Removed the due date from "${card.title}"` });
    } else if (typeof body.dueDate === "string" && !Number.isNaN(Date.parse(body.dueDate))) {
      data.dueDate = new Date(body.dueDate);
      logs.push({
        type: "card.due",
        message: `Set "${card.title}" to be due ${data.dueDate.toISOString().slice(0, 10)}`,
      });
    } else return jsonError("dueDate must be an ISO date string or null.");
  }
  if ("coverColor" in body) {
    if (body.coverColor === null) data.coverColor = null;
    else if (typeof body.coverColor === "string" && /^#[0-9a-fA-F]{6}$/.test(body.coverColor)) {
      data.coverColor = body.coverColor;
      data.coverImage = null; // covers are exclusive
    } else return jsonError("coverColor must be a #rrggbb string or null.");
    logs.push({ type: "card.cover", message: `Updated the cover of "${card.title}"` });
  }
  if ("coverImage" in body) {
    if (body.coverImage === null) data.coverImage = null;
    else if (typeof body.coverImage === "string" && body.coverImage.startsWith("/api/uploads/")) {
      data.coverImage = body.coverImage;
      data.coverColor = null;
    } else return jsonError("coverImage must be an uploaded image path or null.");
    logs.push({ type: "card.cover", message: `Updated the cover of "${card.title}"` });
  }
  if ("archived" in body) {
    if (typeof body.archived !== "boolean") return jsonError("archived must be a boolean.");
    data.archived = body.archived;
    if (body.archived && !card.archived) logs.push({ type: "card.archived", message: `Archived "${card.title}"` });
    if (!body.archived && card.archived) logs.push({ type: "card.restored", message: `Restored "${card.title}"` });
  }
  if ("isTemplate" in body) {
    if (typeof body.isTemplate !== "boolean") return jsonError("isTemplate must be a boolean.");
    data.isTemplate = body.isTemplate;
    logs.push({
      type: "card.template",
      message: body.isTemplate ? `Turned "${card.title}" into a template` : `"${card.title}" is no longer a template`,
    });
  }

  // Labels: full replacement set.
  let labelIds: string[] | null = null;
  if ("labelIds" in body) {
    if (!Array.isArray(body.labelIds) || body.labelIds.some((id) => typeof id !== "string")) {
      return jsonError("labelIds must be an array of label ids.");
    }
    const unique = [...new Set(body.labelIds as string[])];
    const valid = await prisma.label.findMany({ where: { id: { in: unique }, boardId } });
    if (valid.length !== unique.length) return jsonError("One or more labels do not belong to this board.");
    labelIds = unique;
    const before = new Set(card.labels.map((l) => l.labelId));
    const after = new Set(unique);
    if (before.size !== after.size || [...before].some((id) => !after.has(id))) {
      logs.push({ type: "card.labels", message: `Updated labels on "${card.title}"` });
    }
  }

  if (Object.keys(data).length === 0 && labelIds === null) return jsonError("Nothing to update.");

  const updated = await prisma.$transaction(async (tx) => {
    if (labelIds !== null) {
      await tx.cardLabel.deleteMany({ where: { cardId } });
      if (labelIds.length > 0) {
        await tx.cardLabel.createMany({ data: labelIds.map((labelId) => ({ cardId, labelId })) });
      }
    }
    return tx.card.update({ where: { id: cardId }, data, include: cardInclude });
  });

  for (const l of logs) await logActivity(boardId, l.type, l.message, cardId);
  return NextResponse.json(serializeCard(updated));
}

export async function DELETE(_req: Request, { params }: Params) {
  const { cardId } = await params;
  const card = await prisma.card.findUnique({ where: { id: cardId }, include: { list: { select: { boardId: true } } } });
  if (!card) return jsonError("Card not found.", 404);
  await prisma.card.delete({ where: { id: cardId } });
  return NextResponse.json({ ok: true });
}
