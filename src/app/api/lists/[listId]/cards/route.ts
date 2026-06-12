import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { logActivity } from "@/lib/activity";
import { jsonError, readJson, asTrimmedString } from "@/lib/http";
import { placeCardInList } from "@/lib/positioning";
import { cardInclude, serializeCard } from "@/lib/serialize";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ listId: string }> };

/**
 * Create a card in a list. Body: { title, atTop?, templateId? }.
 * With templateId, the new card copies the template's description, labels,
 * cover and checklists (items reset to unchecked).
 */
export async function POST(req: Request, { params }: Params) {
  const { listId } = await params;
  const list = await prisma.list.findUnique({ where: { id: listId } });
  if (!list) return jsonError("List not found.", 404);
  const body = await readJson(req);
  if (!body) return jsonError("Invalid JSON body.");
  const title = asTrimmedString(body.title);
  if (!title) return jsonError("Card title is required.");
  if (title.length > 300) return jsonError("Card title is too long (max 300).");
  const atTop = body.atTop === true;

  let template = null;
  if (body.templateId !== undefined && body.templateId !== null) {
    if (typeof body.templateId !== "string") return jsonError("templateId must be a string.");
    template = await prisma.card.findUnique({
      where: { id: body.templateId },
      include: { ...cardInclude, list: { select: { boardId: true } } },
    });
    if (!template || !template.isTemplate) return jsonError("Template not found.", 404);
    if (template.list.boardId !== list.boardId) return jsonError("Template belongs to another board.");
  }

  const card = await prisma.$transaction(async (tx) => {
    const visibleCount = await tx.card.count({ where: { listId, archived: false, isTemplate: false } });
    const position = await placeCardInList(tx, listId, atTop ? 0 : visibleCount);
    return tx.card.create({
      data: {
        listId,
        title,
        position,
        description: template?.description ?? "",
        dueDate: null,
        coverColor: template?.coverColor ?? null,
        coverImage: template?.coverImage ?? null,
        ...(template
          ? {
              labels: { create: template.labels.map((l) => ({ labelId: l.labelId })) },
              checklists: {
                create: template.checklists.map((cl, i) => ({
                  title: cl.title,
                  position: (i + 1) * 1024,
                  items: {
                    create: cl.items.map((it, j) => ({ text: it.text, done: false, position: (j + 1) * 1024 })),
                  },
                })),
              },
            }
          : {}),
      },
      include: cardInclude,
    });
  });

  await logActivity(
    list.boardId,
    "card.created",
    template ? `Created card "${title}" in ${list.name} from template "${template.title}"` : `Created card "${title}" in ${list.name}`,
    card.id
  );
  return NextResponse.json(serializeCard(card), { status: 201 });
}
