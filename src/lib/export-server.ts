// Builds a BoardExport document from the database, and imports one back.
// Kept separate from export.ts so the pure renderers stay client/test-safe.

import { prisma } from "./db";
import { boardInclude } from "./serialize";
import {
  EXPORT_FORMAT,
  EXPORT_VERSION,
  type BoardExport,
  type ExportActivity,
} from "./export";

export async function buildBoardExport(boardId: string): Promise<BoardExport | null> {
  const board = await prisma.board.findUnique({ where: { id: boardId }, include: boardInclude });
  if (!board) return null;
  const activities = await prisma.activity.findMany({
    where: { boardId },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });

  // Card id → [listIndex, cardIndex] for activity references.
  const cardRef = new Map<string, [number, number]>();
  board.lists.forEach((list, li) => {
    list.cards.forEach((card, ci) => cardRef.set(card.id, [li, ci]));
  });

  return {
    format: EXPORT_FORMAT,
    version: EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    board: {
      name: board.name,
      emoji: board.emoji,
      gradient: board.gradient,
      labels: board.labels.map((l) => ({ name: l.name, color: l.color })),
      lists: board.lists.map((list) => ({
        name: list.name,
        wipLimit: list.wipLimit,
        archived: list.archived,
        cards: list.cards.map((card) => ({
          title: card.title,
          description: card.description,
          dueDate: card.dueDate ? card.dueDate.toISOString() : null,
          coverColor: card.coverColor,
          coverImage: card.coverImage,
          archived: card.archived,
          isTemplate: card.isTemplate,
          labels: card.labels
            .map((cl) => board.labels.findIndex((l) => l.id === cl.labelId))
            .filter((i) => i >= 0)
            .sort((a, b) => a - b),
          checklists: card.checklists.map((cl) => ({
            title: cl.title,
            items: cl.items.map((it) => ({ text: it.text, done: it.done })),
          })),
          createdAt: card.createdAt.toISOString(),
        })),
      })),
      activities: activities.map((a): ExportActivity => ({
        type: a.type,
        message: a.message,
        createdAt: a.createdAt.toISOString(),
        cardRef: a.cardId !== null && cardRef.has(a.cardId) ? cardRef.get(a.cardId)! : null,
      })),
    },
  };
}

const GAP = 1024;

/** Recreate a board from an export document. Returns the new board id. */
export async function importBoard(doc: BoardExport): Promise<string> {
  const b = doc.board;
  return prisma.$transaction(async (tx) => {
    const board = await tx.board.create({
      data: { name: b.name, emoji: b.emoji, gradient: b.gradient },
    });
    const labelIds: string[] = [];
    for (const l of b.labels) {
      const label = await tx.label.create({ data: { boardId: board.id, name: l.name, color: l.color } });
      labelIds.push(label.id);
    }
    // listIndex,cardIndex → created card id (for activity refs)
    const cardIds = new Map<string, string>();
    for (let li = 0; li < b.lists.length; li++) {
      const L = b.lists[li];
      const list = await tx.list.create({
        data: {
          boardId: board.id,
          name: L.name,
          wipLimit: L.wipLimit,
          archived: L.archived,
          position: (li + 1) * GAP,
        },
      });
      for (let ci = 0; ci < L.cards.length; ci++) {
        const C = L.cards[ci];
        const card = await tx.card.create({
          data: {
            listId: list.id,
            title: C.title,
            description: C.description,
            position: (ci + 1) * GAP,
            dueDate: C.dueDate ? new Date(C.dueDate) : null,
            coverColor: C.coverColor,
            coverImage: C.coverImage,
            archived: C.archived,
            isTemplate: C.isTemplate,
            createdAt: new Date(C.createdAt),
            labels: { create: C.labels.map((idx) => ({ labelId: labelIds[idx] })) },
            checklists: {
              create: C.checklists.map((cl, j) => ({
                title: cl.title,
                position: (j + 1) * GAP,
                items: {
                  create: cl.items.map((it, k) => ({ text: it.text, done: it.done, position: (k + 1) * GAP })),
                },
              })),
            },
          },
        });
        cardIds.set(`${li}:${ci}`, card.id);
      }
    }
    for (const a of b.activities) {
      await tx.activity.create({
        data: {
          boardId: board.id,
          type: a.type,
          message: a.message,
          createdAt: new Date(a.createdAt),
          cardId: a.cardRef ? cardIds.get(`${a.cardRef[0]}:${a.cardRef[1]}`) ?? null : null,
        },
      });
    }
    return board.id;
  });
}
