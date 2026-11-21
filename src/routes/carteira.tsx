import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useAgentsCtx } from "@/components/AgentsProvider";
import { usePrefs, mask } from "@/components/PrefsProvider";
import { useMarks } from "@/hooks/use-marks";
import { dailyPnl, netPnlOf, paperAccount, pnlOf, scoreAgents, fillPrice, PAPER_START_USD } from "@/lib/trading";
import { fmt } from "@/lib/market";
import { Button } from "@/components/ui/button";
import { OctagonX, ShieldCheck, Trophy, Wallet } from "lucide-react";
import { PaperBotPanel } from '@/components/PaperBotPanel';

export const Route = createFileRoute("/carteira")({
  head: () => ({
    meta: [
      { title: "Carteira, risco e placar dos agentes — Trade Office" },
      { name: "description", content: "Saldo virtual com preços reais, limites de risco obrigatórios, trava de emergência e placar de acerto e lucro de cada agente." },
      { property: "og:title", content: "Carteira, risco e placar — Trade Office" },
      { property: "og:description", content: "Opere com saldo virtual e acompanhe o desempenho de cada agente." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Carteira,
});

const usd = (raw: number, hide: boolean) => { const n = Math.abs(raw) < 0.005 ? 0 : raw; return mask(hide, `${n >= 0 ? "" : "−"}${Math.abs(n).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USDT`); };
const result = (n: number, hide: boolean) => `${Math.abs(n) < 0.005 ? '●' : n > 0 ? '▲ +' : '▼ '}${usd(n, hide)}`;
const hm = (ms: number) => new Date(ms).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
const tone = (n: number) => (Math.abs(n) < 0.005 ? "" : n > 0 ? "text-bull" : n < 0 ? "text-bear" : "");

function Carteira() {
  const { operations, agents, closeOperation, resetPaper, limits, setLimits } = useAgentsCtx();
  const { hideValues: h } = usePrefs();
  const { marks, updatedAt, live } = useMarks(true);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const stale = !updatedAt || !live || now - updatedAt > 15_000;
  const acct = useMemo(() => paperAccount(operations, marks), [operations, marks]);
  const day = new Date(now).toDateString();
  const today = useMemo(() => dailyPnl(operations, marks, Date.now()), [operations, marks, day]);
  const scores = useMemo(() => scoreAgents(operations, marks), [operations, marks]);
  const name = (id: string) => { const a = agents.find((x) => x.id === id); return a ? `${a.emoji} ${a.name}` : id; };
  const open = operations.filter((o) => o.status === "open");
  const [draft, setDraft] = useState(limits);
  useEffect(() => setDraft(limits), [limits]);
  const [closing, setClosing] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [historyCount, setHistoryCount] = useState(20);
  const closed = useMemo(() => operations.filter(o => o.status === 'closed'), [operations]);
  const lossUsed = Math.min(1, Math.max(0, -today / limits.maxDailyLossUsd));

  return (
    <main className="mx-auto max-w-6xl space-y-5 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Carteira & Risco</h1>
        <p className="mt-1 text-sm text-muted-foreground">Saldo virtual de {PAPER_START_USD.toLocaleString("pt-BR")} USDT · preços reais da Binance em tempo real · <span className={`tabular ${stale ? "text-destructive" : "text-bull"}`}>{!updatedAt ? "carregando…" : stale ? `reconectando (último ${new Date(updatedAt).toLocaleTimeString("pt-BR")})` : `● ao vivo ${new Date(now).toLocaleTimeString("pt-BR")}`}</span> · sem dinheiro real</p>
      </div>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4" aria-label="Saldo virtual">
        {([["Patrimônio", acct.equity - acct.start], ["Saldo livre", null], ["Resultado realizado", acct.realized], ["Resultado do dia", today]] as const).map(([k, v], i) => (
          <div key={k} className="panel p-4">
            <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">{i === 0 && <Wallet className="size-3.5" />}{k}</p>
            <p className={`mt-1 text-lg font-bold tabular ${v === null ? "" : i === 0 ? "" : tone(v)}`}>{i === 0 ? usd(acct.equity, h) : i === 1 ? usd(acct.cash, h) : usd(v ?? 0, h)}</p>
            {i === 0 && <p className={`text-xs tabular ${tone(acct.equity - acct.start)}`}>{mask(h, `${((v) => (Math.abs(v) < 0.005 ? 0 : v))(((acct.equity - acct.start) / acct.start) * 100).toFixed(2)}%`)}</p>}
            {i === 2 && <p className="text-xs text-muted-foreground tabular" data-realized-breakdown>líquido · bruto {usd(acct.realizedGross, h)} · taxas pagas {usd(acct.fees, h)}</p>}
          </div>
        ))}
      </section>

      <PaperBotPanel />
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

      <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
        <section className="panel space-y-3 p-5" aria-label="Placar dos agentes">
          <h2 className="flex items-center gap-2 font-semibold"><Trophy className="size-4 text-primary" />Placar dos agentes</h2>
          {!scores.length ? <p className="text-sm text-muted-foreground">Nenhuma operação ainda. Abra uma ordem simulada no Monte Carlo para o placar começar.</p> : (
            <div className="overflow-x-auto"><table className="w-full text-left text-sm">
              <thead className="text-xs text-muted-foreground"><tr><th className="py-2">Agente</th><th>Acerto</th><th>Operações</th><th className="text-right">Lucro acumulado</th><th className="text-right">Maior queda</th></tr></thead>
              <tbody>{scores.map((s) => (
                <tr key={s.agentId} className="border-t">
                  <td className="py-3 font-medium">{name(s.agentId)}</td>
                  <td className="tabular">{s.winRate === null ? "—" : `${(s.winRate * 100).toFixed(0)}% (${s.wins}/${s.closed})`}</td>
                  <td className="tabular text-muted-foreground">{s.closed} fechadas · {s.open} abertas</td>
                  <td className={`text-right font-semibold tabular ${tone(s.total)}`}>{result(s.total, h)}</td>
                  <td className="text-right tabular text-bear">{s.maxDrawdown ? usd(-s.maxDrawdown, h) : "—"}</td>
                </tr>))}</tbody>
            </table></div>
          )}
          <p className="text-xs text-muted-foreground">Acerto e maior queda contam só operações fechadas; o lucro acumulado é líquido de taxas e slippage e inclui as abertas a preço de mercado.</p>
        </section>

        <section className="panel space-y-4 p-5" aria-label="Controle de risco">
          <h2 className="flex items-center gap-2 font-semibold"><ShieldCheck className="size-4 text-primary" />Controle de risco</h2>
          <Button variant={limits.killSwitch ? "default" : "destructive"} className="w-full" onClick={() => { const l = { ...limits, killSwitch: !limits.killSwitch }; setLimits(l); setDraft(l); }} aria-pressed={limits.killSwitch}>
            <OctagonX />{limits.killSwitch ? "Trava ATIVA — clique para liberar ordens" : "Ativar trava de emergência"}
          </Button>
          <label className="block space-y-1 text-sm"><span className="text-muted-foreground">Tamanho máximo por ordem (USDT)</span>
            <input type="number" min={1} value={draft.maxOrderUsd} onChange={(e) => setDraft({ ...draft, maxOrderUsd: +e.target.value })} className="h-10 w-full rounded-xl border bg-background px-3 tabular" /></label>
          <label className="block space-y-1 text-sm"><span className="text-muted-foreground">Perda máxima do dia (USDT)</span>
            <input type="number" min={1} value={draft.maxDailyLossUsd} onChange={(e) => setDraft({ ...draft, maxDailyLossUsd: +e.target.value })} className="h-10 w-full rounded-xl border bg-background px-3 tabular" /></label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1 text-sm"><span className="text-muted-foreground">Taxa por lado (%)</span>
              <input type="number" min={0} max={5} step={0.01} value={draft.feePct} onChange={(e) => setDraft({ ...draft, feePct: +e.target.value })} className="h-10 w-full rounded-xl border bg-background px-3 tabular" /></label>
            <label className="block space-y-1 text-sm"><span className="text-muted-foreground">Slippage por lado (%)</span>
              <input type="number" min={0} max={5} step={0.01} value={draft.slippagePct} onChange={(e) => setDraft({ ...draft, slippagePct: +e.target.value })} className="h-10 w-full rounded-xl border bg-background px-3 tabular" /></label>
          </div>
          <p className="text-xs text-muted-foreground">Custos valem para novas ordens simuladas e para o teste em dados passados.</p>
          <Button variant="outline" className="w-full" disabled={!(draft.maxOrderUsd > 0 && draft.maxDailyLossUsd > 0 && draft.feePct >= 0 && draft.feePct <= 5 && draft.slippagePct >= 0 && draft.slippagePct <= 5)} onClick={() => setLimits({ ...draft, killSwitch: limits.killSwitch })}>Salvar limites</Button>
          <div>
            <div className="flex justify-between text-xs text-muted-foreground"><span>Perda do dia usada</span><span className="tabular">{(lossUsed * 100).toFixed(0)}%</span></div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted"><div className={`h-full ${lossUsed >= 1 ? "bg-destructive" : "bg-primary"}`} style={{ width: `${lossUsed * 100}%` }} /></div>
            {lossUsed >= 1 && <p role="alert" className="mt-1 text-xs font-semibold text-destructive">Limite diário atingido: novas ordens bloqueadas até amanhã.</p>}
          </div>
          <p className="text-xs text-muted-foreground">Toda ordem passa por estes limites antes de sair — simulada ou para o seu backend.</p>
        </section>
      </div>

      <section className="panel space-y-3 p-5" aria-label="Posições abertas">
        <div className="flex items-center justify-between"><h2 className="font-semibold">Posições abertas</h2>
          {operations.some((o) => o.simulated) && <Button size="sm" variant="ghost" onClick={() => { if (confirm("Zerar todas as operações simuladas e voltar ao saldo inicial?")) resetPaper(); }}>Zerar simulação</Button>}</div>
        {!open.length ? <p className="text-sm text-muted-foreground">Nenhuma posição aberta.</p> : (
          <div className="overflow-x-auto"><table className="w-full text-left text-sm">
            <thead className="text-xs text-muted-foreground"><tr><th className="py-2">Ativo</th><th>Agente</th><th>Entrada</th><th>Preço atual</th><th className="text-right">Bruto</th><th className="text-right">Líquido</th><th /></tr></thead>
            <tbody>{open.map((o) => { const m = marks[o.symbol]; const p = m === undefined ? null : pnlOf(o, fillPrice(m, o.side, "close", o.slippagePct ?? 0)); const n = netPnlOf(o, m); return (
              <tr key={o.id} className="border-t">
                <td className="py-3"><span className="font-medium">{o.symbol}</span> <span className={o.side === "LONG" ? "text-bull" : "text-bear"}>{o.side}</span><p className="text-[10px] text-muted-foreground">{o.simulated ? "SIMULADA · saldo virtual" : "BACKEND"}{o.openedAt ? ` · aberta ${hm(o.openedAt)}` : ""}</p></td>
                <td>{name(o.agentId)}</td><td className="tabular">{fmt(o.entry)}{o.entryMarket ? <p className="text-[10px] text-muted-foreground">mercado {fmt(o.entryMarket)}</p> : null}</td><td className="tabular">{m ? fmt(m) : "…"}</td>
                <td className={`text-right tabular ${p === null ? "" : tone(p)}`}>{p === null ? "…" : usd(p, h)}</td>
                <td className={`text-right font-semibold tabular ${n === null ? "" : tone(n)}`} data-net>{n === null ? "…" : result(n, h)}</td>
                <td className="text-right">{o.simulated && <Button size="sm" variant="outline" disabled={Boolean(closing)} onClick={async () => { setClosing(o.id); setError(''); try { await closeOperation(o.id); } catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível fechar. Posição mantida.'); } finally { setClosing(null); } }}>{closing === o.id ? 'Fechando…' : 'Fechar'}</Button>}</td>
              </tr>); })}</tbody>
          </table></div>
        )}
      </section>

      {operations.some((o) => o.status === "closed") && (
        <section className="panel space-y-3 p-5" aria-label="Operações fechadas">
          <h2 className="font-semibold">Operações fechadas</h2>
          <div className="overflow-x-auto"><table className="w-full text-left text-sm">
            <thead className="text-xs text-muted-foreground"><tr><th className="py-2">Ativo</th><th>Entrada</th><th>Saída</th><th>Abertura → fechamento</th><th className="text-right">Bruto</th><th className="text-right">Taxas</th><th className="text-right">Líquido</th></tr></thead>
            <tbody>{closed.slice(0, historyCount).map((o) => { const p = pnlOf(o); const n = netPnlOf(o); return (
              <tr key={o.id} className="border-t" data-closed-op>
                <td className="py-3"><span className="font-medium">{o.symbol}</span> <span className={o.side === "LONG" ? "text-bull" : "text-bear"}>{o.side}</span><p className="text-[10px] text-muted-foreground">{o.simulated ? "SIMULADA" : "BACKEND"} · {name(o.agentId)}{o.exitReason ? ` · ${o.exitReason}` : ''}</p></td>
                <td className="tabular" data-entry>{fmt(o.entry)}{o.entryMarket ? <p className="text-[10px] text-muted-foreground">mercado {fmt(o.entryMarket)}</p> : null}</td><td className="tabular" data-exit>{o.exit ? fmt(o.exit) : "—"}{o.exitMarket ? <p className="text-[10px] text-muted-foreground">mercado {fmt(o.exitMarket)}</p> : null}</td>
                <td className="tabular text-xs text-muted-foreground">{o.openedAt ? hm(o.openedAt) : "—"} → {o.closedAt ? hm(o.closedAt) : "—"}</td>
                <td className={`text-right tabular ${p === null ? "" : tone(p)}`} data-pnl>{p === null ? "—" : usd(p, h)}</td>
                <td className="text-right tabular text-muted-foreground" data-fees>{usd((o.feeIn ?? 0) + (o.feeOut ?? 0), h)}</td>
                <td className={`text-right font-semibold tabular ${n === null ? "" : tone(n)}`} data-net>{n === null ? "—" : result(n, h)}</td>
              </tr>); })}</tbody>
          </table></div>
          {closed.length > historyCount && <Button variant="ghost" size="sm" onClick={() => setHistoryCount(n => n + 20)}>Mais operações ({closed.length - historyCount})</Button>}
        </section>
      )}
    </main>
  );
}
