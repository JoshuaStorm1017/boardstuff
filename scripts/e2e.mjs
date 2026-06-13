/*
 * BoardStuff end-to-end acceptance run against the live dev server (port 3106).
 *
 * Drives the REAL HTTP API through the SPEC's acceptance flow:
 *   create board/lists/cards -> heavy reorder + cross-list move sequences with
 *   position verification after every step -> CONCURRENT moves (the classic
 *   fractional-ordering race) -> labels / due dates / checklists -> overdue
 *   flagging -> search -> filter combinations -> WIP / archive+restore / copy /
 *   templates / move-all -> activity feed -> export JSON -> wipe -> import ->
 *   EXACT round-trip -> Markdown/CSV export shape -> import validation.
 *
 * Pure JS, zero build step — matches the "Stuff" suite house convention
 * (scripts/e2e.mjs, run via `npm run e2e`). The few pure helpers it needs
 * (dueStatus / isDueThisWeek / cardMatchesFilters) are inlined below so the
 * script has no dependency on the TypeScript sources.
 *
 * Run against a freshly seeded database:
 *   npm run setup    # fresh SQLite db + demo seed
 *   npm run dev      # in another terminal (port 3106)
 *   npm run e2e
 */

const BASE = process.env.BASE_URL || process.env.E2E_BASE_URL || "http://localhost:3106";

let passed = 0;
let failed = 0;
const failures = [];

function check(name, cond, detail) {
  if (cond) {
    passed++;
  } else {
    failed++;
    failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
    console.error(`  ✗ ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

/* ------------------------- inlined pure helpers ------------------------- */
// Mirror of src/lib/dates.ts + src/lib/filters.ts so the runner is standalone.

const DUE_SOON_HOURS = 48;

function dueStatus(due, now = new Date()) {
  if (!due) return "none";
  const d = typeof due === "string" ? new Date(due) : due;
  if (Number.isNaN(d.getTime())) return "none";
  const diffMs = d.getTime() - now.getTime();
  if (diffMs < 0) return "overdue";
  if (diffMs <= DUE_SOON_HOURS * 3600 * 1000) return "due-soon";
  return "scheduled";
}

function startOfWeek(now) {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  const day = d.getDay();
  const diff = day === 0 ? 6 : day - 1; // Monday start
  d.setDate(d.getDate() - diff);
  return d;
}

function isDueThisWeek(due, now = new Date()) {
  if (!due) return false;
  const d = typeof due === "string" ? new Date(due) : due;
  if (Number.isNaN(d.getTime())) return false;
  const start = startOfWeek(now);
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  return d.getTime() >= start.getTime() && d.getTime() < end.getTime();
}

function cardMatchesFilters(card, f, now = new Date()) {
  const labelIds = f.labelIds || [];
  if (labelIds.length > 0 && !labelIds.some((id) => card.labelIds.includes(id))) return false;
  if (f.due === "overdue" && dueStatus(card.dueDate, now) !== "overdue") return false;
  if (f.due === "week" && !isDueThisWeek(card.dueDate, now)) return false;
  if (f.due === "scheduled" && !card.dueDate) return false;
  if (f.due === "none" && card.dueDate) return false;
  const text = (f.text || "").trim().toLowerCase();
  if (
    text !== "" &&
    !card.title.toLowerCase().includes(text) &&
    !card.description.toLowerCase().includes(text)
  ) {
    return false;
  }
  return true;
}

const EMPTY_FILTERS = { labelIds: [], due: "any", text: "" };

/* ------------------------------ http helpers ----------------------------- */

async function api(method, path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { status: res.status, data };
}

async function getBoard(id) {
  const { status, data } = await api("GET", `/api/boards/${id}`);
  if (status !== 200) throw new Error(`GET board ${id} -> ${status}`);
  return data;
}

function visibleCards(board, listId) {
  const list = board.lists.find((l) => l.id === listId);
  return list.cards.filter((c) => !c.archived && !c.isTemplate);
}

function visibleTitles(board, listId) {
  return visibleCards(board, listId).map((c) => c.title);
}

function assertAscendingPositions(board, label) {
  for (const list of board.lists) {
    const pos = list.cards.map((c) => c.position);
    for (let i = 1; i < pos.length; i++) {
      check(
        `${label}: positions strictly ascending in "${list.name}"`,
        pos[i] > pos[i - 1],
        `${pos[i - 1]} !< ${pos[i]}`
      );
      if (!(pos[i] > pos[i - 1])) return;
    }
  }
}

async function moveCard(cardId, toListId, toIndex) {
  const { status } = await api("POST", `/api/cards/${cardId}/move`, { toListId, toIndex });
  check("move card returns 200", status === 200, `got ${status}`);
}

async function main() {
  console.log(`Running BoardStuff E2E against ${BASE}\n`);

  /* ---------------------- 1. create board / lists / cards ---------------------- */
  console.log("1. Create board, lists, cards");
  const created = await api("POST", "/api/boards", {
    name: "E2E Test Board",
    gradient: "tide",
    emoji: "🧪",
    withDefaults: false,
  });
  check("create board 201", created.status === 201);
  const boardId = created.data.id;

  const listIds = [];
  for (const name of ["Alpha", "Beta", "Gamma"]) {
    const r = await api("POST", `/api/boards/${boardId}/lists`, { name });
    check(`create list ${name} 201`, r.status === 201);
    listIds.push(r.data.id);
  }
  const [alpha, beta, gamma] = listIds;

  const cardIds = {};
  for (const t of ["A1", "A2", "A3", "A4", "A5"]) {
    const r = await api("POST", `/api/lists/${alpha}/cards`, { title: t });
    check(`create card ${t} 201`, r.status === 201);
    cardIds[t] = r.data.id;
  }
  for (const t of ["B1", "B2", "B3"]) {
    const r = await api("POST", `/api/lists/${beta}/cards`, { title: t });
    check(`create card ${t} 201`, r.status === 201);
    cardIds[t] = r.data.id;
  }

  let b = await getBoard(boardId);
  check("initial Alpha order", JSON.stringify(visibleTitles(b, alpha)) === JSON.stringify(["A1", "A2", "A3", "A4", "A5"]));
  check("initial Beta order", JSON.stringify(visibleTitles(b, beta)) === JSON.stringify(["B1", "B2", "B3"]));

  // Validation edge cases
  const badCard = await api("POST", `/api/lists/${alpha}/cards`, { title: "   " });
  check("blank card title rejected 400", badCard.status === 400);
  const badMove = await api("POST", `/api/cards/${cardIds.A1}/move`, {});
  check("move without toIndex rejected 400", badMove.status === 400);
  const ghost = await api("GET", `/api/boards/nope-not-real`);
  check("missing board 404", ghost.status === 404);

  /* ----------------- 2. heavy same-list reorders (edge cases) ----------------- */
  console.log("2. Same-list reorder edge cases");

  // Move down: A1 (idx 0) to idx 2 -> A2 A3 A1 A4 A5
  await moveCard(cardIds.A1, alpha, 2);
  b = await getBoard(boardId);
  check("move down lands correctly", JSON.stringify(visibleTitles(b, alpha)) === JSON.stringify(["A2", "A3", "A1", "A4", "A5"]), visibleTitles(b, alpha).join(","));

  // Move up: A5 (idx 4) to idx 0 -> A5 A2 A3 A1 A4
  await moveCard(cardIds.A5, alpha, 0);
  b = await getBoard(boardId);
  check("move to head lands correctly", JSON.stringify(visibleTitles(b, alpha)) === JSON.stringify(["A5", "A2", "A3", "A1", "A4"]));

  // Move to same index — order must be unchanged
  await moveCard(cardIds.A3, alpha, 2);
  b = await getBoard(boardId);
  check("move to own index is a no-op", JSON.stringify(visibleTitles(b, alpha)) === JSON.stringify(["A5", "A2", "A3", "A1", "A4"]));

  // Move to end
  await moveCard(cardIds.A5, alpha, 4);
  b = await getBoard(boardId);
  check("move to tail lands correctly", JSON.stringify(visibleTitles(b, alpha)) === JSON.stringify(["A2", "A3", "A1", "A4", "A5"]));

  // Out-of-range index clamps to end
  await moveCard(cardIds.A2, alpha, 9999);
  b = await getBoard(boardId);
  check("huge index clamps to end", JSON.stringify(visibleTitles(b, alpha)) === JSON.stringify(["A3", "A1", "A4", "A5", "A2"]));
  assertAscendingPositions(b, "after same-list reorders");

  /* ------------- 3. precision torture: repeated head moves (rebalance) ------------- */
  console.log("3. Precision torture — repeated head insertion forces a rebalance");
  // Each "move tail card to head" halves the head position. 1024 / 2^n drops
  // below MIN_SEPARATION (1e-6) near n=30 — at 60 iterations a rebalance MUST
  // have happened, and order must still be perfect.
  let expected = visibleTitles(b, alpha);
  for (let i = 0; i < 60; i++) {
    const tailTitle = expected[expected.length - 1];
    await moveCard(cardIds[tailTitle], alpha, 0);
    expected = [tailTitle, ...expected.slice(0, -1)];
  }
  b = await getBoard(boardId);
  check("order correct after 60 head moves", JSON.stringify(visibleTitles(b, alpha)) === JSON.stringify(expected), visibleTitles(b, alpha).join(","));
  assertAscendingPositions(b, "after head-move torture");
  const headPos = b.lists.find((l) => l.id === alpha).cards[0].position;
  check("head position healthy after rebalance (not microscopic)", headPos > 1e-6, String(headPos));

  // Same-slot squeeze: repeatedly move a card to index 2
  for (let i = 0; i < 40; i++) {
    const t = i % 2 === 0 ? expected[0] : expected[4];
    await api("POST", `/api/cards/${cardIds[t]}/move`, { toListId: alpha, toIndex: 2 });
    const without = expected.filter((x) => x !== t);
    expected = [...without.slice(0, 2), t, ...without.slice(2)];
  }
  b = await getBoard(boardId);
  check("order correct after 40 same-slot squeezes", JSON.stringify(visibleTitles(b, alpha)) === JSON.stringify(expected), visibleTitles(b, alpha).join(","));
  assertAscendingPositions(b, "after same-slot squeeze");

  /* --------------------------- 4. cross-list moves ---------------------------- */
  console.log("4. Cross-list moves");

  // Move into empty list (Gamma)
  const firstAlpha = visibleTitles(b, alpha)[0];
  await moveCard(cardIds[firstAlpha], gamma, 0);
  b = await getBoard(boardId);
  check("move into empty list", JSON.stringify(visibleTitles(b, gamma)) === JSON.stringify([firstAlpha]));

  // Move into the middle of Beta
  const secondAlpha = visibleTitles(b, alpha)[0];
  await moveCard(cardIds[secondAlpha], beta, 1);
  b = await getBoard(boardId);
  check("move into middle of populated list", visibleTitles(b, beta)[1] === secondAlpha, visibleTitles(b, beta).join(","));
  check("source list shrank", visibleTitles(b, alpha).length === 3);

  // Ping-pong torture: 50 random cross-list moves, tracking expected state
  const sim = {
    [alpha]: visibleTitles(b, alpha),
    [beta]: visibleTitles(b, beta),
    [gamma]: visibleTitles(b, gamma),
  };
  let rng = 1234567;
  const rand = (n) => {
    rng = (rng * 1103515245 + 12345) % 2147483648;
    return rng % n;
  };
  const ids = [alpha, beta, gamma];
  for (let i = 0; i < 50; i++) {
    const srcCandidates = ids.filter((id) => sim[id].length > 0);
    const src = srcCandidates[rand(srcCandidates.length)];
    const dst = ids[rand(ids.length)];
    const fromIdx = rand(sim[src].length);
    const title = sim[src][fromIdx];
    const without = src === dst ? sim[src].filter((_, j) => j !== fromIdx) : sim[dst];
    const toIdx = rand(without.length + 1);
    await api("POST", `/api/cards/${cardIds[title]}/move`, { toListId: dst, toIndex: toIdx });
    sim[src] = sim[src].filter((_, j) => j !== fromIdx);
    const target = [...(src === dst ? sim[src] : sim[dst])];
    target.splice(toIdx, 0, title);
    sim[dst] = target;
  }
  b = await getBoard(boardId);
  for (const id of ids) {
    check(
      `ping-pong: list state matches simulation (${id.slice(-4)})`,
      JSON.stringify(visibleTitles(b, id)) === JSON.stringify(sim[id]),
      `got ${visibleTitles(b, id).join(",")} want ${sim[id].join(",")}`
    );
  }
  assertAscendingPositions(b, "after ping-pong");
  const totalCards = ids.reduce((n, id) => n + visibleTitles(b, id).length, 0);
  check("no cards lost or duplicated", totalCards === 8, String(totalCards));

  /* ------------------- 4b. CONCURRENT moves (the classic race) ---------------- */
  // Fractional/rank ordering's signature bug is two simultaneous moves reading
  // the same sequence and writing colliding positions. We fire many moves with
  // NO await between them (Promise.all) and assert: every card survives exactly
  // once, every list stays strictly ascending, and no two positions collide.
  console.log("4b. Concurrent moves — race-condition / position-collision guard");

  function integrity(board, label) {
    const all = [];
    let collisions = 0;
    let nonAscending = 0;
    for (const l of board.lists) {
      const cards = l.cards.filter((c) => !c.archived && !c.isTemplate);
      for (const c of cards) all.push(c.id);
      const pos = cards.map((c) => c.position);
      for (let i = 1; i < pos.length; i++) {
        if (pos[i] === pos[i - 1]) collisions++;
        if (pos[i] <= pos[i - 1]) nonAscending++;
      }
    }
    const unique = new Set(all);
    check(`${label}: no card lost or duplicated`, all.length === 8 && unique.size === 8, `${all.length} cards, ${unique.size} unique`);
    check(`${label}: no two positions collide`, collisions === 0, `${collisions} collisions`);
    check(`${label}: every list strictly ascending`, nonAscending === 0, `${nonAscending} bad adjacencies`);
  }

  // Round A: 8 cards, each fired at a random (list, index) simultaneously.
  const allCardIdsNow = ids.flatMap((id) => visibleCards(b, id).map((c) => c.id));
  let crng = 424242;
  const crand = (n) => {
    crng = (crng * 1103515245 + 12345) % 2147483648;
    return crng % n;
  };
  const burst = allCardIdsNow.map((cid) =>
    api("POST", `/api/cards/${cid}/move`, { toListId: ids[crand(3)], toIndex: crand(5) })
  );
  const burstResults = await Promise.all(burst);
  check("all concurrent moves returned 200", burstResults.every((r) => r.status === 200), burstResults.map((r) => r.status).join(","));
  b = await getBoard(boardId);
  integrity(b, "after concurrent burst");

  // Round B: worst case — every card races to the SAME slot (head of Alpha) at once, repeated.
  for (let round = 0; round < 6; round++) {
    const cards = ids.flatMap((id) => visibleCards(b, id).map((c) => c.id));
    await Promise.all(cards.map((cid) => api("POST", `/api/cards/${cid}/move`, { toListId: alpha, toIndex: 0 })));
    b = await getBoard(boardId);
  }
  integrity(b, "after 6x concurrent same-slot pile-up");
  assertAscendingPositions(b, "after concurrent moves");

  /* ----------------------------- 5. list reorder ------------------------------ */
  console.log("5. List reorder");
  await api("POST", `/api/lists/${gamma}/move`, { toIndex: 0 });
  b = await getBoard(boardId);
  check("list moved to front", b.lists.filter((l) => !l.archived)[0].id === gamma);
  await api("POST", `/api/lists/${gamma}/move`, { toIndex: 2 });
  b = await getBoard(boardId);
  check("list moved back to end", b.lists.filter((l) => !l.archived)[2].id === gamma);

  /* -------------------- 6. labels / due dates / checklists -------------------- */
  console.log("6. Labels, due dates, checklists");
  const label1 = await api("POST", `/api/boards/${boardId}/labels`, { name: "Urgent", color: "red" });
  const label2 = await api("POST", `/api/boards/${boardId}/labels`, { name: "Later", color: "blue" });
  check("labels created", label1.status === 201 && label2.status === 201);
  const badLabel = await api("POST", `/api/boards/${boardId}/labels`, { name: "x", color: "neon" });
  check("unknown label color rejected", badLabel.status === 400);

  const target = cardIds.A1;
  const past = new Date(Date.now() - 36 * 3600 * 1000).toISOString();
  const patch = await api("PATCH", `/api/cards/${target}`, {
    labelIds: [label1.data.id, label2.data.id],
    dueDate: past,
    description: "# Heading\n\nSome **bold** text for search: zanzibar-marker",
  });
  check("card patch 200", patch.status === 200);
  check("labels persisted", JSON.stringify([...patch.data.labelIds].sort()) === JSON.stringify([label1.data.id, label2.data.id].sort()));
  check("due date persisted", patch.data.dueDate === past);
  check("OVERDUE flags correctly", dueStatus(patch.data.dueDate) === "overdue");

  const soon = new Date(Date.now() + 12 * 3600 * 1000).toISOString();
  const patch2 = await api("PATCH", `/api/cards/${cardIds.A2}`, { dueDate: soon });
  check("due-soon flags correctly", dueStatus(patch2.data.dueDate) === "due-soon");

  const wrongLabel = await api("PATCH", `/api/cards/${target}`, { labelIds: ["not-a-label"] });
  check("foreign label rejected", wrongLabel.status === 400);

  const cl = await api("POST", `/api/cards/${target}/checklists`, { title: "Steps" });
  check("checklist created", cl.status === 201);
  const it1 = await api("POST", `/api/checklists/${cl.data.id}/items`, { text: "step one" });
  const it2 = await api("POST", `/api/checklists/${cl.data.id}/items`, { text: "step two" });
  check("items created", it1.status === 201 && it2.status === 201);
  await api("PATCH", `/api/checklist-items/${it1.data.id}`, { done: true });
  const cardFull = await api("GET", `/api/cards/${target}`);
  const checklist = cardFull.data.checklists.find((c) => c.id === cl.data.id);
  check("checklist persisted with items in order", checklist?.items.map((i) => i.text).join(",") === "step one,step two");
  check("item toggle persisted", checklist?.items[0].done === true && checklist?.items[1].done === false);

  /* --------------------------------- 7. search -------------------------------- */
  console.log("7. Search");
  const s1 = await api("GET", `/api/search?q=zanzibar-marker`);
  check("search finds card by description text", s1.data.some((r) => r.kind === "card" && r.id === target));
  const s2 = await api("GET", `/api/search?q=E2E Test`);
  check("search finds board by name", s2.data.some((r) => r.kind === "board"));
  const s3 = await api("GET", `/api/search?q=`);
  check("empty query returns empty array", Array.isArray(s3.data) && s3.data.length === 0);

  /* ------------------------------- 8. filters --------------------------------- */
  console.log("8. Filter combinations (predicate on real API data)");
  b = await getBoard(boardId);
  const allCards = b.lists.flatMap((l) => l.cards.filter((c) => !c.archived && !c.isTemplate));
  const overdueMatches = allCards.filter((c) => cardMatchesFilters(c, { ...EMPTY_FILTERS, due: "overdue" }));
  check("overdue filter matches exactly the overdue card", overdueMatches.length === 1 && overdueMatches[0].id === target);
  const combo = allCards.filter((c) =>
    cardMatchesFilters(c, { labelIds: [label1.data.id], due: "overdue", text: "zanzibar" })
  );
  check("combined label+due+text filter matches", combo.length === 1 && combo[0].id === target);
  const comboMiss = allCards.filter((c) =>
    cardMatchesFilters(c, { labelIds: [label1.data.id], due: "overdue", text: "no-such-text" })
  );
  check("combined filter excludes non-matching text", comboMiss.length === 0);

  /* ------------------- 9. WIP limit, archive & restore, copy ------------------- */
  console.log("9. WIP limits, archive/restore, copy, templates, move-all");
  const wip = await api("PATCH", `/api/lists/${alpha}`, { wipLimit: 2 });
  check("wip limit set", wip.status === 200 && wip.data.wipLimit === 2);
  const badWip = await api("PATCH", `/api/lists/${alpha}`, { wipLimit: 0 });
  check("wip limit 0 rejected", badWip.status === 400);

  // Archive + restore a card
  await api("PATCH", `/api/cards/${cardIds.B1}`, { archived: true });
  b = await getBoard(boardId);
  check("archived card hidden from visible titles", !visibleTitles(b, alpha).includes("B1") && !visibleTitles(b, beta).includes("B1") && !visibleTitles(b, gamma).includes("B1"));
  const archivedCard = b.lists.flatMap((l) => l.cards).find((c) => c.id === cardIds.B1);
  check("archived card still present in data", archivedCard?.archived === true);
  await api("PATCH", `/api/cards/${cardIds.B1}`, { archived: false });
  b = await getBoard(boardId);
  const restoredCard = b.lists.flatMap((l) => l.cards).find((c) => c.id === cardIds.B1);
  check("card restored", restoredCard?.archived === false);

  // Archive + restore a list
  await api("PATCH", `/api/lists/${gamma}`, { archived: true });
  b = await getBoard(boardId);
  check("list archived", b.lists.find((l) => l.id === gamma)?.archived === true);
  await api("PATCH", `/api/lists/${gamma}`, { archived: false });
  b = await getBoard(boardId);
  check("list restored", b.lists.find((l) => l.id === gamma)?.archived === false);

  // Copy card (deep)
  const copy = await api("POST", `/api/cards/${target}/copy`, {});
  check("copy card 201", copy.status === 201);
  check("copy is deep (labels + checklists + due)", copy.data.labelIds.length === 2 && copy.data.checklists.length === 1 && copy.data.checklists[0].items.length === 2 && copy.data.dueDate === past);
  check("copy item done state preserved", copy.data.checklists[0].items[0].done === true);

  // Template flow
  await api("PATCH", `/api/cards/${cardIds.A4}/`, { isTemplate: true });
  const tpl = await api("GET", `/api/templates?boardId=${boardId}`);
  check("template listed", tpl.data.some((c) => c.id === cardIds.A4));
  const fromTpl = await api("POST", `/api/lists/${beta}/cards`, { title: "From template", templateId: cardIds.A4 });
  check("create from template 201", fromTpl.status === 201);
  b = await getBoard(boardId);
  check("template card not in visible titles", !visibleTitles(b, alpha).includes("A4") && !visibleTitles(b, beta).includes("A4"));

  // Copy list
  const listCopy = await api("POST", `/api/lists/${beta}/copy`, {});
  check("copy list 201", listCopy.status === 201);
  b = await getBoard(boardId);
  const copiedList = b.lists.find((l) => l.id === listCopy.data.id);
  const betaList = b.lists.find((l) => l.id === beta);
  check(
    "copied list has same visible card titles",
    JSON.stringify(copiedList?.cards.filter((c) => !c.archived && !c.isTemplate).map((c) => c.title)) ===
      JSON.stringify(betaList.cards.filter((c) => !c.archived && !c.isTemplate).map((c) => c.title))
  );

  // Move all cards
  const before = visibleTitles(b, alpha);
  const gammaBefore = visibleTitles(b, gamma);
  const mv = await api("POST", `/api/lists/${alpha}/move-cards`, { targetListId: gamma });
  check("move-all moved correct count", mv.data.moved === before.length, String(mv.data.moved));
  b = await getBoard(boardId);
  check("source empty after move-all", visibleTitles(b, alpha).length === 0);
  check("target got all cards in order", JSON.stringify(visibleTitles(b, gamma)) === JSON.stringify([...gammaBefore, ...before]));
  assertAscendingPositions(b, "after move-all");

  /* --------------------------- 10. activity feed ------------------------------ */
  console.log("10. Activity feed");
  const act = await api("GET", `/api/boards/${boardId}/activity?limit=200`);
  check("activity has entries", act.data.length > 10);
  check("activity logged card moves", act.data.some((a) => a.type === "card.moved"));
  check("activity logged creations", act.data.some((a) => a.type === "card.created"));
  check("activity logged archives", act.data.some((a) => a.type === "card.archived"));

  /* ------------------- 11. export → wipe → import → EXACT ---------------------- */
  console.log("11. Export JSON → delete board → import → re-export must be identical");
  const exp1 = await fetch(`${BASE}/api/boards/${boardId}/export?format=json`);
  check("export json 200", exp1.status === 200);
  const doc1 = await exp1.json();

  const del = await api("DELETE", `/api/boards/${boardId}`);
  check("board deleted (wiped)", del.status === 200);
  const gone = await api("GET", `/api/boards/${boardId}`);
  check("board really gone", gone.status === 404);

  const imp = await api("POST", "/api/import", doc1);
  check("import 201", imp.status === 201);
  const newBoardId = imp.data.id;

  const exp2 = await fetch(`${BASE}/api/boards/${newBoardId}/export?format=json`);
  const doc2 = await exp2.json();

  const norm1 = JSON.stringify({ ...doc1, exportedAt: null });
  // The import logs one extra "board.imported" activity — strip activities
  // added after the original export time for the strict comparison, then
  // verify content equality of everything else AND of the original activities.
  const board2 = doc2.board;
  const board1 = doc1.board;
  const extra = board2.activities.filter((a) => a.type === "board.imported");
  check("import added exactly one board.imported activity", extra.length === 1);
  const board2Stripped = { ...board2, activities: board2.activities.filter((a) => a.type !== "board.imported") };
  const norm2 = JSON.stringify({ ...doc2, board: board2Stripped, exportedAt: null });
  check("EXPORT ROUND-TRIPS EXACTLY (content deep-equal)", norm1 === norm2);
  check("original activity log preserved through round-trip", board2Stripped.activities.length === board1.activities.length);

  /* ----------------------- 12. markdown + csv exports ------------------------- */
  console.log("12. Markdown and CSV exports");
  const md = await fetch(`${BASE}/api/boards/${newBoardId}/export?format=markdown`);
  const mdText = await md.text();
  check("markdown export 200", md.status === 200);
  check("markdown has board title", mdText.includes("# 🧪 E2E Test Board"));
  check("markdown has list headings", mdText.includes("## Beta") && mdText.includes("## Gamma"));
  check("markdown shows checklist items", mdText.includes("- [x] step one") && mdText.includes("- [ ] step two"));

  const csv = await fetch(`${BASE}/api/boards/${newBoardId}/export?format=csv`);
  const csvText = await csv.text();
  check("csv export 200", csv.status === 200);
  const lines = csvText.trim().split("\r\n");
  check("csv has header", lines[0].startsWith("List,Card,Description,Labels,Due date,Checklist progress,Archived,Created"));
  check("csv has card rows", lines.length > 5, `${lines.length} lines`);
  check("csv escapes embedded content", csvText.includes('"'));

  const badFmt = await fetch(`${BASE}/api/boards/${newBoardId}/export?format=xml`);
  check("unknown export format rejected", badFmt.status === 400);

  /* ----------------------------- 13. import safety ---------------------------- */
  console.log("13. Import validation");
  const badImp1 = await api("POST", "/api/import", { hello: "world" });
  check("garbage import rejected", badImp1.status === 400);
  const badImp2 = await api("POST", "/api/import", {
    format: "boardstuff-board",
    version: 1,
    board: { name: "x", emoji: null, gradient: "dusk", labels: [], lists: [{ name: "l", wipLimit: null, archived: false, cards: [{ title: "c", description: "", dueDate: null, coverColor: null, coverImage: null, archived: false, isTemplate: false, createdAt: new Date().toISOString(), labels: [99], checklists: [] }] }], activities: [] },
  });
  check("out-of-range label index rejected", badImp2.status === 400);

  /* --------------------------------- cleanup ---------------------------------- */
  await api("DELETE", `/api/boards/${newBoardId}`);

  console.log(`\n${"=".repeat(60)}`);
  console.log(`E2E RESULT: ${passed} passed, ${failed} failed`);
  if (failures.length > 0) {
    console.log("Failures:");
    for (const f of failures) console.log(`  - ${f}`);
    process.exit(1);
  }
}

main().catch((e) => {
  console.error("E2E crashed:", e);
  process.exit(1);
});
