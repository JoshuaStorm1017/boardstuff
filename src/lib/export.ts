/**
 * Export / import engine — the anti-lock-in headline.
 *
 * JSON export round-trips EXACTLY: export → import → export produces a
 * deep-equal document (modulo `exportedAt`). Labels are referenced by index
 * (names may collide), cards by [listIndex, cardIndex] for activity refs.
 * Markdown and CSV exports are one-way, human/spreadsheet-friendly.
 */

export const EXPORT_FORMAT = "boardstuff-board";
export const EXPORT_VERSION = 1;

export interface ExportChecklistItem {
  text: string;
  done: boolean;
}

export interface ExportChecklist {
  title: string;
  items: ExportChecklistItem[];
}

export interface ExportCard {
  title: string;
  description: string;
  dueDate: string | null;
  coverColor: string | null;
  coverImage: string | null;
  archived: boolean;
  isTemplate: boolean;
  /** Indexes into the board's `labels` array. */
  labels: number[];
  checklists: ExportChecklist[];
  createdAt: string;
}

export interface ExportList {
  name: string;
  wipLimit: number | null;
  archived: boolean;
  cards: ExportCard[];
}

export interface ExportActivity {
  type: string;
  message: string;
  createdAt: string;
  /** [listIndex, cardIndex] into this document, or null for board-level. */
  cardRef: [number, number] | null;
}

export interface ExportLabel {
  name: string;
  color: string;
}

export interface BoardExport {
  format: typeof EXPORT_FORMAT;
  version: number;
  exportedAt: string;
  board: {
    name: string;
    emoji: string | null;
    gradient: string;
    labels: ExportLabel[];
    lists: ExportList[];
    activities: ExportActivity[];
  };
}

/* ------------------------------------------------------------------ */
/* Validation (imports come from the outside world — trust nothing).  */
/* ------------------------------------------------------------------ */

export function validateBoardExport(doc: unknown): { ok: true; data: BoardExport } | { ok: false; error: string } {
  const fail = (error: string) => ({ ok: false as const, error });
  if (typeof doc !== "object" || doc === null) return fail("Not a JSON object.");
  const d = doc as Record<string, unknown>;
  if (d.format !== EXPORT_FORMAT) return fail(`Expected format "${EXPORT_FORMAT}".`);
  if (typeof d.version !== "number" || d.version > EXPORT_VERSION) {
    return fail("Unsupported export version.");
  }
  const b = d.board as Record<string, unknown> | undefined;
  if (typeof b !== "object" || b === null) return fail("Missing board object.");
  if (typeof b.name !== "string" || b.name.trim() === "") return fail("Board needs a name.");
  if (b.emoji !== null && typeof b.emoji !== "string") return fail("Bad emoji field.");
  if (typeof b.gradient !== "string") return fail("Bad gradient field.");
  if (!Array.isArray(b.labels)) return fail("labels must be an array.");
  for (const l of b.labels as unknown[]) {
    const ll = l as Record<string, unknown>;
    if (typeof ll?.name !== "string" || typeof ll?.color !== "string") return fail("Bad label entry.");
  }
  if (!Array.isArray(b.lists)) return fail("lists must be an array.");
  const labelCount = (b.labels as unknown[]).length;
  for (const list of b.lists as unknown[]) {
    const L = list as Record<string, unknown>;
    if (typeof L?.name !== "string") return fail("List needs a name.");
    if (L.wipLimit !== null && (typeof L.wipLimit !== "number" || L.wipLimit < 1)) return fail("Bad wipLimit.");
    if (typeof L.archived !== "boolean") return fail("Bad list archived flag.");
    if (!Array.isArray(L.cards)) return fail("List cards must be an array.");
    for (const card of L.cards as unknown[]) {
      const c = card as Record<string, unknown>;
      if (typeof c?.title !== "string") return fail("Card needs a title.");
      if (typeof c.description !== "string") return fail("Bad card description.");
      if (c.dueDate !== null && (typeof c.dueDate !== "string" || Number.isNaN(Date.parse(c.dueDate)))) {
        return fail("Bad card dueDate.");
      }
      if (c.coverColor !== null && typeof c.coverColor !== "string") return fail("Bad coverColor.");
      if (c.coverImage !== null && typeof c.coverImage !== "string") return fail("Bad coverImage.");
      if (typeof c.archived !== "boolean" || typeof c.isTemplate !== "boolean") return fail("Bad card flags.");
      if (typeof c.createdAt !== "string" || Number.isNaN(Date.parse(c.createdAt))) return fail("Bad card createdAt.");
      if (!Array.isArray(c.labels) || (c.labels as unknown[]).some((n) => typeof n !== "number" || n < 0 || n >= labelCount || !Number.isInteger(n))) {
        return fail("Card labels must be valid label indexes.");
      }
      if (!Array.isArray(c.checklists)) return fail("Card checklists must be an array.");
      for (const cl of c.checklists as unknown[]) {
        const C = cl as Record<string, unknown>;
        if (typeof C?.title !== "string" || !Array.isArray(C.items)) return fail("Bad checklist.");
        for (const it of C.items as unknown[]) {
          const I = it as Record<string, unknown>;
          if (typeof I?.text !== "string" || typeof I?.done !== "boolean") return fail("Bad checklist item.");
        }
      }
    }
  }
  if (!Array.isArray(b.activities)) return fail("activities must be an array.");
  const lists = b.lists as Array<{ cards: unknown[] }>;
  for (const a of b.activities as unknown[]) {
    const A = a as Record<string, unknown>;
    if (typeof A?.type !== "string" || typeof A?.message !== "string") return fail("Bad activity entry.");
    if (typeof A.createdAt !== "string" || Number.isNaN(Date.parse(A.createdAt))) return fail("Bad activity createdAt.");
    if (A.cardRef !== null) {
      if (!Array.isArray(A.cardRef) || A.cardRef.length !== 2) return fail("Bad activity cardRef.");
      const [li, ci] = A.cardRef as [unknown, unknown];
      if (
        typeof li !== "number" || typeof ci !== "number" ||
        !Number.isInteger(li) || !Number.isInteger(ci) ||
        li < 0 || li >= lists.length || ci < 0 || ci >= lists[li].cards.length
      ) {
        return fail("Activity cardRef out of range.");
      }
    }
  }
  return { ok: true, data: doc as BoardExport };
}

/* ------------------------------------------------------------------ */
/* Markdown + CSV renderers (pure — take an already-built export doc) */
/* ------------------------------------------------------------------ */

export function boardToMarkdown(doc: BoardExport): string {
  const b = doc.board;
  const lines: string[] = [];
  lines.push(`# ${b.emoji ? `${b.emoji} ` : ""}${b.name}`);
  lines.push("");
  lines.push(`> Exported from BoardStuff on ${doc.exportedAt.slice(0, 10)}.`);
  lines.push("");
  for (const list of b.lists) {
    if (list.archived) continue;
    lines.push(`## ${list.name}${list.wipLimit ? ` (WIP limit ${list.wipLimit})` : ""}`);
    lines.push("");
    const live = list.cards.filter((c) => !c.archived && !c.isTemplate);
    if (live.length === 0) {
      lines.push("_No cards._");
      lines.push("");
      continue;
    }
    for (const card of live) {
      const labelNames = card.labels.map((i) => b.labels[i]?.name).filter(Boolean);
      const bits: string[] = [];
      if (card.dueDate) bits.push(`due ${card.dueDate.slice(0, 10)}`);
      if (labelNames.length > 0) bits.push(labelNames.map((n) => `\`${n}\``).join(" "));
      lines.push(`### ${card.title}${bits.length > 0 ? ` — ${bits.join(" · ")}` : ""}`);
      if (card.description.trim() !== "") {
        lines.push("");
        lines.push(card.description.trim());
      }
      for (const cl of card.checklists) {
        lines.push("");
        lines.push(`**${cl.title}**`);
        lines.push("");
        for (const it of cl.items) {
          lines.push(`- [${it.done ? "x" : " "}] ${it.text}`);
        }
      }
      lines.push("");
    }
  }
  return lines.join("\n");
}

function csvEscape(value: string): string {
  if (/[",\n\r]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

export function boardToCsv(doc: BoardExport): string {
  const b = doc.board;
  const rows: string[][] = [
    ["List", "Card", "Description", "Labels", "Due date", "Checklist progress", "Archived", "Created"],
  ];
  for (const list of b.lists) {
    for (const card of list.cards) {
      if (card.isTemplate) continue;
      const labelNames = card.labels.map((i) => b.labels[i]?.name).filter(Boolean).join("; ");
      const totalItems = card.checklists.reduce((n, cl) => n + cl.items.length, 0);
      const doneItems = card.checklists.reduce((n, cl) => n + cl.items.filter((i) => i.done).length, 0);
      rows.push([
        list.name,
        card.title,
        card.description,
        labelNames,
        card.dueDate ? card.dueDate.slice(0, 10) : "",
        totalItems > 0 ? `${doneItems}/${totalItems}` : "",
        card.archived || list.archived ? "yes" : "no",
        card.createdAt.slice(0, 10),
      ]);
    }
  }
  return rows.map((r) => r.map(csvEscape).join(",")).join("\r\n") + "\r\n";
}
