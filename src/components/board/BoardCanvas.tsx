"use client";

/**
 * Drag-and-drop canvas. Lists sort horizontally; cards sort vertically and
 * move between lists. All drags are optimistic — local arrays are the render
 * order, and onDragEnd commits the final index to the API (which persists a
 * float position via the ordering engine).
 */

import { useRef, useState } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCenter,
  closestCorners,
  pointerWithin,
  rectIntersection,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, horizontalListSortingStrategy } from "@dnd-kit/sortable";
import type { CardDTO, ListDTO } from "@/lib/types";
import { useBoard, type ClientBoard } from "./store";
import { ListColumn } from "./ListColumn";
import { CardFace } from "./CardItem";
import { IconPlus } from "@/components/icons";

function findListOfCard(b: ClientBoard, cardId: string): ListDTO | undefined {
  return b.lists.find((l) => l.cards.some((c) => c.id === cardId));
}

export function BoardCanvas({ onOpenCard }: { onOpenCard: (cardId: string) => void }) {
  const { board, mutate, refetch, commitCardMove, commitListMove, addList } = useBoard();
  const [activeCard, setActiveCard] = useState<CardDTO | null>(null);
  const [activeList, setActiveList] = useState<ListDTO | null>(null);
  const [addingList, setAddingList] = useState(false);
  const [listName, setListName] = useState("");
  // Live board ref so drag handlers always see the latest order.
  const boardLive = useRef(board);
  boardLive.current = board;

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  /** Lists collide with lists; cards collide with cards and list zones. */
  const collisionDetection: CollisionDetection = (args) => {
    const type = args.active.data.current?.type;
    if (type === "list") {
      const lists = args.droppableContainers.filter((d) => d.data.current?.type === "list");
      return closestCenter({ ...args, droppableContainers: lists });
    }
    const cardTargets = args.droppableContainers.filter(
      (d) => d.data.current?.type === "card" || d.data.current?.type === "zone"
    );
    const within = pointerWithin({ ...args, droppableContainers: cardTargets });
    if (within.length > 0) return within;
    const intersect = rectIntersection({ ...args, droppableContainers: cardTargets });
    if (intersect.length > 0) return intersect;
    return closestCorners({ ...args, droppableContainers: cardTargets });
  };

  function handleDragStart(event: DragStartEvent) {
    const data = event.active.data.current;
    if (data?.type === "card") {
      const list = findListOfCard(boardLive.current, String(event.active.id));
      setActiveCard(list?.cards.find((c) => c.id === event.active.id) ?? null);
    } else if (data?.type === "list") {
      setActiveList(boardLive.current.lists.find((l) => l.id === event.active.id) ?? null);
    }
  }

  /** Cross-list card movement happens live, while dragging. */
  function handleDragOver(event: DragOverEvent) {
    const { active, over } = event;
    if (!over || active.data.current?.type !== "card") return;
    const cardId = String(active.id);
    const b = boardLive.current;
    const sourceList = findListOfCard(b, cardId);
    if (!sourceList) return;

    let targetList: ListDTO | undefined;
    if (over.data.current?.type === "card") {
      targetList = findListOfCard(b, String(over.id));
    } else if (over.data.current?.type === "zone") {
      targetList = b.lists.find((l) => l.id === over.data.current?.listId);
    }
    if (!targetList || targetList.id === sourceList.id) return;

    const card = sourceList.cards.find((c) => c.id === cardId);
    if (!card) return;

    // Insert position: above/below the hovered card, or at the end of the zone.
    let insertIndex = targetList.cards.length;
    if (over.data.current?.type === "card") {
      const overIndex = targetList.cards.findIndex((c) => c.id === over.id);
      if (overIndex >= 0) {
        const isBelow =
          active.rect.current.translated &&
          active.rect.current.translated.top > over.rect.top + over.rect.height / 2;
        insertIndex = overIndex + (isBelow ? 1 : 0);
      }
    }

    mutate((prev) => ({
      ...prev,
      lists: prev.lists.map((l) => {
        if (l.id === sourceList.id) return { ...l, cards: l.cards.filter((c) => c.id !== cardId) };
        if (l.id === targetList.id) {
          const cards = [...l.cards];
          cards.splice(Math.min(insertIndex, cards.length), 0, { ...card, listId: l.id });
          return { ...l, cards };
        }
        return l;
      }),
    }));
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    const type = active.data.current?.type;
    setActiveCard(null);
    setActiveList(null);

    if (type === "list") {
      if (!over || over.id === active.id) return;
      const b = boardLive.current;
      const from = b.lists.findIndex((l) => l.id === active.id);
      const to = b.lists.findIndex((l) => l.id === over.id);
      if (from === -1 || to === -1 || from === to) return;
      mutate((prev) => ({ ...prev, lists: arrayMove(prev.lists, from, to) }));
      void commitListMove(String(active.id), to);
      return;
    }

    if (type === "card") {
      const cardId = String(active.id);
      const b = boardLive.current;
      const list = findListOfCard(b, cardId);
      if (!list) return;

      let finalList = list;
      // Final same-list reorder if dropped over a sibling card.
      if (over && over.data.current?.type === "card" && over.id !== active.id) {
        const overList = findListOfCard(b, String(over.id));
        if (overList && overList.id === list.id) {
          const from = list.cards.findIndex((c) => c.id === cardId);
          const to = list.cards.findIndex((c) => c.id === over.id);
          if (from !== -1 && to !== -1 && from !== to) {
            mutate((prev) => ({
              ...prev,
              lists: prev.lists.map((l) =>
                l.id === list.id ? { ...l, cards: arrayMove(l.cards, from, to) } : l
              ),
            }));
            finalList = { ...list, cards: arrayMove(list.cards, from, to) };
          }
        }
      }

      const finalIndex = finalList.cards.findIndex((c) => c.id === cardId);
      if (finalIndex === -1) return;
      void commitCardMove(cardId, finalList.id, finalIndex);
    }
  }

  function handleDragCancel() {
    setActiveCard(null);
    setActiveList(null);
    // Cross-list previews may have mutated local state — restore the truth.
    void refetch();
  }

  async function submitNewList() {
    const name = listName.trim();
    if (name === "") return;
    setListName("");
    await addList(name);
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
    >
      <div className="flex h-full items-start gap-3.5 overflow-x-auto px-5 pb-5 pt-1.5">
        <SortableContext items={board.lists.map((l) => l.id)} strategy={horizontalListSortingStrategy}>
          {board.lists.map((list, i) => (
            <div key={list.id} className="rise-in h-full" style={{ animationDelay: `${Math.min(i * 50, 300)}ms` }}>
              <ListColumn list={list} onOpenCard={onOpenCard} />
            </div>
          ))}
        </SortableContext>

        {/* Add list */}
        <div className="w-[280px] flex-none">
          {addingList ? (
            <form
              className="rounded-2xl border border-accent/60 bg-column p-2.5 shadow-sm"
              onSubmit={(e) => {
                e.preventDefault();
                void submitNewList();
              }}
            >
              <input
                autoFocus
                value={listName}
                onChange={(e) => setListName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setAddingList(false);
                    setListName("");
                  }
                }}
                placeholder="List name…"
                className="w-full rounded-lg border border-line bg-surface px-2.5 py-2 font-display text-sm font-semibold outline-none placeholder:font-sans placeholder:font-normal placeholder:text-ink-faint focus:border-accent"
                maxLength={120}
              />
              <div className="flex items-center gap-1.5 pt-2">
                <button
                  type="submit"
                  disabled={listName.trim() === ""}
                  className="rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-accent-ink hover:bg-accent-strong disabled:opacity-50"
                >
                  Add list
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAddingList(false);
                    setListName("");
                  }}
                  className="rounded-md px-2.5 py-1.5 text-xs text-ink-faint hover:bg-surface hover:text-ink"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <button
              onClick={() => setAddingList(true)}
              className="flex w-full items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-line-strong px-3 py-3.5 text-sm text-ink-faint transition-colors hover:border-accent hover:text-accent"
            >
              <IconPlus size={15} /> Add list
            </button>
          )}
        </div>
      </div>

      <DragOverlay dropAnimation={{ duration: 180, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }}>
        {activeCard ? (
          <div className="w-[260px]">
            <CardFace card={activeCard} labels={board.labels} overlay />
          </div>
        ) : activeList ? (
          <div className="w-[280px] rotate-1 rounded-2xl border border-accent/60 bg-column p-3 opacity-95 shadow-[var(--card-shadow-lift)]">
            <span className="font-display text-sm font-semibold">{activeList.name}</span>
            <p className="mt-1 font-mono text-[11px] text-ink-faint">
              {activeList.cards.length} card{activeList.cards.length === 1 ? "" : "s"}
            </p>
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
