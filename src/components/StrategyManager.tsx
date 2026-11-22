import { useState } from 'react';
import { Copy, Pencil, Plus, Save, Trash2 } from 'lucide-react';
import { useAgentsCtx } from './AgentsProvider';
import { Button } from './ui/button';
import { DEFAULT_STRATEGY, StrategySchema, strategySummary, type TradingStrategy } from '@/lib/strategies';

const blank = (): TradingStrategy => ({ ...DEFAULT_STRATEGY, id: 'new', name: 'Minha estratégia', origin: 'manual' });
const inputClass = 'mt-1 h-10 w-full rounded-xl border bg-background px-3 text-sm text-foreground';

export function StrategyManager() {
  const { agents } = useAgentsCtx();
  const library = useAgentsCtx().strategyLibrary;
  const [draft, setDraft] = useState<TradingStrategy>(blank);
  const [message, setMessage] = useState('');
  const update = <K extends keyof TradingStrategy>(key: K, value: TradingStrategy[K]) => setDraft(previous => ({ ...previous, [key]: value }));
  const save = () => {
    const parsed = StrategySchema.safeParse(draft);
    if (!parsed.success) { setMessage(parsed.error.issues[0]?.message ?? 'Revise os parâmetros.'); return; }
    if (draft.id === 'new') { const { id: _id, ...fields } = parsed.data; library.create(fields); }
    else library.upsert(parsed.data);
    setDraft(blank()); setMessage('Estratégia salva. Aplique-a a um agente quando quiser; automação continua desligada.');
  };
  const numberField = (key: 'fast' | 'slow' | 'rsiPeriod' | 'rsiEntry' | 'rsiExit' | 'breakoutEntry' | 'breakoutExit' | 'notional' | 'stopLossPct' | 'takeProfitPct' | 'maxMinutes', label: string, step = 1) => <label className="text-xs text-muted-foreground">{label}<input aria-label={label} type="number" step={step} value={draft[key]} onChange={event => update(key, Number(event.target.value))} className={inputClass} /></label>;

  return <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(360px,.8fr)]">
    <section className="panel space-y-4 p-5" aria-label="Editor manual de estratégia">
      <div><h2 className="flex items-center gap-2 text-lg font-semibold"><Plus className="size-5 text-primary" />Criar sem IA</h2><p className="mt-1 text-xs text-muted-foreground">Você define cada regra. Nada entra em operação ao salvar.</p></div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-xs text-muted-foreground sm:col-span-2">Nome da estratégia<input aria-label="Nome da estratégia" value={draft.name} maxLength={60} onChange={event => update('name', event.target.value)} className={inputClass} /></label>
        <label className="text-xs text-muted-foreground">Regra de entrada e saída<select aria-label="Família da estratégia" value={draft.kind} onChange={event => update('kind', event.target.value as TradingStrategy['kind'])} className={inputClass}><option value="sma">Cruzamento de médias</option><option value="rsi">RSI · reversão</option><option value="breakout">Rompimento de canal</option></select></label>
        <label className="text-xs text-muted-foreground">Direção<select aria-label="Direção da estratégia" value={draft.side} onChange={event => update('side', event.target.value as TradingStrategy['side'])} className={inputClass}><option value="LONG">LONG · ganha na alta</option><option value="SHORT">SHORT · ganha na queda</option></select></label>
      </div>
      <div className="grid grid-cols-2 gap-3 rounded-2xl bg-muted p-4">
        {draft.kind === 'sma' && <>{numberField('fast', 'Média rápida (candles)')}{numberField('slow', 'Média lenta (candles)')}<p className="col-span-2 text-xs text-muted-foreground">Entra no cruzamento na direção escolhida e sai no cruzamento contrário.</p></>}
        {draft.kind === 'rsi' && <>{numberField('rsiPeriod', 'Período do RSI')}{numberField('rsiEntry', 'RSI de entrada', 0.5)}{numberField('rsiExit', 'RSI de saída', 0.5)}<p className="col-span-2 text-xs text-muted-foreground">LONG entra em sobrevenda e sai na recuperação; SHORT usa os níveis inversos.</p></>}
        {draft.kind === 'breakout' && <>{numberField('breakoutEntry', 'Canal de entrada (candles)')}{numberField('breakoutExit', 'Canal de saída (candles)')}<p className="col-span-2 text-xs text-muted-foreground">LONG rompe a máxima anterior e sai na mínima do canal de saída; SHORT faz o inverso.</p></>}
      </div>
      <div className="grid grid-cols-2 gap-3">{numberField('notional', 'Entrada virtual (USDT)', 0.01)}{numberField('stopLossPct', 'Stop-loss líquido (%)', 0.05)}{numberField('takeProfitPct', 'Take-profit líquido (%)', 0.05)}{numberField('maxMinutes', 'Tempo máximo (minutos)')}</div>
      <div className="flex flex-wrap items-center gap-2"><Button onClick={save}><Save className="size-4" />Salvar estratégia</Button>{draft.id !== 'new' && <Button variant="outline" onClick={() => setDraft(blank())}>Nova estratégia</Button>}<p role="status" className="text-xs text-muted-foreground">{message}</p></div>
    </section>

    <section className="space-y-4" aria-label="Estratégias salvas e agentes">
      <div className="panel p-5"><h2 className="text-lg font-semibold">Aplicar a cada agente</h2><p className="mt-1 text-xs text-muted-foreground">O vínculo fica salvo; a automação só liga no controle do próprio agente.</p><div className="mt-4 space-y-3">{agents.map(agent => <label key={agent.id} className="grid grid-cols-[minmax(100px,.6fr)_1fr] items-center gap-3 text-sm"><span className="truncate">{agent.emoji} {agent.name}</span><select aria-label={`Estratégia de ${agent.name}`} value={library.strategyFor(agent.id).id} onChange={event => library.assign(agent.id, event.target.value)} className="h-10 min-w-0 rounded-xl border bg-background px-2 text-xs text-foreground">{library.strategies.map(strategy => <option key={strategy.id} value={strategy.id}>{strategy.name}</option>)}</select></label>)}</div></div>
      <div className="space-y-3">{library.strategies.map(strategy => <article key={strategy.id} className="panel p-4" data-strategy-id={strategy.id}><div className="flex items-start justify-between gap-3"><div><h3 className="font-semibold">{strategy.name}</h3><p className="mt-1 text-xs text-muted-foreground">{strategy.origin === 'ai' ? 'Gerada com IA · revisão humana' : 'Manual'} · {strategy.side} · {strategySummary(strategy)}</p></div><span className="rounded-full bg-secondary px-2 py-1 text-[10px] text-muted-foreground">{agents.filter(agent => library.strategyFor(agent.id).id === strategy.id).length} agentes</span></div><p className="mt-3 text-xs tabular text-muted-foreground">{strategy.notional} USDT · stop {strategy.stopLossPct}% · meta {strategy.takeProfitPct}% · até {strategy.maxMinutes} min</p><div className="mt-3 flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => setDraft({ ...strategy })}><Pencil />Editar</Button><Button size="sm" variant="ghost" onClick={() => { const copy = library.duplicate(strategy.id); if (copy) setDraft({ ...copy }); }}><Copy />Duplicar</Button>{strategy.id !== DEFAULT_STRATEGY.id && <Button size="sm" variant="ghost" onClick={() => library.remove(strategy.id)} aria-label={`Excluir ${strategy.name}`}><Trash2 />Excluir</Button>}</div></article>)}</div>
    </section>
  </div>;
}
