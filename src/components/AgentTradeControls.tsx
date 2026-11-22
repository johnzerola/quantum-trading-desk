import { useState } from 'react';
import { ArrowDownRight, ArrowUpRight, LogOut } from 'lucide-react';
import { useAgentsCtx } from './AgentsProvider';
import { usePrefs } from './PrefsProvider';
import { Button } from './ui/button';
import { Switch } from './ui/switch';
import { SYMBOLS } from '@/lib/market';
import { validBot, type BotSettings } from '@/lib/paper-bot';

export function AgentTradeControls({ agentId }: { agentId: string }) {
  const { bot, operations, closeOperation, limits, hydrated } = useAgentsCtx();
  const { symbol, setSymbol } = usePrefs();
  const [settings, setSettings] = useState<BotSettings>(() => bot.settingsFor(agentId));
  const [closing, setClosing] = useState(false);
  const position = operations.find(o => o.simulated && o.agentId === agentId && o.status === 'open');
  const enabled = bot.isEnabled(agentId);
  const busy = bot.busyFor(agentId) || closing;
  const invalid = !validBot(settings);
  const update = (key: keyof BotSettings, value: number) => setSettings(previous => ({ ...previous, [key]: value }));

  const close = async () => {
    if (!position) return;
    setClosing(true);
    try { await closeOperation(position.id, undefined, 'Saída manual pelo agente'); }
    finally { setClosing(false); }
  };

  return <section className="mt-4 space-y-3 border-t pt-4" aria-label={`Operações virtuais de ${agentId}`}>
    <div className="flex items-center justify-between gap-3">
      <div><h3 className="text-sm font-semibold">Entrada e saída · SIMULADO</h3><p className="text-xs text-muted-foreground">Preço real Binance, saldo virtual e risco obrigatório.</p></div>
      <Switch aria-label={`Automação virtual de ${agentId}`} checked={enabled} disabled={invalid || !hydrated} onCheckedChange={value => bot.setAgentEnabled(agentId, value, settings)} />
    </div>
    <label className="block space-y-1 text-xs text-muted-foreground">Ativo<select aria-label="Ativo do agente" value={symbol} disabled={busy} onChange={event => setSymbol(event.target.value)} className="h-10 w-full rounded-xl border bg-background px-3 text-sm text-foreground">{SYMBOLS.map(item => <option key={item}>{item}</option>)}</select></label>
    <div className="grid grid-cols-2 gap-2">
      {([['notional', 'Entrada (USDT)', 1, 1], ['takeProfitPct', 'Take-profit líquido (%)', 0.01, 0.1], ['stopLossPct', 'Stop-loss líquido (%)', 0.01, 0.1], ['maxMinutes', 'Tempo máximo (min)', 1, 1]] as const).map(([key, label, min, step]) => <label key={key} className="space-y-1 text-xs text-muted-foreground">{label}<input aria-label={`${label} do agente`} type="number" min={min} step={step} disabled={enabled || busy} value={settings[key]} onChange={event => update(key, Number(event.target.value))} className="h-10 w-full rounded-xl border bg-background px-3 text-sm text-foreground tabular" /></label>)}
    </div>
    {position ? <div className="rounded-xl bg-muted p-3 text-xs"><p className="font-semibold">{position.side} {position.symbol} · posição aberta</p><p className="mt-1 text-muted-foreground">Entrada {position.entry.toFixed(4)} · stop {position.stopLossPct ?? '—'}% · meta {position.takeProfitPct ?? '—'}%</p></div> : <p className="text-xs text-muted-foreground">○ Sem posição virtual neste agente.</p>}
    <div className="grid grid-cols-2 gap-2">
      <Button size="sm" variant="outline" disabled={!hydrated || invalid || busy || Boolean(position) || limits.killSwitch} onClick={() => { bot.setSettingsFor(agentId, settings); void bot.enterFor(agentId, 'LONG', settings); }}><ArrowUpRight />Entrada LONG</Button>
      <Button size="sm" variant="outline" disabled={!hydrated || invalid || busy || Boolean(position) || limits.killSwitch} onClick={() => { bot.setSettingsFor(agentId, settings); void bot.enterFor(agentId, 'SHORT', settings); }}><ArrowDownRight />Entrada SHORT</Button>
    </div>
    {position && <Button size="sm" variant="secondary" className="w-full" disabled={busy} onClick={() => void close()}><LogOut />{closing ? 'Consultando preço de saída…' : 'Saída virtual ao preço atual'}</Button>}
    <p role="status" className="text-xs text-muted-foreground">{busy ? 'Processando com preço real…' : bot.messageFor(agentId)}</p>
    <p className="text-[11px] leading-relaxed text-muted-foreground">Automação por médias 5/20. Stop, meta e tempo máximo são monitorados somente com o app aberto, mesmo após pausar novas entradas. Não retoma automação após recarregar e nunca usa dinheiro real.</p>
  </section>;
}
