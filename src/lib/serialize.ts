// Prisma row → DTO serializers. Keeps the wire format stable and small.

import type { Prisma } from "@prisma/client";
import type { BoardDTO, CardDTO, ChecklistDTO, ListDTO, LabelDTO, ActivityDTO } from "./types";

export const cardInclude = {
  labels: { select: { labelId: true } },
  checklists: {
    orderBy: { position: "asc" },
    include: { items: { orderBy: { position: "asc" } } },
  },
} satisfies Prisma.CardInclude;

export const boardInclude = {
  labels: { orderBy: [{ createdAt: "asc" }, { id: "asc" }] },
  lists: {
    orderBy: { position: "asc" },
    include: {
      cards: {
        orderBy: { position: "asc" },
        include: cardInclude,
      },
    },
  },
} satisfies Prisma.BoardInclude;

type CardRow = Prisma.CardGetPayload<{ include: typeof cardInclude }>;
type BoardRow = Prisma.BoardGetPayload<{ include: typeof boardInclude }>;

export function serializeCard(card: CardRow): CardDTO {
  return {
    id: card.id,
    listId: card.listId,
    title: card.title,
    description: card.description,
    position: card.position,
    dueDate: card.dueDate ? card.dueDate.toISOString() : null,
    coverColor: card.coverColor,
    coverImage: card.coverImage,
    archived: card.archived,
    isTemplate: card.isTemplate,
    labelIds: card.labels.map((l) => l.labelId),
    checklists: card.checklists.map(serializeChecklist),
    createdAt: card.createdAt.toISOString(),
    updatedAt: card.updatedAt.toISOString(),
  };
}

export function serializeChecklist(cl: CardRow["checklists"][number]): ChecklistDTO {
  return {
    id: cl.id,
    title: cl.title,
    position: cl.position,
    items: cl.items.map((it) => ({
      id: it.id,
      text: it.text,
      done: it.done,
      position: it.position,
    })),
  };
}

export function serializeLabel(label: { id: string; name: string; color: string }): LabelDTO {
  return { id: label.id, name: label.name, color: label.color };
}

export function serializeList(list: BoardRow["lists"][number]): ListDTO {
  return {
    id: list.id,
    boardId: list.boardId,
    name: list.name,
    position: list.position,
    wipLimit: list.wipLimit,
    archived: list.archived,
    cards: list.cards.map(serializeCard),
  };
}

export function serializeBoard(board: BoardRow): BoardDTO {
  return {
    id: board.id,
    name: board.name,
    emoji: board.emoji,
    gradient: board.gradient,
    lists: board.lists.map(serializeList),
    labels: board.labels.map(serializeLabel),
    createdAt: board.createdAt.toISOString(),
    updatedAt: board.updatedAt.toISOString(),
  };
}

export function serializeActivity(a: {
  id: string;
  type: string;
  message: string;
  cardId: string | null;
  createdAt: Date;
}): ActivityDTO {
  return {
    id: a.id,
    type: a.type,
    message: a.message,
    cardId: a.cardId,
    createdAt: a.createdAt.toISOString(),
  };
}
