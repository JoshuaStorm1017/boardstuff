"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ActivityDTO, CardDTO, ChecklistDTO } from "@/lib/types";
import { renderMarkdown } from "@/lib/markdown";
import { dueStatus, formatDue, formatTimestamp, fromDateInputValue, toDateInputValue } from "@/lib/dates";
import { COVER_COLORS, LABEL_COLORS, labelColor } from "@/lib/palette";
import { useBoard, findCard } from "./store";
import { Dialog, Menu, MenuItem, MenuSeparator } from "@/components/ui";
import { useToast } from "@/components/toast";
import {
  IconActivity,
  IconArchive,
  IconArrowRight,
  IconCalendar,
  IconCheck,
  IconChecklist,
  IconCopy,
  IconImage,
  IconLabel,
  IconPencil,
  IconPlus,
  IconTemplate,
  IconTrash,
  IconX,
} from "@/components/icons";

export function CardModal({ cardId, onClose }: { cardId: string; onClose: () => void }) {
  const {
    board,
    mutate,
    updateCard,
    archiveCard,
    restoreCard,
    deleteCard,
    copyCard,
    makeTemplate,
    commitCardMove,
    addChecklist,
  } = useBoard();
  const toast = useToast();
  const card = findCard(board, cardId);
  const list = board.lists.find((l) => l.id === card?.listId);
  const archivedEntry = board.archivedCards.find((e) => e.card.id === cardId);
  const listName = list?.name ?? archivedEntry?.listName ?? "—";

  const [activity, setActivity] = useState<ActivityDTO[] | null>(null);
  const [editingDesc, setEditingDesc] = useState(false);
  const [descDraft, setDescDraft] = useState("");
  const [titleDraft, setTitleDraft] = useState(card?.title ?? "");
  const [editingTitle, setEditingTitle] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/cards/${cardId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { activity?: ActivityDTO[] } | null) => {
        if (!cancelled && data?.activity) setActivity(data.activity);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [cardId]);

  const close = useCallback(() => {
    setConfirmDelete(false);
    onClose();
  }, [onClose]);

  if (!card) return null;
  const due = dueStatus(card.dueDate);

  function commitTitle() {
    setEditingTitle(false);
    const t = titleDraft.trim();
    if (t !== "" && t !== card!.title) updateCard(cardId, { title: t });
    else setTitleDraft(card!.title);
  }

  function toggleLabel(labelId: string) {
    const has = card!.labelIds.includes(labelId);
    const next = has ? card!.labelIds.filter((id) => id !== labelId) : [...card!.labelIds, labelId];
    updateCard(cardId, { labelIds: next });
  }

  async function uploadCover(file: File) {
    const form = new FormData();
    form.append("file", file);
    const res = await fetch("/api/uploads", { method: "POST", body: form }).catch(() => null);
    if (!res || !res.ok) {
      const err = res ? ((await res.json().catch(() => null)) as { error?: string } | null) : null;
      toast(err?.error ?? "Upload failed.");
      return;
    }
    const { url } = (await res.json()) as { url: string };
    updateCard(cardId, { coverImage: url, coverColor: null });
  }

  return (
    <Dialog open onClose={close} wide>
      {/* Cover */}
      {card.coverImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={card.coverImage} alt="" className="h-44 w-full rounded-t-2xl object-cover" />
      ) : card.coverColor ? (
        <div className="h-16 w-full rounded-t-2xl" style={{ background: card.coverColor }} />
      ) : null}

      <div className="flex flex-col gap-6 p-6 md:flex-row">
        {/* ----------------------------- main column ----------------------------- */}
        <div className="min-w-0 flex-1">
          {/* Status banners */}
          {card.archived && (
            <div className="mb-3 flex items-center justify-between rounded-lg bg-warn/15 px-3 py-2 text-sm">
              <span className="flex items-center gap-2 font-medium">
                <IconArchive size={15} /> This card is archived
              </span>
              <button onClick={() => void restoreCard(cardId)} className="rounded-md bg-surface px-2.5 py-1 text-xs font-medium hover:bg-surface-2">
                Restore
              </button>
            </div>
          )}
          {card.isTemplate && (
            <div className="mb-3 flex items-center gap-2 rounded-lg bg-accent-soft px-3 py-2 text-sm font-medium text-accent">
              <IconTemplate size={15} /> This is a card template
            </div>
          )}

          {/* Title */}
          {editingTitle ? (
            <input
              autoFocus
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={commitTitle}
              onKeyDown={(e) => {
                if (e.key === "Enter") commitTitle();
                if (e.key === "Escape") {
                  setTitleDraft(card.title);
                  setEditingTitle(false);
                }
              }}
              className="w-full rounded-lg border border-accent bg-surface-2 px-2 py-1 font-display text-xl font-semibold outline-none"
              maxLength={300}
            />
          ) : (
            <button
              onClick={() => {
                setTitleDraft(card.title);
                setEditingTitle(true);
              }}
              className="w-full rounded-lg px-2 py-1 text-left font-display text-xl font-semibold hover:bg-surface-2"
              title="Click to rename"
            >
              {card.title}
            </button>
          )}
          <p className="mt-0.5 px-2 font-mono text-[11px] text-ink-faint">
            in <span className="text-ink-soft">{listName}</span>
          </p>

          {/* Labels + due chips */}
          {(card.labelIds.length > 0 || card.dueDate) && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5 px-2">
              {card.labelIds.map((id) => {
                const l = board.labels.find((x) => x.id === id);
                if (!l) return null;
                const c = labelColor(l.color);
                return (
                  <span key={id} className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold" style={{ background: c.bg, color: c.fg }}>
                    {l.name}
                  </span>
                );
              })}
              {card.dueDate && (
                <span
                  className={`flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-medium ${
                    due === "overdue"
                      ? "bg-danger/15 text-danger"
                      : due === "due-soon"
                        ? "bg-warn/20 text-[color-mix(in_oklab,var(--warn)_55%,var(--ink))]"
                        : "bg-surface-2 text-ink-soft"
                  }`}
                >
                  <IconCalendar size={12} />
                  {formatDue(card.dueDate)}
                  {due === "overdue" && " · overdue"}
                  {due === "due-soon" && " · due soon"}
                </span>
              )}
            </div>
          )}

          {/* Description */}
          <section className="mt-5 px-2">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-ink-soft">
                <IconPencil size={14} /> Description
              </h3>
              {!editingDesc && card.description.trim() !== "" && (
                <button
                  onClick={() => {
                    setDescDraft(card.description);
                    setEditingDesc(true);
                  }}
                  className="rounded-md px-2 py-1 text-xs text-ink-faint hover:bg-surface-2 hover:text-ink"
                >
                  Edit
                </button>
              )}
            </div>
            {editingDesc ? (
              <div>
                <textarea
                  autoFocus
                  value={descDraft}
                  onChange={(e) => setDescDraft(e.target.value)}
                  rows={8}
                  placeholder="Write a description… markdown is rendered: # headings, **bold**, - lists, `code`, [links](https://…)"
                  className="w-full resize-y rounded-xl border border-line bg-surface-2 p-3 font-mono text-[13px] leading-relaxed outline-none placeholder:font-sans focus:border-accent"
                  maxLength={20000}
                />
                <div className="mt-2 flex gap-2">
                  <button
                    onClick={() => {
                      updateCard(cardId, { description: descDraft });
                      setEditingDesc(false);
                    }}
                    className="rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-accent-ink hover:bg-accent-strong"
                  >
                    Save
                  </button>
                  <button
                    onClick={() => setEditingDesc(false)}
                    className="rounded-lg px-3 py-1.5 text-xs text-ink-faint hover:bg-surface-2 hover:text-ink"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : card.description.trim() === "" ? (
              <button
                onClick={() => {
                  setDescDraft("");
                  setEditingDesc(true);
                }}
                className="w-full rounded-xl border border-dashed border-line-strong px-3 py-4 text-left text-sm text-ink-faint hover:border-accent hover:text-ink"
              >
                Add a description — markdown welcome…
              </button>
            ) : (
              <div
                className="md cursor-text rounded-xl px-1 py-1"
                onDoubleClick={() => {
                  setDescDraft(card.description);
                  setEditingDesc(true);
                }}
                dangerouslySetInnerHTML={{ __html: renderMarkdown(card.description) }}
              />
            )}
          </section>

          {/* Checklists */}
          {card.checklists.map((cl) => (
            <ChecklistSection key={cl.id} cardId={cardId} checklist={cl} />
          ))}

          {/* Activity */}
          <section className="mt-7 px-2">
            <h3 className="mb-2 flex items-center gap-2 font-display text-sm font-semibold text-ink-soft">
              <IconActivity size={14} /> Activity
            </h3>
            {activity === null ? (
              <p className="text-xs text-ink-faint">Loading…</p>
            ) : activity.length === 0 ? (
              <p className="text-xs text-ink-faint">No activity yet.</p>
            ) : (
              <ul className="space-y-2">
                {activity.map((a) => (
                  <li key={a.id} className="text-[13px] leading-snug">
                    <span className="text-ink">{a.message}</span>
                    <span className="ml-2 font-mono text-[10.5px] text-ink-faint">{formatTimestamp(a.createdAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* ------------------------------ side column ----------------------------- */}
        <aside className="w-full flex-none space-y-1.5 md:w-52">
          <p className="px-1 font-mono text-[10.5px] uppercase tracking-[0.15em] text-ink-faint">Add to card</p>

          {/* Labels */}
          <Menu
            align="right"
            button={<SideButton icon={<IconLabel size={15} />}>Labels</SideButton>}
          >
            {() => (
              <div className="w-56 p-1">
                <p className="px-2 pb-1.5 pt-1 font-mono text-[10.5px] uppercase tracking-wider text-ink-faint">Toggle labels</p>
                {board.labels.map((l) => {
                  const c = labelColor(l.color);
                  const on = card.labelIds.includes(l.id);
                  return (
                    <button
                      key={l.id}
                      onClick={() => toggleLabel(l.id)}
                      className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-surface-2"
                    >
                      <span className="h-5 flex-1 rounded-md px-2 text-left text-[11px] font-semibold leading-5" style={{ background: c.bg, color: c.fg }}>
                        {l.name}
                      </span>
                      {on && <IconCheck size={14} className="text-accent" />}
                    </button>
                  );
                })}
                {board.labels.length === 0 && (
                  <p className="px-2 py-2 text-xs text-ink-faint">No labels yet — manage them from the board menu.</p>
                )}
              </div>
            )}
          </Menu>

          {/* Due date */}
          <Menu align="right" button={<SideButton icon={<IconCalendar size={15} />}>Due date</SideButton>}>
            {(closeMenu) => (
              <div className="w-60 p-3">
                <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-wider text-ink-faint">
                  Due date
                </label>
                <input
                  type="date"
                  defaultValue={toDateInputValue(card.dueDate)}
                  onChange={(e) => {
                    const iso = fromDateInputValue(e.target.value);
                    if (iso) {
                      updateCard(cardId, { dueDate: iso });
                      closeMenu();
                    }
                  }}
                  className="w-full rounded-lg border border-line bg-surface-2 px-2.5 py-2 text-sm outline-none focus:border-accent"
                />
                {card.dueDate && (
                  <button
                    onClick={() => {
                      updateCard(cardId, { dueDate: null });
                      closeMenu();
                    }}
                    className="mt-2 w-full rounded-lg border border-line px-2.5 py-1.5 text-xs text-ink-soft hover:bg-surface-2"
                  >
                    Remove due date
                  </button>
                )}
              </div>
            )}
          </Menu>

          {/* Checklist */}
          <SideButton icon={<IconChecklist size={15} />} onClick={() => void addChecklist(cardId, "Checklist")}>
            Checklist
          </SideButton>

          {/* Cover */}
          <Menu align="right" button={<SideButton icon={<IconImage size={15} />}>Cover</SideButton>}>
            {(closeMenu) => (
              <div className="w-56 p-3">
                <p className="mb-1.5 font-mono text-[10.5px] uppercase tracking-wider text-ink-faint">Color</p>
                <div className="flex flex-wrap gap-1.5">
                  {COVER_COLORS.map((c) => (
                    <button
                      key={c}
                      onClick={() => updateCard(cardId, { coverColor: c })}
                      className={`h-7 w-9 rounded-md transition-transform hover:scale-105 ${card.coverColor === c ? "ring-2 ring-accent ring-offset-2 ring-offset-surface" : ""}`}
                      style={{ background: c }}
                      aria-label={`Cover color ${c}`}
                    />
                  ))}
                </div>
                <p className="mb-1.5 mt-3 font-mono text-[10.5px] uppercase tracking-wider text-ink-faint">Image</p>
                <button
                  onClick={() => fileRef.current?.click()}
                  className="w-full rounded-lg border border-line px-2.5 py-1.5 text-xs text-ink-soft hover:bg-surface-2"
                >
                  Upload image…
                </button>
                {(card.coverColor || card.coverImage) && (
                  <button
                    onClick={() => {
                      updateCard(cardId, card.coverImage ? { coverImage: null } : { coverColor: null });
                      closeMenu();
                    }}
                    className="mt-2 w-full rounded-lg px-2.5 py-1.5 text-xs text-danger hover:bg-danger/10"
                  >
                    Remove cover
                  </button>
                )}
              </div>
            )}
          </Menu>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/gif,image/webp"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void uploadCover(f);
              e.target.value = "";
            }}
          />

          <p className="px-1 pt-3 font-mono text-[10.5px] uppercase tracking-[0.15em] text-ink-faint">Actions</p>

          {/* Move to list */}
          {!card.archived && board.lists.length > 1 && (
            <Menu align="right" button={<SideButton icon={<IconArrowRight size={15} />}>Move to…</SideButton>}>
              {(closeMenu) =>
                board.lists
                  .filter((l) => l.id !== card.listId)
                  .map((l) => (
                    <MenuItem
                      key={l.id}
                      onClick={() => {
                        closeMenu();
                        moveToList(l.id);
                      }}
                    >
                      {l.name}
                    </MenuItem>
                  ))
              }
            </Menu>
          )}

          <SideButton icon={<IconCopy size={15} />} onClick={() => void copyCard(cardId)}>
            Copy card
          </SideButton>

          <SideButton
            icon={<IconTemplate size={15} />}
            onClick={() => void makeTemplate(cardId, !card.isTemplate)}
          >
            {card.isTemplate ? "Stop being a template" : "Make template"}
          </SideButton>

          {card.archived ? (
            <SideButton icon={<IconArchive size={15} />} onClick={() => void restoreCard(cardId)}>
              Restore
            </SideButton>
          ) : (
            <SideButton
              icon={<IconArchive size={15} />}
              onClick={() => {
                archiveCard(cardId);
                close();
              }}
            >
              Archive
            </SideButton>
          )}

          {confirmDelete ? (
            <div className="rounded-lg border border-danger/40 p-2">
              <p className="mb-2 text-xs text-ink-soft">Delete forever? No undo.</p>
              <div className="flex gap-1.5">
                <button
                  onClick={() => {
                    deleteCard(cardId);
                    close();
                  }}
                  className="flex-1 rounded-md bg-danger px-2 py-1.5 text-xs font-medium text-white hover:opacity-90"
                >
                  Delete
                </button>
                <button
                  onClick={() => setConfirmDelete(false)}
                  className="rounded-md px-2 py-1.5 text-xs text-ink-faint hover:bg-surface-2"
                >
                  <IconX size={13} />
                </button>
              </div>
            </div>
          ) : (
            <SideButton danger icon={<IconTrash size={15} />} onClick={() => setConfirmDelete(true)}>
              Delete
            </SideButton>
          )}
        </aside>
      </div>
    </Dialog>
  );

  function moveToList(toListId: string) {
    if (!card) return;
    const target = board.lists.find((l) => l.id === toListId);
    if (!target) return;
    const fromListId = card.listId;
    const toIndex = target.cards.length; // append
    mutate((b) => ({
      ...b,
      lists: b.lists.map((l) => {
        if (l.id === fromListId) return { ...l, cards: l.cards.filter((c) => c.id !== cardId) };
        if (l.id === toListId) return { ...l, cards: [...l.cards, { ...card, listId: toListId }] };
        return l;
      }),
    }));
    void commitCardMove(cardId, toListId, toIndex);
  }
}

function SideButton({
  icon,
  children,
  onClick,
  danger,
}: {
  icon: React.ReactNode;
  children: React.ReactNode;
  onClick?: () => void;
  danger?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex w-full items-center gap-2.5 rounded-lg border border-line bg-surface-2 px-3 py-2 text-left text-[13px] font-medium transition-colors ${
        danger ? "text-danger hover:border-danger/50 hover:bg-danger/10" : "text-ink hover:border-line-strong hover:bg-column"
      }`}
    >
      <span className="text-ink-faint">{icon}</span>
      {children}
    </button>
  );
}

/* ------------------------------- checklists ------------------------------- */

function ChecklistSection({ cardId, checklist }: { cardId: string; checklist: ChecklistDTO }) {
  const { renameChecklist, deleteChecklist, addChecklistItem, updateChecklistItem, deleteChecklistItem } =
    useBoard();
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState("");
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(checklist.title);
  const inputRef = useRef<HTMLInputElement>(null);

  const total = checklist.items.length;
  const done = checklist.items.filter((i) => i.done).length;
  const pct = total === 0 ? 0 : Math.round((done / total) * 100);

  async function submitItem() {
    const t = text.trim();
    if (t === "") return;
    setText("");
    inputRef.current?.focus();
    await addChecklistItem(cardId, checklist.id, t);
  }

  return (
    <section className="mt-6 px-2">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        {editingTitle ? (
          <input
            autoFocus
            value={titleDraft}
            onChange={(e) => setTitleDraft(e.target.value)}
            onBlur={() => {
              setEditingTitle(false);
              const t = titleDraft.trim();
              if (t !== "" && t !== checklist.title) renameChecklist(cardId, checklist.id, t);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") (e.target as HTMLInputElement).blur();
              if (e.key === "Escape") {
                setTitleDraft(checklist.title);
                setEditingTitle(false);
              }
            }}
            className="rounded-md border border-accent bg-surface-2 px-2 py-0.5 font-display text-sm font-semibold outline-none"
            maxLength={120}
          />
        ) : (
          <button
            onClick={() => {
              setTitleDraft(checklist.title);
              setEditingTitle(true);
            }}
            className="flex items-center gap-2 rounded-md px-1 font-display text-sm font-semibold text-ink-soft hover:text-ink"
          >
            <IconChecklist size={14} /> {checklist.title}
          </button>
        )}
        <button
          onClick={() => deleteChecklist(cardId, checklist.id)}
          className="rounded-md px-2 py-1 text-xs text-ink-faint hover:bg-surface-2 hover:text-danger"
        >
          Delete
        </button>
      </div>

      {/* Progress */}
      <div className="mb-2 flex items-center gap-2.5">
        <span className="w-9 text-right font-mono text-[11px] text-ink-faint">{pct}%</span>
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
          <div
            className={`h-full rounded-full transition-[width] duration-300 ${pct === 100 ? "bg-ok" : "bg-accent"}`}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      <ul className="space-y-0.5">
        {checklist.items.map((item) => (
          <li key={item.id} className="group/item flex items-start gap-2.5 rounded-lg px-1.5 py-1 hover:bg-surface-2">
            <button
              onClick={() => updateChecklistItem(cardId, checklist.id, item.id, { done: !item.done })}
              aria-label={item.done ? "Mark incomplete" : "Mark complete"}
              className={`mt-0.5 flex h-4.5 w-4.5 flex-none items-center justify-center rounded-[5px] border transition-colors ${
                item.done ? "border-accent bg-accent text-accent-ink" : "border-line-strong bg-surface hover:border-accent"
              }`}
            >
              {item.done && <IconCheck size={11} />}
            </button>
            <span className={`flex-1 text-[13.5px] leading-snug ${item.done ? "text-ink-faint line-through" : "text-ink"}`}>
              {item.text}
            </span>
            <button
              onClick={() => deleteChecklistItem(cardId, checklist.id, item.id)}
              aria-label="Delete item"
              className="rounded p-0.5 text-ink-faint opacity-0 hover:text-danger group-hover/item:opacity-100"
            >
              <IconX size={13} />
            </button>
          </li>
        ))}
      </ul>

      {adding ? (
        <div className="mt-1.5">
          <input
            ref={inputRef}
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void submitItem();
              if (e.key === "Escape") setAdding(false);
            }}
            placeholder="Add an item…"
            className="w-full rounded-lg border border-line bg-surface-2 px-2.5 py-1.5 text-[13px] outline-none focus:border-accent"
            maxLength={500}
          />
          <div className="mt-1.5 flex gap-1.5">
            <button
              onClick={() => void submitItem()}
              disabled={text.trim() === ""}
              className="rounded-md bg-accent px-2.5 py-1 text-xs font-medium text-accent-ink hover:bg-accent-strong disabled:opacity-50"
            >
              Add
            </button>
            <button onClick={() => setAdding(false)} className="rounded-md px-2 py-1 text-xs text-ink-faint hover:bg-surface-2">
              Done
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => setAdding(true)}
          className="mt-1.5 flex items-center gap-1.5 rounded-md px-1.5 py-1 text-xs text-ink-faint hover:bg-surface-2 hover:text-ink"
        >
          <IconPlus size={13} /> Add item
        </button>
      )}
    </section>
  );
}
