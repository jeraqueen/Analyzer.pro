export class ScannerStateDO {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.ready = this.ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS scanner_state (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          modes TEXT NOT NULL,
          setups TEXT NOT NULL,
          journal TEXT NOT NULL,
          updated_at INTEGER NOT NULL
        )
      `);
      const row = this.ctx.storage.sql.exec("SELECT id FROM scanner_state WHERE id = 1").toArray();
      if (!row.length) {
        this.ctx.storage.sql.exec(
          "INSERT INTO scanner_state (id, modes, setups, journal, updated_at) VALUES (1, ?, ?, ?, ?)",
          JSON.stringify({ Asian: "PAPER", London: "LIVE", "New York": "LIVE" }),
          JSON.stringify({}),
          JSON.stringify([]),
          Date.now()
        );
      }
    });
  }

  async fetch(request) {
    await this.ready;
    const url = new URL(request.url);
    if (request.method === "GET") {
      const row = this.ctx.storage.sql.exec(
        "SELECT modes, setups, journal, updated_at FROM scanner_state WHERE id = 1"
      ).one();
      return Response.json({
        modes: JSON.parse(row.modes),
        setups: JSON.parse(row.setups),
        journal: JSON.parse(row.journal),
        updatedAt: row.updated_at
      }, { headers: { "Cache-Control": "no-store" } });
    }
    if (request.method !== "POST") return new Response("Method not allowed", { status: 405 });
    const body = await request.json();
    const current = this.ctx.storage.sql.exec(
      "SELECT modes, setups, journal FROM scanner_state WHERE id = 1"
    ).one();
    const currentJournal = JSON.parse(current.journal);
    const incomingJournal = Array.isArray(body.journal) ? body.journal : currentJournal;
    const terminalStatuses = new Set(["WIN", "LOSS", "UNVERIFIED", "VOID"]);
    const journalKey = item => item?.setupId
      ? "setup:" + item.setupId
      : "legacy:" + [item?.symbol || "", item?.createdAt || item?.at || "", item?.status || "", item?.reason || ""].join("|");
    // Merge as an append-only journal: a partial or delayed scanner payload may
    // update a record, but it must never erase an older trade from durable history.
    const mergedByKey = new Map(currentJournal.map(item => [journalKey(item), item]));
    for (const item of incomingJournal) {
      const key = journalKey(item), saved = mergedByKey.get(key);
      if (!saved) {
        mergedByKey.set(key, item);
        continue;
      }
      // Terminal outcomes are immutable; stale OPEN scans cannot reopen them.
      if (terminalStatuses.has(saved.status)) {
        mergedByKey.set(key, saved);
      } else {
        mergedByKey.set(key, { ...saved, ...item });
      }
    }
    const mergedJournal = [...mergedByKey.values()]
      .sort((a, b) => Number(a.createdAt || a.at || 0) - Number(b.createdAt || b.at || 0))
      .slice(-1000);
    const state = {
      modes: body.modes && typeof body.modes === "object" ? body.modes : JSON.parse(current.modes),
      setups: body.setups && typeof body.setups === "object" ? body.setups : JSON.parse(current.setups),
      journal: mergedJournal
    };
    // Scanner progress and updatedAt change on every poll. Persist only durable
    // state transitions (confirmed stages, setup identity/status, history,
    // modes or journal changes), not every seven-second progress refresh.
    const stableSetups = value => {
      const copy = structuredClone(value || {});
      for (const setup of Object.values(copy)) {
        if (!setup || typeof setup !== "object") continue;
        delete setup.lastProgress;
        delete setup.updatedAt;
      }
      return JSON.stringify(copy);
    };
    const stableJournal = value => (Array.isArray(value) ? value : []).map(item => {
      const copy = { ...item };
      // Live price/R progress is recalculated from fresh candles on each scan.
      // Persist journal creation and terminal WIN/LOSS transitions, not every poll.
      if (copy.status === "OPEN") {
        // These fields are recomputed on every seven-second market poll. They
        // belong in the live response, not in the durable journal row.
        for (const key of [
          "currentPrice", "liveStatus", "liveR", "targetProgressPercent",
          "validity", "advice", "reason", "adverseRiskUsedPercent",
          "priceUpdatedAt"
        ]) delete copy[key];
      }
      return copy;
    });
    const changed =
      JSON.stringify(state.modes) !== current.modes ||
      stableSetups(state.setups) !== stableSetups(JSON.parse(current.setups)) ||
      JSON.stringify(stableJournal(state.journal.slice(-1000))) !== JSON.stringify(stableJournal(JSON.parse(current.journal)));
    if (!changed) {
      return Response.json({ ok: true, persisted: false, updatedAt: Date.now() }, { headers: { "Cache-Control": "no-store" } });
    }
    this.ctx.storage.sql.exec(
      "UPDATE scanner_state SET modes = ?, setups = ?, journal = ?, updated_at = ? WHERE id = 1",
      JSON.stringify(state.modes),
      JSON.stringify(state.setups),
      JSON.stringify(state.journal.slice(-1000)),
      Date.now()
    );
    return Response.json({ ok: true, persisted: true, updatedAt: Date.now() }, { headers: { "Cache-Control": "no-store" } });
  }
}
