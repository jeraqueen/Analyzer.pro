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
    if (request.method === "GET" || url.pathname === "/state") {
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
    const state = {
      modes: body.modes && typeof body.modes === "object" ? body.modes : JSON.parse(current.modes),
      setups: body.setups && typeof body.setups === "object" ? body.setups : JSON.parse(current.setups),
      journal: Array.isArray(body.journal) ? body.journal : JSON.parse(current.journal)
    };
    this.ctx.storage.sql.exec(
      "UPDATE scanner_state SET modes = ?, setups = ?, journal = ?, updated_at = ? WHERE id = 1",
      JSON.stringify(state.modes),
      JSON.stringify(state.setups),
      JSON.stringify(state.journal.slice(-1000)),
      Date.now()
    );
    return Response.json({ ok: true, updatedAt: Date.now() }, { headers: { "Cache-Control": "no-store" } });
  }
}
