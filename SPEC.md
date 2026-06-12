# BoardStuff — Spec

**A free, open-source Trello alternative.** Kanban boards — lists, drag-drop cards, labels,
due dates, checklists — unlimited boards, every feature on, self-hosted/local-first. Part of
Josh Storm's "Stuff" suite (SnagStuff already public). PUBLIC after QA.

## Why it exists (the pain we kill)
Trello free caps you at 10 boards per workspace and paywalls the good parts (advanced
checklists, custom fields, most automation) — and your boards live in Atlassian's cloud. A
kanban board is lists + cards + drag-drop. BoardStuff: unlimited boards, all features free,
your data on your box, export anytime.

## Stack
Next.js (App Router) + TypeScript + Tailwind + Prisma + SQLite. Drag-drop via a vendored lib
(e.g. dnd-kit) or a clean pointer-events implementation — must feel smooth and optimistic.
Zero credentials: `npm install && npm run setup && npm run dev`. Local-first, no telemetry.

## Core (must-ship)
- **Home:** board tiles (name, color/gradient background, card count), create/rename/delete.
- **Lists:** create/rename, drag to reorder, archive; optional per-list **WIP limit**
  (visual highlight when exceeded).
- **Cards:** create inline; **drag-drop** within and between lists (optimistic UI, positions
  persist correctly); card modal with title, markdown description (rendered), colored
  **labels** (board-scoped, manageable), **due date** (overdue/due-soon highlighting on the
  card face), **checklists** with progress bar, activity log (created/moved/edited).
- **Search / quick switcher (Cmd/Ctrl-K):** find boards + cards by text, jump straight to them.
- **Slick UX:** keyboard-friendly, light/dark, fast — the board view IS the product. Card
  faces show badges (labels, due, checklist progress).
- Seed a demo board so it demos instantly.

## Above and beyond (build these too)
- **Filters** per board: by label, by due (overdue / this week), free text — combinable.
- **Card covers** (color or image) + board emoji/icons.
- **Calendar view** per board (cards laid out by due date).
- **Archive & restore** for cards and lists; per-board activity feed.
- **Export/import:** board → JSON (round-trips exactly), board → Markdown + CSV. This is the
  anti-lock-in headline — your boards are never stuck here.
- **Card templates**; copy card / copy list; "move all cards in list" action.
- Position/ordering engine **unit-tested** (reorder + cross-list move edge cases — the thing
  sloppy kanban clones always get wrong).

## Out of scope
Multi-user/real-time collaboration, notifications, Power-Up-style integrations, mobile apps.
Note as future.

## Acceptance
1. `npm run build` clean; end-to-end via the real APIs: create board/lists/cards → heavy
   reorder + cross-list move sequences persist correct positions (test edge cases) → labels /
   due dates / checklists persist → overdue flags correctly → search finds card text → filter
   combinations work → export board JSON → wipe → import restores it exactly → Markdown/CSV
   exports correct. Ordering-engine unit tests pass.
2. Drag-drop is smooth and optimistic (be honest that final feel needs live-browser QA;
   verify the position APIs exhaustively).
3. README: "free Trello alternative," unlimited boards / no caps, self-hosted, export anytime,
   run steps. MIT LICENSE (Copyright (c) 2026 Josh Storm).
4. `git init` + local commit, author JoshuaStorm1017. NO remote, NO push (handled after QA).

> NOTE for the builder: this is a FRESH build (empty dir). Build it fully to the bar above.
