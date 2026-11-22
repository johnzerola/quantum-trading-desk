import { useEffect, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, LogOut } from 'lucide-react';
import { useAgentsCtx } from './AgentsProvider';
import { usePrefs } from './PrefsProvider';
import { Button } from './ui/button';
import { Switch } from './ui/switch';
import { SYMBOLS } from '@/lib/market';
import { validBot, type BotSettings } from '@/lib/paper-bot';
import { strategySettings, strategySummary } from '@/lib/strategies';

export function AgentTradeControls({ agentId }: { agentId: string }) {
  const { bot, operations, closeOperation, limits, hydrated, strategyLibrary } = useAgentsCtx();
  const { symbol, setSymbol } = usePrefs();
  const strategy = strategyLibrary.strategyFor(agentId);
  const [settings, setSettings] = useState<BotSettings>(() => strategySettings(strategy));
  const [closing, setClosing] = useState(false);
  useEffect(() => { setSettings(strategySettings(strategy)); bot.setSettingsFor(agentId, strategySettings(strategy)); }, [agentId, strategy]);
  const position = operations.find(o => o.simulated && o.agentId === agentId && o.status === 'open');
  const enabled = bot.isEnabled(agentId), busy = bot.busyFor(agentId) || closing, invalid = !validBot(settings);
  const update = (key: keyof BotSettings, value: number) => setSettings(previous => ({ ...previous, [key]: value }));
  const close = async () => { if (!position) return; setClosing(true); try { await closeOperation(position.id, undefined, 'Saída manual pelo agente'); } finally { setClosing(false); } };

  return <section className="mt-4 space-y-3 border-t pt-4" aria-label={`Operações virtuais de ${agentId}`}>
    <div className="flex items-center justify-between gap-3"><div><h3 className="text-sm font-semibold">Entrada e saída · SIMULADO</h3><p className="text-xs text-muted-foreground">Preço real Binance, saldo virtual e risco obrigatório.</p></div><Switch aria-label={`Automação virtual de ${agentId}`} checked={enabled} disabled={invalid || !hydrated || !strategyLibrary.hydrated} onCheckedChange={value => bot.setAgentEnabled(agentId, value, settings)} /></div>
    <label className="block space-y-1 text-xs text-muted-foreground">Estratégia aplicada<select aria-label="Estratégia deste agente" value={strategy.id} disabled={enabled || busy} onChange={event => strategyLibrary.assign(agentId, event.target.value)} className="h-10 w-full rounded-xl border bg-background px-3 text-sm text-foreground">{strategyLibrary.strategies.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
    <p className="rounded-xl bg-muted p-3 text-xs text-muted-foreground">{strategy.side} · {strategySummary(strategy)} · saída pelo indicador, stop, meta ou tempo.</p>
    <label className="block space-y-1 text-xs text-muted-foreground">Ativo<select aria-label="Ativo do agente" value={symbol} disabled={busy} onChange={event => setSymbol(event.target.value)} className="h-10 w-full rounded-xl border bg-background px-3 text-sm text-foreground">{SYMBOLS.map(item => <option key={item}>{item}</option>)}</select></label>
    <div className="grid grid-cols-2 gap-2">{([['notional', 'Entrada (USDT)', 1, 1], ['takeProfitPct', 'Take-profit líquido (%)', 0.01, 0.1], ['stopLossPct', 'Stop-loss líquido (%)', 0.01, 0.1], ['maxMinutes', 'Tempo máximo (min)', 1, 1]] as const).map(([key, label, min, step]) => <label key={key} className="space-y-1 text-xs text-muted-foreground">{label}<input aria-label={`${label} do agente`} type="number" min={min} step={step} disabled={enabled || busy} value={settings[key]} onChange={event => update(key, Number(event.target.value))} className="h-10 w-full rounded-xl border bg-background px-3 text-sm text-foreground tabular" /></label>)}</div>
    {position ? <div className="rounded-xl bg-muted p-3 text-xs"><p className="font-semibold">{position.side} {position.symbol} · posição aberta</p><p className="mt-1 text-muted-foreground">Entrada {position.entry.toFixed(4)} · stop {position.stopLossPct ?? '—'}% · meta {position.takeProfitPct ?? '—'}%</p></div> : <p className="text-xs text-muted-foreground">○ Sem posição virtual neste agente.</p>}
    <Button size="sm" variant="outline" className="w-full" disabled={!hydrated || invalid || busy || Boolean(position) || limits.killSwitch} onClick={() => { bot.setSettingsFor(agentId, settings); void bot.enterFor(agentId, strategy.side, settings, false, strategy); }}>{strategy.side === 'LONG' ? <ArrowUpRight /> : <ArrowDownRight />}Entrada {strategy.side} virtual</Button>
    {position && <Button size="sm" variant="secondary" className="w-full" disabled={busy} onClick={() => void close()}><LogOut />{closing ? 'Consultando preço de saída…' : 'Saída virtual ao preço atual'}</Button>}
    <p role="status" className="text-xs text-muted-foreground">{busy ? 'Processando com preço real…' : bot.messageFor(agentId)}</p>
    <p className="text-[11px] leading-relaxed text-muted-foreground">A automação segue a estratégia escolhida em candles de 1 minuto. Stop, meta e tempo continuam monitorados com o app aberto, mesmo após pausar novas entradas. Não retoma após recarregar e nunca usa dinheiro real.</p>
  </section>;
}
