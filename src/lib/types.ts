// Shared DTO types that flow between the API routes and the client UI.

export interface BoardSummary {
  id: string;
  name: string;
  emoji: string | null;
  gradient: string;
  cardCount: number;
  listCount: number;
  updatedAt: string;
}

export interface LabelDTO {
  id: string;
  name: string;
  color: string;
}

export interface ChecklistItemDTO {
  id: string;
  text: string;
  done: boolean;
  position: number;
}

export interface ChecklistDTO {
  id: string;
  title: string;
  position: number;
  items: ChecklistItemDTO[];
}

export interface CardDTO {
  id: string;
  listId: string;
  title: string;
  description: string;
  position: number;
  dueDate: string | null;
  coverColor: string | null;
  coverImage: string | null;
  archived: boolean;
  isTemplate: boolean;
  labelIds: string[];
  checklists: ChecklistDTO[];
  createdAt: string;
  updatedAt: string;
}

export interface ListDTO {
  id: string;
  boardId: string;
  name: string;
  position: number;
  wipLimit: number | null;
  archived: boolean;
  cards: CardDTO[];
}

export interface BoardDTO {
  id: string;
  name: string;
  emoji: string | null;
  gradient: string;
  lists: ListDTO[];
  labels: LabelDTO[];
  createdAt: string;
  updatedAt: string;
}

export interface ActivityDTO {
  id: string;
  type: string;
  message: string;
  cardId: string | null;
  createdAt: string;
}

export interface SearchResultBoard {
  kind: "board";
  id: string;
  name: string;
  emoji: string | null;
  gradient: string;
}

export interface SearchResultCard {
  kind: "card";
  id: string;
  title: string;
  boardId: string;
  boardName: string;
  boardEmoji: string | null;
  listName: string;
  archived: boolean;
}

export type SearchResult = SearchResultBoard | SearchResultCard;
