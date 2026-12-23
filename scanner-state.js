export class ScannerStateDO {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.stateCache = null;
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
      const row = this.ctx.storage.sql.exec(
        "SELECT modes, setups, journal, updated_at FROM scanner_state WHERE id = 1"
      ).toArray()[0];
      if (!row) {
        const initial = {
          modes: { Asian: "PAPER", London: "LIVE", "New York": "LIVE" },
          setups: {},
          journal: [],
          updatedAt: Date.now()
        };
        this.ctx.storage.sql.exec(
          "INSERT INTO scanner_state (id, modes, setups, journal, updated_at) VALUES (1, ?, ?, ?, ?)",
          JSON.stringify(initial.modes),
          JSON.stringify(initial.setups),
          JSON.stringify(initial.journal),
          initial.updatedAt
        );
        this.stateCache = initial;
      } else {
        const setups = JSON.parse(row.setups);
        // Older versions persisted the recalculated Context/liquidity-map
        // snapshots as locked stages. Recompute those two stages from current
        // candles after restart; retain confirmed sweep and later trade stages.
        for (const setup of Object.values(setups)) {
          if (!setup || typeof setup !== "object" || !Array.isArray(setup.lockedStages)) continue;
          setup.lockedStages = setup.lockedStages.filter(stage => {
            const index = Number(stage?.index);
            return !Number.isInteger(index) || index >= 2;
          });
        }
        this.stateCache = {
          modes: JSON.parse(row.modes),
          setups,
          journal: JSON.parse(row.journal),
          updatedAt: row.updated_at
        };
      }
    });
  }

  async fetch(request) {
    await this.ready;
    if (!this.stateCache) return Response.json({ error: "Scanner state is not loaded" }, { status: 503 });
    if (request.method === "GET") {
      // Serve frequent seven-second scanner polls from the DO's in-memory
      // cache. SQLite is read once when this object starts, not on every poll.
      return Response.json(this.stateCache, { headers: { "Cache-Control": "no-store" } });
    }
    if (request.method !== "POST") return new Response("Method not allowed", { status: 405 });
    const body = await request.json();
    const current = this.stateCache;
    const currentJournal = Array.isArray(current.journal) ? current.journal : [];
    const incomingJournal = Array.isArray(body.journal) ? body.journal : currentJournal;
    const terminalStatuses = new Set(["WIN", "LOSS", "UNVERIFIED", "VOID"]);
    const journalKey = item => item?.setupId
      ? "setup:" + item.setupId
      : "legacy:" + [item?.symbol || "", item?.createdAt || item?.at || "", item?.status || "", item?.reason || ""].join("|");
    const mergedByKey = new Map(currentJournal.map(item => [journalKey(item), item]));
    for (const item of incomingJournal) {
      const key = journalKey(item), saved = mergedByKey.get(key);
      if (!saved) {
        mergedByKey.set(key, item);
        continue;
      }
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
      modes: body.modes && typeof body.modes === "object" ? body.modes : current.modes,
      setups: body.setups && typeof body.setups === "object" ? body.setups : current.setups,
      journal: mergedJournal
    };
    const stableSetups = value => {
      const copy = structuredClone(value || {});
      for (const setup of Object.values(copy)) {
        if (!setup || typeof setup !== "object") continue;
        delete setup.lastProgress;
        delete setup.updatedAt;
        delete setup.progress;

        // Context and the six-level liquidity map are recalculated from fresh
        // candles on every scan. Their locked-stage display details can change
        // as a session high/low or confirmed swing moves, but they are not
        // trade events and must not force a SQLite row rewrite every poll.
        // Persisted trade progression begins at the actual sweep (stage index
        // 2); retain only immutable confirmations needed to reconstruct that
        // history after an object restart. Live proximity/price fields are
        // intentionally excluded from this durable comparison.
        if (Array.isArray(setup.lockedStages)) {
          setup.lockedStages = setup.lockedStages
            .filter(stage => stage && stage.confirmed === true && Number(stage.index) >= 2)
            .map(stage => ({
              index: Number(stage.index),
              name: stage.name || "",
              timeframe: stage.timeframe || "",
              confirmed: true,
              status: "CONFIRMED",
              detail: stage.detail || "",
              ...(stage.triggerLevel !== null && stage.triggerLevel !== undefined && Number.isFinite(Number(stage.triggerLevel))
                ? { triggerLevel: Number(stage.triggerLevel) }
                : {})
            }));
        }
      }
      return JSON.stringify(copy);
    };
    const stableJournal = value => (Array.isArray(value) ? value : []).map(item => {
      const copy = { ...item };
      if (copy.status === "OPEN") {
        // These fields change on every live market poll. Keep them in memory
        // for responses, but do not rewrite the durable row for price movement.
        for (const key of [
          "currentPrice", "liveStatus", "liveR", "targetProgressPercent",
          "validity", "advice", "reason", "adverseRiskUsedPercent",
          "priceUpdatedAt"
        ]) delete copy[key];
      }
      return copy;
    });
    const changed =
      JSON.stringify(state.modes) !== JSON.stringify(current.modes) ||
      stableSetups(state.setups) !== stableSetups(current.setups) ||
      JSON.stringify(stableJournal(state.journal)) !== JSON.stringify(stableJournal(current.journal));
    if (!changed) {
      this.stateCache = { ...state, updatedAt: current.updatedAt };
      return Response.json({ ok: true, persisted: false, updatedAt: current.updatedAt }, { headers: { "Cache-Control": "no-store" } });
    }
    const updatedAt = Date.now();
    this.ctx.storage.sql.exec(
      "UPDATE scanner_state SET modes = ?, setups = ?, journal = ?, updated_at = ? WHERE id = 1",
      JSON.stringify(state.modes),
      JSON.stringify(state.setups),
      JSON.stringify(state.journal),
      updatedAt
    );
    // Update memory only after SQLite confirms the durable write.
    this.stateCache = { ...state, updatedAt };
    return Response.json({ ok: true, persisted: true, updatedAt }, { headers: { "Cache-Control": "no-store" } });
  }
}
