// Activity logging — every meaningful mutation drops a human-readable line
// into the board's feed (and onto the card, when one is involved).

import { prisma } from "./db";

export type ActivityType =
  | "board.created"
  | "board.renamed"
  | "board.imported"
  | "list.created"
  | "list.renamed"
  | "list.moved"
  | "list.archived"
  | "list.restored"
  | "list.copied"
  | "list.cards-moved"
  | "card.created"
  | "card.renamed"
  | "card.edited"
  | "card.moved"
  | "card.due"
  | "card.labels"
  | "card.cover"
  | "card.archived"
  | "card.restored"
  | "card.copied"
  | "card.template"
  | "checklist.added"
  | "checklist.removed"
  | "checklist.completed";

export async function logActivity(
  boardId: string,
  type: ActivityType,
  message: string,
  cardId?: string | null
): Promise<void> {
  await prisma.activity.create({
    data: { boardId, type, message, cardId: cardId ?? null },
  });
}
