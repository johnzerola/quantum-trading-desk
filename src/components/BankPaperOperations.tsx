import { useEffect, useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, LogOut, UsersRound, Wallet } from 'lucide-react';
import { useAgentsCtx } from './AgentsProvider';
import { usePrefs, mask } from './PrefsProvider';
import { useMarks } from '@/hooks/use-marks';
import { TAPE } from '@/lib/live-prices';
import { netPnlOf, paperAccount } from '@/lib/trading';
import { fmt } from '@/lib/market';
import { strategySettings } from '@/lib/strategies';
import { validBot, type BotSettings } from '@/lib/paper-bot';
import { OperationLedger, money } from './OperationLedger';
import { Button } from './ui/button';
import { OpenPositionCharts } from './OpenPositionCharts';

const usd = (value: number) => `${value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USDT`;

export function BankPaperOperations() {
  const { agents, operations, closeOperation, limits, hydrated, strategyLibrary, bot } = useAgentsCtx();
  const { symbol, setSymbol, hideValues } = usePrefs();
  const { marks, live, updatedAt } = useMarks(true);
  const [agentId, setAgentId] = useState('exec');
  const strategy = strategyLibrary.strategyFor(agentId);
  const [settings, setSettings] = useState<BotSettings>(() => strategySettings(strategy));
  const [busy, setBusy] = useState(false);
  const [closing, setClosing] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  useEffect(() => setSettings(strategySettings(strategy)), [agentId, strategy]);

  const paper = useMemo(() => operations.filter(operation => operation.simulated), [operations]);
  const account = useMemo(() => paperAccount(paper, marks), [paper, marks]);
  const position = paper.find(operation => operation.agentId === agentId && operation.status === 'open');
  const invalid = !validBot(settings);
  const names = Object.fromEntries(agents.map(agent => [agent.id, agent.name]));
  const update = (key: keyof BotSettings, value: number) => setSettings(previous => ({ ...previous, [key]: value }));

  const enter = async (side: 'LONG' | 'SHORT') => {
    setBusy(true); setError(''); setStatus('');
    const ok = await bot.enterFor(agentId, side, settings, false, strategy.side === side ? strategy : undefined);
    if (ok) setStatus(`${side === 'LONG' ? 'Compra' : 'Venda SHORT'} virtual aberta a preço real da Binance.`);
    else setError('Não abriu: confira preço ao vivo, posição existente, saldo, trava e limites de risco.');
    setBusy(false);
  };
  const close = async () => {
    if (!position) return;
    setClosing(position.id); setError('');
    try { await closeOperation(position.id, undefined, 'Saída manual no Banco'); setStatus('Posição virtual fechada e resultado líquido gravado no histórico.'); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Falha ao fechar; posição mantida.'); }
    finally { setClosing(''); }
  };
  const startAll = async () => {
    setBusy(true); setError(''); setStatus('');
    const result = await bot.enterAllNow(agents.map(agent => agent.id));
    setStatus(`${result.opened} entrada(s) aberta(s) · ${result.alreadyOpen} já posicionada(s) · ${result.failed} bloqueada(s) ou aguardando dados. Automação local ligada.`);
    setBusy(false);
  };

  return <section className="space-y-5" aria-label="Operações com saldo virtual no Banco">
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {([['Patrimônio virtual', account.equity], ['Saldo livre', account.cash], ['Resultado realizado', account.realized], ['Ordens virtuais', paper.length]] as const).map(([label, value]) => <div key={label} className="panel p-4"><p className="flex items-center gap-1.5 text-xs text-muted-foreground"><Wallet className="size-3.5" />{label}</p><p className="mt-1 text-xl font-semibold tabular">{label === 'Ordens virtuais' ? value : mask(hideValues, usd(Number(value)))}</p></div>)}
    </div>

    <div className="panel space-y-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-lg font-semibold">Comprar e vender · SIMULADO</h2><p className="mt-1 text-xs text-muted-foreground">Saldo deste navegador · execução consulta um preço novo da Binance · taxas, slippage e risco da Carteira.</p></div><Button variant="outline" disabled={!hydrated || busy} onClick={() => void startAll()}><UsersRound />Operar todos agora</Button></div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <label className="text-xs text-muted-foreground">Agente<select aria-label="Agente da operação no Banco" value={agentId} disabled={busy} onChange={event => setAgentId(event.target.value)} className="mt-1 h-10 w-full rounded-xl border bg-background px-2 text-sm text-foreground">{agents.map(agent => <option key={agent.id} value={agent.id}>{agent.name}</option>)}</select></label>
        <label className="text-xs text-muted-foreground">Ativo<select aria-label="Ativo da operação no Banco" value={symbol} disabled={busy || Boolean(position)} onChange={event => setSymbol(event.target.value)} className="mt-1 h-10 w-full rounded-xl border bg-background px-2 text-sm text-foreground">{TAPE.map(item => <option key={item}>{item}</option>)}</select></label>
        {([['notional', 'Valor (USDT)', 1, 1], ['stopLossPct', 'Stop (%)', 0.01, 0.1], ['takeProfitPct', 'Meta (%)', 0.01, 0.1], ['maxMinutes', 'Tempo (min)', 1, 1]] as const).map(([key, label, min, step]) => <label key={key} className="text-xs text-muted-foreground">{label}<input aria-label={`${label} no Banco`} type="number" min={min} step={step} disabled={busy || Boolean(position)} value={settings[key]} onChange={event => update(key, Number(event.target.value))} className="mt-1 h-10 w-full rounded-xl border bg-background px-2 text-sm text-foreground tabular" /></label>)}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button disabled={!hydrated || invalid || busy || Boolean(position) || limits.killSwitch} onClick={() => void enter('LONG')}><ArrowUpRight />Comprar virtual</Button>
        <Button variant="outline" disabled={!hydrated || invalid || busy || Boolean(position) || limits.killSwitch} onClick={() => void enter('SHORT')}><ArrowDownRight />Vender SHORT virtual</Button>
        {position && <Button variant="secondary" disabled={Boolean(closing)} onClick={() => void close()}><LogOut />{closing ? 'Consultando saída…' : 'Fechar posição deste agente'}</Button>}
      </div>
      <p role="status" className="text-xs text-muted-foreground">{busy ? 'Processando entradas com preços reais…' : position ? `${position.side} ${position.symbol} · entrada ${fmt(position.entry)} · ${live && updatedAt && Date.now() - updatedAt <= 15_000 ? 'preço ao vivo' : 'stream desatualizado; entradas manuais consultam REST'}` : '○ Este agente está sem posição. Os botões não enviam ordens a corretoras.'}</p>
      {status && <p role="status" className="rounded-xl bg-secondary p-3 text-xs text-bull">{status}</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>

    {paper.some(operation => operation.status === 'open') && <div className="panel overflow-x-auto p-0"><table className="w-full text-left text-sm"><thead className="text-xs text-muted-foreground"><tr>{['Agente / ativo', 'Entrada', 'Preço atual', 'Líquido aberto', ''].map(label => <th key={label} className="px-3 py-3">{label}</th>)}</tr></thead><tbody>{paper.filter(operation => operation.status === 'open').map(operation => { const pnl = netPnlOf(operation, marks[operation.symbol]); return <tr key={operation.id} className="border-t"><td className="px-3 py-3 font-medium">{names[operation.agentId] ?? operation.agentId}<p className="text-xs text-muted-foreground">{operation.symbol} · {operation.side} · {operation.strategyName ?? 'manual'}</p></td><td className="tabular">{fmt(operation.entry)}</td><td className="tabular">{marks[operation.symbol] ? fmt(marks[operation.symbol]) : '…'}</td><td className={`font-semibold tabular ${pnl === null ? '' : pnl >= 0 ? 'text-bull' : 'text-bear'}`}>{pnl === null ? '…' : mask(hideValues, money(pnl))}</td><td className="pr-3 text-right"><Button size="sm" variant="outline" disabled={Boolean(closing)} onClick={() => { setAgentId(operation.agentId); setSymbol(operation.symbol); }}>Selecionar</Button></td></tr>; })}</tbody></table></div>}

    <OpenPositionCharts positions={paper.filter(operation => operation.status === 'open')} marks={marks} names={names} />

    <div className="panel space-y-2 p-5"><h2 className="text-lg font-semibold">Ordens e histórico deste navegador</h2><p className="text-xs text-muted-foreground">Entradas, saídas, custos e resultado líquido. Use “Gravar no banco” abaixo para enviar ao motor/banco conectado.</p><OperationLedger operations={paper} marks={marks} names={names} /></div>
  </section>;
}
