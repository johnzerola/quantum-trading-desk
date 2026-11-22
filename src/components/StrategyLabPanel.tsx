import { useEffect, useState } from 'react';
import { FlaskConical, ExternalLink } from 'lucide-react';
import { fetchKlines, type Interval } from '@/lib/market';
import { closedCandles } from '@/lib/analysis';
import { researchStrategies, type StrategyValidation } from '@/lib/strategy-lab';
import { useAgentsCtx } from './AgentsProvider';
import { Button } from './ui/button';

const pct = (value: number) => `${value >= 0 ? '+' : ''}${value.toFixed(2)}%`;

export function StrategyLabPanel({ symbol, interval }: { symbol: string; interval: Interval }) {
  const { limits } = useAgentsCtx();
  const [results, setResults] = useState<StrategyValidation[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { setResults([]); setError(''); }, [symbol, interval]);

  const run = async () => {
    setBusy(true); setError('');
    try {
      const candles = closedCandles(await fetchKlines(symbol, interval, 1000), interval);
      setResults(researchStrategies(candles, limits.feePct, limits.slippagePct));
    } catch (reason) {
      setResults([]); setError(reason instanceof Error ? reason.message : 'Falha ao validar estratégias.');
    } finally { setBusy(false); }
  };

  return <section className="panel space-y-4 p-5" aria-label="Laboratório de estratégias">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="flex items-center gap-2 font-semibold"><FlaskConical className="size-4 text-primary" />Laboratório de estratégias</h2><p className="mt-1 max-w-3xl text-xs text-muted-foreground">20 candidatas · parâmetros escolhidos só nos primeiros 70% dos candles · validação nos últimos 30%, sem reotimizar. Custos: taxa {limits.feePct}% + slippage {limits.slippagePct}% por lado.</p></div>
      <Button onClick={() => void run()} disabled={busy}>{busy ? 'Validando…' : 'Pesquisar e validar'}</Button>
    </div>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {results.length > 0 && <>
      <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="text-xs text-muted-foreground"><tr><th className="py-2">Candidata</th><th>Treino</th><th>Validação</th><th>Queda</th><th>Operações</th><th>Acerto</th><th>Situação</th></tr></thead><tbody>{results.map(result => <tr key={result.candidate.id} className="border-t" data-strategy={result.candidate.id}>
        <td className="py-3 font-medium">{result.candidate.label}</td><td className="tabular">{pct(result.training.returnPct)}</td><td className={`tabular ${result.holdout.returnPct >= 0 ? 'text-bull' : 'text-bear'}`}>{pct(result.holdout.returnPct)}</td><td className="tabular text-bear">−{result.holdout.maxDrawdownPct.toFixed(2)}%</td><td className="tabular">{result.holdout.trades}</td><td className="tabular">{result.holdout.winRate === null ? '—' : `${(result.holdout.winRate * 100).toFixed(0)}%`}</td><td className="text-xs">{result.validation === 'insufficient' ? 'Amostra insuficiente' : result.paperEligible ? 'Candidata ao saldo virtual' : 'Revisar / não adotar'}</td>
      </tr>)}</tbody></table></div>
      <p className="text-xs text-muted-foreground">“Candidata” exige ao menos 3 saídas na validação, retorno positivo e queda de até 20%; isso não comprova lucro futuro. Nenhuma estratégia é adotada automaticamente. Consulte também a checagem de viés de futuro do <a href="https://www.freqtrade.io/en/stable/lookahead-analysis/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary underline">Freqtrade<ExternalLink className="size-3" /></a>.</p>
    </>}
  </section>;
}
