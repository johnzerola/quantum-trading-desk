import { Bot, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { useAgentsCtx } from './AgentsProvider';
import { usePrefs } from './PrefsProvider';
import { Button } from './ui/button';
import { Switch } from './ui/switch';
import { TAPE } from '@/lib/live-prices';
import { validBot } from '@/lib/paper-bot';
import { strategySummary } from '@/lib/strategies';

export function PaperBotPanel() {
  const { bot, agents, limits, hydrated, strategyLibrary } = useAgentsCtx();
  const strategy = strategyLibrary.strategyFor(bot.agentId);
  const { symbol, setSymbol } = usePrefs();
  const position = bot.position;
  const invalid = !validBot(bot.settings);
  return <section className="panel space-y-4 p-5" aria-label="Executor virtual">
    <div className="flex items-center justify-between gap-3">
      <div><h2 className="flex items-center gap-2 font-semibold"><Bot className="size-4 text-primary" />Executor virtual</h2><p className="mt-1 text-xs text-muted-foreground">{strategy.name} · {strategySummary(strategy)} · candles Binance de 1 minuto · SIMULADO</p></div>
      <Switch aria-label="Operação automática virtual" checked={bot.enabled} disabled={invalid || !hydrated} onCheckedChange={bot.setEnabled} />
    </div>
    <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
      <label className="space-y-1 text-xs text-muted-foreground">Agente<select aria-label="Agente do executor" value={bot.agentId} disabled={bot.busy} onChange={e => bot.setAgentId(e.target.value)} className="h-10 w-full rounded-lg border bg-background px-2 text-foreground">{agents.map(agent => <option key={agent.id} value={agent.id}>{agent.name}</option>)}</select></label>
      <label className="space-y-1 text-xs text-muted-foreground">Ativo<select aria-label="Ativo do executor" value={symbol} disabled={bot.busy} onChange={e => setSymbol(e.target.value)} className="h-10 w-full rounded-lg border bg-background px-2 text-foreground">{TAPE.map(s => <option key={s} value={s}>{s.replace('USDT', '/USDT')}</option>)}</select></label>
      {([['notional', 'Entrada (USDT)', 1, 1], ['takeProfitPct', 'Meta líquida (%)', 0.01, 0.1], ['stopLossPct', 'Stop líquido (%)', 0.01, 0.1], ['maxMinutes', 'Tempo máximo (min)', 1, 1]] as const).map(([key, label, min, step]) => <label key={key} className="space-y-1 text-xs text-muted-foreground">{label}<input aria-label={label} type="number" min={min} step={step} disabled={bot.enabled || bot.busy} value={bot.settings[key]} onChange={e => bot.setSettings({ ...bot.settings, [key]: Number(e.target.value) })} className="h-10 w-full rounded-lg border bg-background px-3 text-foreground tabular" /></label>)}
    </div>
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="outline" size="sm" disabled={!hydrated || invalid || bot.busy || Boolean(position) || limits.killSwitch} onClick={() => void bot.enter('LONG')}><ArrowUpRight />Comprar virtual</Button>
      <Button variant="outline" size="sm" disabled={!hydrated || invalid || bot.busy || Boolean(position) || limits.killSwitch} onClick={() => void bot.enter('SHORT')}><ArrowDownRight />Vender SHORT virtual</Button>
      <p role="status" className="min-w-0 flex-1 text-xs text-muted-foreground">{bot.busy ? 'Consultando preço de execução…' : bot.message}</p>
    </div>
    <p className="text-xs text-muted-foreground">{position ? `Posição ${position.symbol} mantém os limites definidos na entrada. ` : ''}Ao pausar, novas entradas param; stop, meta e tempo máximo continuam monitorados com o app aberto. Automação não retoma após recarregar. Não usa dinheiro real nem garante lucro.</p>
  </section>;
}