"use client";

import { useEffect, useRef, useState } from "react";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { useDroppable } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import type { CardDTO, ListDTO } from "@/lib/types";
import { useBoard, cardMatchesFilters, filtersActive } from "./store";
import { CardItem } from "./CardItem";
import { Menu, MenuItem, MenuSeparator, Dialog } from "@/components/ui";
import {
  IconArchive,
  IconArrowRight,
  IconCopy,
  IconDots,
  IconPencil,
  IconPlus,
  IconTemplate,
  IconTrash,
  IconX,
} from "@/components/icons";

export function ListColumn({
  list,
  onOpenCard,
}: {
  list: ListDTO;
  onOpenCard: (cardId: string) => void;
}) {
  const { board, filters, renameList, setWipLimit, archiveList, deleteList, copyList, moveAllCards, addCard } =
    useBoard();
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(list.name);
  const [composing, setComposing] = useState(false);
  const [wipDialog, setWipDialog] = useState(false);
  const [deleteDialog, setDeleteDialog] = useState(false);

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: list.id,
    data: { type: "list" },
  });

  const { setNodeRef: setZoneRef } = useDroppable({
    id: `zone:${list.id}`,
    data: { type: "zone", listId: list.id },
  });

  const active = filtersActive(filters);
  const visibleCards = active ? list.cards.filter((c) => cardMatchesFilters(c, filters)) : list.cards;
  const count = list.cards.length;
  const overWip = list.wipLimit !== null && count > list.wipLimit;

  function commitRename() {
    const next = nameDraft.trim();
    setEditingName(false);
    if (next !== "" && next !== list.name) renameList(list.id, next);
    else setNameDraft(list.name);
  }

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`flex h-full w-[280px] flex-none flex-col ${isDragging ? "opacity-40" : ""}`}
    >
      <div className="flex max-h-full flex-col rounded-2xl border border-line/70 bg-column shadow-sm">
        {/* Header — also the list drag handle. */}
        <div
          {...attributes}
          {...listeners}
          className="flex cursor-grab touch-none items-center gap-2 px-3 pb-1 pt-2.5 active:cursor-grabbing"
        >
          {editingName ? (
            <input
              autoFocus
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              onBlur={commitRename}
              onKeyDown={(e) => {
                if (e.key === "Enter") commitRename();
                if (e.key === "Escape") {
                  setNameDraft(list.name);
                  setEditingName(false);
                }
              }}
              onPointerDown={(e) => e.stopPropagation()}
              className="w-full rounded-md border border-accent bg-surface px-2 py-1 font-display text-sm font-semibold outline-none"
              maxLength={120}
            />
          ) : (
            <button
              onClick={() => {
                setNameDraft(list.name);
                setEditingName(true);
              }}
              onPointerDown={(e) => e.stopPropagation()}
              className="min-w-0 flex-1 truncate text-left font-display text-sm font-semibold text-ink"
              title={`${list.name} — click to rename`}
            >
              {list.name}
            </button>
          )}

          <span
            className={`flex-none rounded-md px-1.5 py-0.5 font-mono text-[11px] ${
              overWip ? "bg-danger/15 font-semibold text-danger" : "text-ink-faint"
            }`}
            title={list.wipLimit !== null ? `${count} of ${list.wipLimit} (WIP limit)` : `${count} cards`}
          >
            {list.wipLimit !== null ? `${count}/${list.wipLimit}` : count}
          </span>

          <span onPointerDown={(e) => e.stopPropagation()}>
            <Menu
              align="right"
              label={`List actions for ${list.name}`}
              button={
                <span className="flex h-6 w-6 items-center justify-center rounded-md text-ink-faint hover:bg-surface hover:text-ink">
                  <IconDots size={15} />
                </span>
              }
            >
              {(close) => (
                <>
                  <MenuItem icon={<IconPlus size={15} />} onClick={() => { close(); setComposing(true); }}>
                    Add card
                  </MenuItem>
                  <MenuItem icon={<IconPencil size={15} />} onClick={() => { close(); setNameDraft(list.name); setEditingName(true); }}>
                    Rename list
                  </MenuItem>
                  <MenuItem icon={<IconTemplate size={15} />} onClick={() => { close(); setWipDialog(true); }}>
                    {list.wipLimit !== null ? `WIP limit: ${list.wipLimit}…` : "Set WIP limit…"}
                  </MenuItem>
                  <MenuSeparator />
                  <MenuItem icon={<IconCopy size={15} />} onClick={() => { close(); void copyList(list.id); }}>
                    Copy list
                  </MenuItem>
                  {board.lists.length > 1 && (
                    <Menu
                      align="left"
                      button={
                        <span className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-ink hover:bg-surface-2">
                          <span className="text-ink-faint"><IconArrowRight size={15} /></span>
                          <span className="flex-1">Move all cards to…</span>
                        </span>
                      }
                    >
                      {(closeInner) =>
                        board.lists
                          .filter((l) => l.id !== list.id)
                          .map((l) => (
                            <MenuItem
                              key={l.id}
                              onClick={() => {
                                closeInner();
                                close();
                                void moveAllCards(list.id, l.id);
                              }}
                            >
                              {l.name}
                            </MenuItem>
                          ))
                      }
                    </Menu>
                  )}
                  <MenuSeparator />
                  <MenuItem icon={<IconArchive size={15} />} onClick={() => { close(); archiveList(list.id); }}>
                    Archive list
                  </MenuItem>
                  <MenuItem danger icon={<IconTrash size={15} />} onClick={() => { close(); setDeleteDialog(true); }}>
                    Delete list…
                  </MenuItem>
                </>
              )}
            </Menu>
          </span>
        </div>

        {/* WIP-exceeded hazard stripe */}
        {overWip && <div className="wip-exceeded mx-3 h-1 rounded-full opacity-70" title="WIP limit exceeded" />}

        {/* Cards */}
        <div ref={setZoneRef} className="min-h-[8px] flex-1 overflow-y-auto px-2.5 py-2">
          <SortableContext items={visibleCards.map((c) => c.id)} strategy={verticalListSortingStrategy}>
            <div className="flex flex-col gap-2">
              {visibleCards.map((card) => (
                <CardItem key={card.id} card={card} labels={board.labels} onOpen={onOpenCard} />
              ))}
            </div>
          </SortableContext>
          {active && visibleCards.length === 0 && list.cards.length > 0 && (
            <p className="px-1 py-2 text-center font-mono text-[11px] text-ink-faint">
              {list.cards.length} hidden by filters
            </p>
          )}
        </div>

        {/* Composer */}
        <div className="px-2.5 pb-2.5">
          {composing ? (
            <CardComposer list={list} onDone={() => setComposing(false)} onAdd={(title, templateId) => addCard(list.id, title, templateId)} />
          ) : (
            <button
              onClick={() => setComposing(true)}
              className="flex w-full items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] text-ink-faint transition-colors hover:bg-surface hover:text-ink"
            >
              <IconPlus size={14} /> Add a card
            </button>
          )}
        </div>
      </div>

      <WipDialog
        open={wipDialog}
        current={list.wipLimit}
        onClose={() => setWipDialog(false)}
        onSave={(v) => setWipLimit(list.id, v)}
      />

      <Dialog open={deleteDialog} onClose={() => setDeleteDialog(false)} title="Delete list">
        <div className="p-5">
          <p className="text-sm text-ink-soft">
            Delete <strong className="text-ink">{list.name}</strong> and its {count} card
            {count === 1 ? "" : "s"}? Archiving keeps them recoverable — deleting does not.
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <button onClick={() => setDeleteDialog(false)} className="rounded-lg border border-line px-3.5 py-2 text-sm hover:bg-surface-2">
              Cancel
            </button>
            <button
              onClick={() => {
                setDeleteDialog(false);
                deleteList(list.id);
              }}
              className="rounded-lg bg-danger px-3.5 py-2 text-sm font-medium text-white hover:opacity-90"
            >
              Delete forever
            </button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}

function CardComposer({
  list,
  onDone,
  onAdd,
}: {
  list: ListDTO;
  onDone: () => void;
  onAdd: (title: string, templateId?: string) => Promise<void>;
}) {
  const { board } = useBoard();
  const [title, setTitle] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    ref.current?.focus();
  }, []);

  async function submit() {
    const t = title.trim();
    if (t === "") return;
    setTitle("");
    ref.current?.focus();
    await onAdd(t);
  }

  return (
    <div className="rounded-xl border border-accent/60 bg-surface p-2 shadow-sm">
      <textarea
        ref={ref}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            void submit();
          }
          if (e.key === "Escape") onDone();
        }}
        placeholder={`Add a card to ${list.name}…`}
        rows={2}
        className="w-full resize-none bg-transparent px-1 py-0.5 text-[13.5px] outline-none placeholder:text-ink-faint"
        maxLength={300}
      />
      <div className="flex items-center gap-1.5 pt-1">
        <button
          onClick={() => void submit()}
          disabled={title.trim() === ""}
          className="rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-accent-ink hover:bg-accent-strong disabled:opacity-50"
        >
          Add card
        </button>
        {board.templates.length > 0 && (
          <Menu
            align="left"
            button={
              <span className="flex items-center gap-1 rounded-md px-2 py-1.5 text-xs text-ink-faint hover:bg-surface-2 hover:text-ink">
                <IconTemplate size={13} /> From template
              </span>
            }
          >
            {(close) =>
              board.templates.map((t) => (
                <MenuItem
                  key={t.id}
                  icon={<IconTemplate size={14} />}
                  onClick={() => {
                    close();
                    void onAdd(title.trim() === "" ? t.title : title.trim(), t.id);
                    setTitle("");
                    onDone();
                  }}
                >
                  {t.title}
                </MenuItem>
              ))
            }
          </Menu>
        )}
        <span className="flex-1" />
        <button onClick={onDone} aria-label="Close composer" className="rounded-md p-1.5 text-ink-faint hover:bg-surface-2 hover:text-ink">
          <IconX size={14} />
        </button>
      </div>
    </div>
  );
}

function WipDialog({
  open,
  current,
  onClose,
  onSave,
}: {
  open: boolean;
  current: number | null;
  onClose: () => void;
  onSave: (v: number | null) => void;
}) {
  const [value, setValue] = useState(current === null ? "" : String(current));
  useEffect(() => {
    if (open) setValue(current === null ? "" : String(current));
  }, [open, current]);

  return (
    <Dialog open={open} onClose={onClose} title="WIP limit">
      <form
        className="p-5"
        onSubmit={(e) => {
          e.preventDefault();
          const n = parseInt(value, 10);
          onSave(Number.isInteger(n) && n >= 1 ? n : null);
          onClose();
        }}
      >
        <p className="mb-3 text-sm text-ink-soft">
          Cap how many cards this list should hold. Going over highlights the list — a gentle
          &ldquo;finish something first&rdquo;.
        </p>
        <input
          autoFocus
          type="number"
          min={1}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="No limit"
          className="w-full rounded-lg border border-line bg-surface-2 px-3 py-2.5 text-sm outline-none focus:border-accent"
        />
        <div className="mt-4 flex justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              onSave(null);
              onClose();
            }}
            className="rounded-lg px-3 py-2 text-sm text-ink-faint hover:bg-surface-2 hover:text-ink"
          >
            Remove limit
          </button>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="rounded-lg border border-line px-3.5 py-2 text-sm hover:bg-surface-2">
              Cancel
            </button>
            <button type="submit" className="rounded-lg bg-accent px-3.5 py-2 text-sm font-medium text-accent-ink hover:bg-accent-strong">
              Save
            </button>
          </div>
        </div>
      </form>
    </Dialog>
  );
}
