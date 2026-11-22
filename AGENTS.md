<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Application rules
- Keep long-horizon simulations isolated in historical-simulation.ts: closed daily candles decide next-open fills, shared costs/risk apply, and simulated history never enters wallet operations; character accumulated P&L counts closed operations separately from current exposure.
- Keep browser executors in use-paper-bot.ts/paper-bot.ts: fresh quotes, risk checks, no exchange orders; enabled agents persist across reloads and re-enter after CONTINUOUS_REENTRY_MS idle. The optional runner/ Docker service persists virtual-only 24/7 state and reuses pure trading/strategy rules.
- Load the Three.js office lazily behind ClientOnly; keep room routing in the browser-safe agents module to avoid SSR WebGL work and duplicate movement rules.
- Treat agent communications, task execution and operation results as external-backend data; label disconnected demonstrations and never manufacture live fills.
- Render P&L from entry, exit/market price, quantity and side; X search links are external discovery, not an ingested X feed.
- Keep seat assignment and trade summaries in office-state; the scene only animates those states and exposes data-scene-ready and data-seated for browser verification.
- Office navigation uses office-navigation.ts with a cached obstacle grid and A*; office-animation.ts owns visual transitions and collision yield. Seats have exclusive reservation and approach/seat/exit points; never wrap overflow agents onto occupied chairs. Dev-only window.__office exposes state and renderer counters for verification.
- Validate continuous route segments and each walking step against shared furniture footprints; preserve exact seat approaches and hold the departing chair until standing completes to prevent clipping and seat teleports.
- Round navigation corners only after swept collision validation; bound turn/acceleration in office-animation and blend walk clips with movement speed to avoid abrupt steps without bypassing obstacles.
- Use swept body separation for every walk/snap; lower-priority agents retreat to a clear point and wait for their blocker before replanning, preventing repeated head-on yields. Dev-only crossing fixtures must never create operations or backend events.
- Keep office rendering low-power: share geometry/materials, cap pixel density and frame cadence, suspend hidden/offscreen rendering, and batch label layout separately from animation to reduce browser/GPU load.
- Keep render quality presets in src/lib/performance.ts and agent autonomy decisions in src/lib/autonomy.ts (pure, tested); the scene only reads them, and remounts on quality change because antialias cannot change live.
- User display preferences (quality, autonomy, hidden values) live in PrefsProvider, read from localStorage only in useEffect to avoid hydration mismatches.
- AI Gateway calls are on-demand createServerFn: the office summary is descriptive only; crypto analysis returns schema-validated paper signals from supplied candles/MC/holdout/news and never executes trades or enables automation.
- Mount the 3D office and charts only when near the viewport (useInViewOnce) to cut initial load; charts flag prices older than 15s as stale.
- Reddit is read via one combined keyless RSS request gated by src/lib/backoff.ts (min interval + exponential backoff honouring reset hints); never call per-subreddit in parallel.
- Trading rules (P&L, scoreboard, risk gate, paper account) live in src/lib/trading.ts and backtests in src/lib/backtest.ts, pure and tested; every order passes checkOrder before paper fill or backend submit.
- Paper orders fill at a freshly fetched real Binance price adjusted by the configured slippage, pay the configured fee per side (openPaper/closePaper in trading.ts), and are labeled simulated; never fill without a real price. Backtests take the same fee and slippage settings.
- Persistence goes through src/lib/persistence.ts Store (localStorage today); docs/database-schema.sql is the pre-programmed DB target, not applied.
- News sentiment/agent attribution is keyword/rule based in src/lib/sentiment.ts and must stay labeled descriptive.
- Live prices for tape/wallet come from the single shared stream in src/lib/live-prices.ts; don't open extra per-component tickers or poll REST for marks.
- Share the tracked analysis asset through PrefsProvider across office, market and simulation; include it in explicit research tasks, never overwrite received operation assets.
- Monte Carlo uses mean log-return without a second variance correction and supports IID historical-return bootstrap; keep paths in montecarlo.ts, train/holdout candidate research in strategy-lab.ts, and references separate from connected engines and measured results.
- Named strategy rules and agent assignments live in strategies.ts/use-strategies.ts; live automation and daily history share the evaluator, while saving/applying never enables execution. DB export mapping lives in strategy-migration.ts mirroring docs/database-schema.sql. Per-agent playbooks in agent-playbooks.ts, poor-strategy replacement in strategy-evolution.ts, book knowledge in trading-knowledge.ts; /banco syncs virtual ops to the user backend via bank-sync.ts.
- AI coding agents (Codex, Claude Code, Hermes) read docs/ai/ for context and log each finished task as a docs/ai/handoffs/*.md entry, which Integração renders; style comes only from docs/DESIGN-SYSTEM.md tokens.

- Keep room/furniture coordinates in office-layout.ts, shared by office-environment.ts and navigation, so visual remodelling cannot desynchronize obstacle paths and seats. Load the CC0 civilian character once through office-character.ts and clone its skeleton per agent; never attach combat props or animations.

- Keep stable agent appearance profiles in agent-appearance.ts and clone only customized GLB materials per character, leaving shared source materials untouched; operation label state uses officeResult in office-state.ts to preserve net costs and unavailable-price handling.
- evolveTeam (strategy-evolution.ts) and knowledge-rag.ts are shared by runner and browser so both learn alike; a missing signal or short candle history never parks an enabled agent (idle re-entry still applies).
- Per-agent live scoreboard (wins/losses/ROI on closed notional) lives in agent-performance.ts, tested; /desempenho only renders it with the browser evolution log from use-paper-bot.
