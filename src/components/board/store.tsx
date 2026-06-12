"use client";

/**
 * Board store — client state for the board view.
 *
 * The server's BoardDTO is split into render-friendly collections (visible
 * lists with visible cards, archived lists, archived cards, templates).
 * Card/list ARRAY ORDER is the render order; `position` values are server
 * bookkeeping that get reconciled after each move. Mutations are optimistic:
 * apply locally, fire the API call, and on failure show a toast and refetch.
 */

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import type { BoardDTO, CardDTO, ChecklistDTO, LabelDTO, ListDTO } from "@/lib/types";
import { useToast } from "@/components/toast";
import {
  EMPTY_FILTERS,
  cardMatchesFilters,
  filtersActive,
  type DueFilter,
  type FilterState,
} from "@/lib/filters";

export { EMPTY_FILTERS, cardMatchesFilters, filtersActive };
export type { DueFilter, FilterState };

/* ------------------------------- state shape ------------------------------ */

export interface ArchivedCardEntry {
  card: CardDTO;
  listName: string;
}

export interface ClientBoard {
  id: string;
  name: string;
  emoji: string | null;
  gradient: string;
  labels: LabelDTO[];
  /** Visible lists in order; each list's `cards` holds only visible cards in order. */
  lists: ListDTO[];
  archivedLists: ListDTO[];
  archivedCards: ArchivedCardEntry[];
  templates: CardDTO[];
}

export function buildClientBoard(dto: BoardDTO): ClientBoard {
  const lists = dto.lists
    .filter((l) => !l.archived)
    .map((l) => ({ ...l, cards: l.cards.filter((c) => !c.archived && !c.isTemplate) }));
  const archivedLists = dto.lists.filter((l) => l.archived);
  const archivedCards: ArchivedCardEntry[] = [];
  for (const l of dto.lists) {
    for (const c of l.cards) {
      if (c.archived && !c.isTemplate) archivedCards.push({ card: c, listName: l.name });
    }
  }
  const templates = dto.lists.flatMap((l) => l.cards.filter((c) => c.isTemplate && !c.archived));
  return {
    id: dto.id,
    name: dto.name,
    emoji: dto.emoji,
    gradient: dto.gradient,
    labels: dto.labels,
    lists,
    archivedLists,
    archivedCards,
    templates,
  };
}

/* --------------------------------- context -------------------------------- */

interface BoardStore {
  board: ClientBoard;
  filters: FilterState;
  setFilters: (f: FilterState) => void;
  /** Low-level local mutation (used by drag-and-drop). */
  mutate: (fn: (b: ClientBoard) => ClientBoard) => void;
  refetch: () => Promise<void>;

  renameBoard: (name: string) => void;
  setBoardAppearance: (patch: { emoji?: string | null; gradient?: string }) => void;
  deleteBoard: () => Promise<void>;

  addList: (name: string) => Promise<void>;
  renameList: (listId: string, name: string) => void;
  setWipLimit: (listId: string, wipLimit: number | null) => void;
  archiveList: (listId: string) => void;
  restoreList: (listId: string) => Promise<void>;
  deleteList: (listId: string) => void;
  commitListMove: (listId: string, toIndex: number) => Promise<void>;
  copyList: (listId: string) => Promise<void>;
  moveAllCards: (listId: string, targetListId: string) => Promise<void>;

  addCard: (listId: string, title: string, templateId?: string) => Promise<void>;
  updateCard: (cardId: string, patch: Partial<CardDTO> & { labelIds?: string[] }) => void;
  archiveCard: (cardId: string) => void;
  restoreCard: (cardId: string) => Promise<void>;
  deleteCard: (cardId: string) => void;
  commitCardMove: (cardId: string, toListId: string, toIndex: number) => Promise<void>;
  copyCard: (cardId: string, toListId?: string) => Promise<void>;
  makeTemplate: (cardId: string, isTemplate: boolean) => Promise<void>;

  addLabel: (name: string, color: string) => Promise<LabelDTO | null>;
  updateLabel: (labelId: string, patch: { name?: string; color?: string }) => void;
  deleteLabel: (labelId: string) => void;

  addChecklist: (cardId: string, title: string) => Promise<void>;
  renameChecklist: (cardId: string, checklistId: string, title: string) => void;
  deleteChecklist: (cardId: string, checklistId: string) => void;
  addChecklistItem: (cardId: string, checklistId: string, text: string) => Promise<void>;
  updateChecklistItem: (
    cardId: string,
    checklistId: string,
    itemId: string,
    patch: { text?: string; done?: boolean }
  ) => void;
  deleteChecklistItem: (cardId: string, checklistId: string, itemId: string) => void;
}

const BoardContext = createContext<BoardStore | null>(null);

export function useBoard(): BoardStore {
  const ctx = useContext(BoardContext);
  if (!ctx) throw new Error("useBoard must be used inside BoardProvider");
  return ctx;
}

/* ------------------------------ update helpers ----------------------------- */

function updateList(b: ClientBoard, listId: string, fn: (l: ListDTO) => ListDTO): ClientBoard {
  return { ...b, lists: b.lists.map((l) => (l.id === listId ? fn(l) : l)) };
}

function updateCardEverywhere(b: ClientBoard, cardId: string, fn: (c: CardDTO) => CardDTO): ClientBoard {
  return {
    ...b,
    lists: b.lists.map((l) => ({
      ...l,
      cards: l.cards.map((c) => (c.id === cardId ? fn(c) : c)),
    })),
    archivedCards: b.archivedCards.map((e) => (e.card.id === cardId ? { ...e, card: fn(e.card) } : e)),
    templates: b.templates.map((c) => (c.id === cardId ? fn(c) : c)),
  };
}

export function findCard(b: ClientBoard, cardId: string): CardDTO | null {
  for (const l of b.lists) {
    const c = l.cards.find((x) => x.id === cardId);
    if (c) return c;
  }
  const a = b.archivedCards.find((e) => e.card.id === cardId);
  if (a) return a.card;
  return b.templates.find((c) => c.id === cardId) ?? null;
}

function updateChecklists(card: CardDTO, fn: (cls: ChecklistDTO[]) => ChecklistDTO[]): CardDTO {
  return { ...card, checklists: fn(card.checklists) };
}

/* --------------------------------- provider -------------------------------- */

export function BoardProvider({
  initialBoard,
  children,
}: {
  initialBoard: BoardDTO;
  children: React.ReactNode;
}) {
  const [board, setBoard] = useState<ClientBoard>(() => buildClientBoard(initialBoard));
  const [filters, setFilters] = useState<FilterState>(EMPTY_FILTERS);
  const boardRef = useRef(board);
  boardRef.current = board;
  const toast = useToast();
  const router = useRouter();

  const refetch = useCallback(async () => {
    const res = await fetch(`/api/boards/${boardRef.current.id}`).catch(() => null);
    if (!res) return;
    if (res.status === 404) {
      router.push("/");
      return;
    }
    if (res.ok) {
      const dto = (await res.json()) as BoardDTO;
      setBoard(buildClientBoard(dto));
    }
  }, [router]);

  /** Fire an API call; on failure toast + refetch (rolls back optimistic state). */
  const call = useCallback(
    async (path: string, init: RequestInit, failMessage: string): Promise<Response | null> => {
      const res = await fetch(path, init).catch(() => null);
      if (!res || !res.ok) {
        const err = res ? ((await res.json().catch(() => null)) as { error?: string } | null) : null;
        toast(err?.error ?? failMessage);
        await refetch();
        return null;
      }
      return res;
    },
    [toast, refetch]
  );

  const json = (body: unknown): RequestInit => ({
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const post = (body: unknown): RequestInit => ({ ...json(body), method: "POST" });

  const mutate = useCallback((fn: (b: ClientBoard) => ClientBoard) => {
    setBoard(fn);
  }, []);

  /* ------------------------------ board actions ----------------------------- */

  const renameBoard = useCallback(
    (name: string) => {
      mutate((b) => ({ ...b, name }));
      void call(`/api/boards/${boardRef.current.id}`, json({ name }), "Couldn't rename the board.");
    },
    [call, mutate]
  );

  const setBoardAppearance = useCallback(
    (patch: { emoji?: string | null; gradient?: string }) => {
      mutate((b) => ({ ...b, ...patch }));
      void call(`/api/boards/${boardRef.current.id}`, json(patch), "Couldn't update the board.");
    },
    [call, mutate]
  );

  const deleteBoard = useCallback(async () => {
    const res = await call(`/api/boards/${boardRef.current.id}`, { method: "DELETE" }, "Couldn't delete the board.");
    if (res) router.push("/");
  }, [call, router]);

  /* ------------------------------ list actions ------------------------------ */

  const addList = useCallback(
    async (name: string) => {
      const res = await call(
        `/api/boards/${boardRef.current.id}/lists`,
        post({ name }),
        "Couldn't add the list."
      );
      if (res) {
        const list = (await res.json()) as ListDTO;
        mutate((b) => ({ ...b, lists: [...b.lists, list] }));
      }
    },
    [call, mutate]
  );

  const renameList = useCallback(
    (listId: string, name: string) => {
      mutate((b) => updateList(b, listId, (l) => ({ ...l, name })));
      void call(`/api/lists/${listId}`, json({ name }), "Couldn't rename the list.");
    },
    [call, mutate]
  );

  const setWipLimit = useCallback(
    (listId: string, wipLimit: number | null) => {
      mutate((b) => updateList(b, listId, (l) => ({ ...l, wipLimit })));
      void call(`/api/lists/${listId}`, json({ wipLimit }), "Couldn't set the WIP limit.");
    },
    [call, mutate]
  );

  const archiveList = useCallback(
    (listId: string) => {
      mutate((b) => {
        const list = b.lists.find((l) => l.id === listId);
        if (!list) return b;
        return {
          ...b,
          lists: b.lists.filter((l) => l.id !== listId),
          archivedLists: [...b.archivedLists, { ...list, archived: true }],
        };
      });
      void call(`/api/lists/${listId}`, json({ archived: true }), "Couldn't archive the list.");
    },
    [call, mutate]
  );

  const restoreList = useCallback(
    async (listId: string) => {
      const res = await call(`/api/lists/${listId}`, json({ archived: false }), "Couldn't restore the list.");
      if (res) await refetch();
    },
    [call, refetch]
  );

  const deleteList = useCallback(
    (listId: string) => {
      mutate((b) => ({
        ...b,
        lists: b.lists.filter((l) => l.id !== listId),
        archivedLists: b.archivedLists.filter((l) => l.id !== listId),
      }));
      void call(`/api/lists/${listId}`, { method: "DELETE" }, "Couldn't delete the list.");
    },
    [call, mutate]
  );

  const commitListMove = useCallback(
    async (listId: string, toIndex: number) => {
      const res = await call(`/api/lists/${listId}/move`, post({ toIndex }), "Couldn't move the list.");
      if (res) {
        const { position } = (await res.json()) as { position: number };
        mutate((b) => updateList(b, listId, (l) => ({ ...l, position })));
      }
    },
    [call, mutate]
  );

  const copyList = useCallback(
    async (listId: string) => {
      const res = await call(`/api/lists/${listId}/copy`, post({}), "Couldn't copy the list.");
      if (res) {
        const list = (await res.json()) as ListDTO;
        mutate((b) => {
          const idx = b.lists.findIndex((l) => l.id === listId);
          const lists = [...b.lists];
          lists.splice(idx === -1 ? lists.length : idx + 1, 0, {
            ...list,
            cards: list.cards.filter((c) => !c.archived && !c.isTemplate),
          });
          return { ...b, lists };
        });
      }
    },
    [call, mutate]
  );

  const moveAllCards = useCallback(
    async (listId: string, targetListId: string) => {
      mutate((b) => {
        const src = b.lists.find((l) => l.id === listId);
        const dst = b.lists.find((l) => l.id === targetListId);
        if (!src || !dst) return b;
        return {
          ...b,
          lists: b.lists.map((l) => {
            if (l.id === listId) return { ...l, cards: [] };
            if (l.id === targetListId)
              return { ...l, cards: [...l.cards, ...src.cards.map((c) => ({ ...c, listId: targetListId }))] };
            return l;
          }),
        };
      });
      await call(`/api/lists/${listId}/move-cards`, post({ targetListId }), "Couldn't move the cards.");
    },
    [call, mutate]
  );

  /* ------------------------------ card actions ------------------------------ */

  const addCard = useCallback(
    async (listId: string, title: string, templateId?: string) => {
      const res = await call(
        `/api/lists/${listId}/cards`,
        post({ title, templateId }),
        "Couldn't add the card."
      );
      if (res) {
        const card = (await res.json()) as CardDTO;
        mutate((b) => updateList(b, listId, (l) => ({ ...l, cards: [...l.cards, card] })));
      }
    },
    [call, mutate]
  );

  const updateCard = useCallback(
    (cardId: string, patch: Partial<CardDTO> & { labelIds?: string[] }) => {
      mutate((b) => updateCardEverywhere(b, cardId, (c) => ({ ...c, ...patch })));
      void call(`/api/cards/${cardId}`, json(patch), "Couldn't update the card.");
    },
    [call, mutate]
  );

  const archiveCard = useCallback(
    (cardId: string) => {
      mutate((b) => {
        for (const l of b.lists) {
          const card = l.cards.find((c) => c.id === cardId);
          if (card) {
            return {
              ...b,
              lists: b.lists.map((x) =>
                x.id === l.id ? { ...x, cards: x.cards.filter((c) => c.id !== cardId) } : x
              ),
              archivedCards: [{ card: { ...card, archived: true }, listName: l.name }, ...b.archivedCards],
            };
          }
        }
        return b;
      });
      void call(`/api/cards/${cardId}`, json({ archived: true }), "Couldn't archive the card.");
    },
    [call, mutate]
  );

  const restoreCard = useCallback(
    async (cardId: string) => {
      const res = await call(`/api/cards/${cardId}`, json({ archived: false }), "Couldn't restore the card.");
      if (res) await refetch();
    },
    [call, refetch]
  );

  const deleteCard = useCallback(
    (cardId: string) => {
      mutate((b) => ({
        ...b,
        lists: b.lists.map((l) => ({ ...l, cards: l.cards.filter((c) => c.id !== cardId) })),
        archivedCards: b.archivedCards.filter((e) => e.card.id !== cardId),
        templates: b.templates.filter((c) => c.id !== cardId),
      }));
      void call(`/api/cards/${cardId}`, { method: "DELETE" }, "Couldn't delete the card.");
    },
    [call, mutate]
  );

  const commitCardMove = useCallback(
    async (cardId: string, toListId: string, toIndex: number) => {
      const res = await call(
        `/api/cards/${cardId}/move`,
        post({ toListId, toIndex }),
        "Couldn't move the card."
      );
      if (res) {
        const { position } = (await res.json()) as { position: number };
        mutate((b) => updateCardEverywhere(b, cardId, (c) => ({ ...c, position })));
      }
    },
    [call, mutate]
  );

  const copyCard = useCallback(
    async (cardId: string, toListId?: string) => {
      const res = await call(`/api/cards/${cardId}/copy`, post({ toListId }), "Couldn't copy the card.");
      if (res) {
        const card = (await res.json()) as CardDTO;
        mutate((b) => updateList(b, card.listId, (l) => ({ ...l, cards: [...l.cards, card] })));
      }
    },
    [call, mutate]
  );

  const makeTemplate = useCallback(
    async (cardId: string, isTemplate: boolean) => {
      const res = await call(`/api/cards/${cardId}`, json({ isTemplate }), "Couldn't update the template.");
      if (res) await refetch();
    },
    [call, refetch]
  );

  /* ------------------------------ label actions ----------------------------- */

  const addLabel = useCallback(
    async (name: string, color: string): Promise<LabelDTO | null> => {
      const res = await call(
        `/api/boards/${boardRef.current.id}/labels`,
        post({ name, color }),
        "Couldn't create the label."
      );
      if (!res) return null;
      const label = (await res.json()) as LabelDTO;
      mutate((b) => ({ ...b, labels: [...b.labels, label] }));
      return label;
    },
    [call, mutate]
  );

  const updateLabel = useCallback(
    (labelId: string, patch: { name?: string; color?: string }) => {
      mutate((b) => ({
        ...b,
        labels: b.labels.map((l) => (l.id === labelId ? { ...l, ...patch } : l)),
      }));
      void call(`/api/labels/${labelId}`, json(patch), "Couldn't update the label.");
    },
    [call, mutate]
  );

  const deleteLabel = useCallback(
    (labelId: string) => {
      mutate((b) => ({
        ...b,
        labels: b.labels.filter((l) => l.id !== labelId),
        lists: b.lists.map((l) => ({
          ...l,
          cards: l.cards.map((c) => ({ ...c, labelIds: c.labelIds.filter((id) => id !== labelId) })),
        })),
        templates: b.templates.map((c) => ({ ...c, labelIds: c.labelIds.filter((id) => id !== labelId) })),
        archivedCards: b.archivedCards.map((e) => ({
          ...e,
          card: { ...e.card, labelIds: e.card.labelIds.filter((id) => id !== labelId) },
        })),
      }));
      void call(`/api/labels/${labelId}`, { method: "DELETE" }, "Couldn't delete the label.");
    },
    [call, mutate]
  );

  /* ---------------------------- checklist actions --------------------------- */

  const addChecklist = useCallback(
    async (cardId: string, title: string) => {
      const res = await call(`/api/cards/${cardId}/checklists`, post({ title }), "Couldn't add the checklist.");
      if (res) {
        const checklist = (await res.json()) as ChecklistDTO;
        mutate((b) => updateCardEverywhere(b, cardId, (c) => updateChecklists(c, (cls) => [...cls, checklist])));
      }
    },
    [call, mutate]
  );

  const renameChecklist = useCallback(
    (cardId: string, checklistId: string, title: string) => {
      mutate((b) =>
        updateCardEverywhere(b, cardId, (c) =>
          updateChecklists(c, (cls) => cls.map((cl) => (cl.id === checklistId ? { ...cl, title } : cl)))
        )
      );
      void call(`/api/checklists/${checklistId}`, json({ title }), "Couldn't rename the checklist.");
    },
    [call, mutate]
  );

  const deleteChecklist = useCallback(
    (cardId: string, checklistId: string) => {
      mutate((b) =>
        updateCardEverywhere(b, cardId, (c) =>
          updateChecklists(c, (cls) => cls.filter((cl) => cl.id !== checklistId))
        )
      );
      void call(`/api/checklists/${checklistId}`, { method: "DELETE" }, "Couldn't delete the checklist.");
    },
    [call, mutate]
  );

  const addChecklistItem = useCallback(
    async (cardId: string, checklistId: string, text: string) => {
      const res = await call(
        `/api/checklists/${checklistId}/items`,
        post({ text }),
        "Couldn't add the item."
      );
      if (res) {
        const item = (await res.json()) as ChecklistDTO["items"][number];
        mutate((b) =>
          updateCardEverywhere(b, cardId, (c) =>
            updateChecklists(c, (cls) =>
              cls.map((cl) => (cl.id === checklistId ? { ...cl, items: [...cl.items, item] } : cl))
            )
          )
        );
      }
    },
    [call, mutate]
  );

  const updateChecklistItem = useCallback(
    (cardId: string, checklistId: string, itemId: string, patch: { text?: string; done?: boolean }) => {
      mutate((b) =>
        updateCardEverywhere(b, cardId, (c) =>
          updateChecklists(c, (cls) =>
            cls.map((cl) =>
              cl.id === checklistId
                ? { ...cl, items: cl.items.map((it) => (it.id === itemId ? { ...it, ...patch } : it)) }
                : cl
            )
          )
        )
      );
      void call(`/api/checklist-items/${itemId}`, json(patch), "Couldn't update the item.");
    },
    [call, mutate]
  );

  const deleteChecklistItem = useCallback(
    (cardId: string, checklistId: string, itemId: string) => {
      mutate((b) =>
        updateCardEverywhere(b, cardId, (c) =>
          updateChecklists(c, (cls) =>
            cls.map((cl) =>
              cl.id === checklistId ? { ...cl, items: cl.items.filter((it) => it.id !== itemId) } : cl
            )
          )
        )
      );
      void call(`/api/checklist-items/${itemId}`, { method: "DELETE" }, "Couldn't delete the item.");
    },
    [call, mutate]
  );

  /* --------------------------------------------------------------------- */

  const value = useMemo<BoardStore>(
    () => ({
      board,
      filters,
      setFilters,
      mutate,
      refetch,
      renameBoard,
      setBoardAppearance,
      deleteBoard,
      addList,
      renameList,
      setWipLimit,
      archiveList,
      restoreList,
      deleteList,
      commitListMove,
      copyList,
      moveAllCards,
      addCard,
      updateCard,
      archiveCard,
      restoreCard,
      deleteCard,
      commitCardMove,
      copyCard,
      makeTemplate,
      addLabel,
      updateLabel,
      deleteLabel,
      addChecklist,
      renameChecklist,
      deleteChecklist,
      addChecklistItem,
      updateChecklistItem,
      deleteChecklistItem,
    }),
    [
      board,
      filters,
      mutate,
      refetch,
      renameBoard,
      setBoardAppearance,
      deleteBoard,
      addList,
      renameList,
      setWipLimit,
      archiveList,
      restoreList,
      deleteList,
      commitListMove,
      copyList,
      moveAllCards,
      addCard,
      updateCard,
      archiveCard,
      restoreCard,
      deleteCard,
      commitCardMove,
      copyCard,
      makeTemplate,
      addLabel,
      updateLabel,
      deleteLabel,
      addChecklist,
      renameChecklist,
      deleteChecklist,
      addChecklistItem,
      updateChecklistItem,
      deleteChecklistItem,
    ]
  );

  return <BoardContext.Provider value={value}>{children}</BoardContext.Provider>;
}
