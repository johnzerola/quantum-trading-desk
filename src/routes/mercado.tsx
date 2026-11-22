import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { CryptoChart } from "@/components/CryptoChart";
import { SYMBOLS, type Interval } from "@/lib/market";
import { usePrefs } from "@/components/PrefsProvider";
import { CryptoAnalysisPanel } from "@/components/CryptoAnalysisPanel";

export const Route = createFileRoute("/mercado")({
  head: () => ({
    meta: [
      { title: "Mercado ao vivo — Trade Office" },
      { name: "description", content: "Gráficos de criptomoedas em tempo real com dados públicos da Binance." },
      { property: "og:title", content: "Mercado ao vivo — Trade Office" },
      { property: "og:description", content: "Candles cripto em tempo real." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Mercado,
});

function Mercado() {
  const { symbol, setSymbol } = usePrefs();
  const [interval, setInterval_] = useState<Interval>("15m");
  return (
    <main className="mx-auto max-w-[1800px] space-y-5 p-4 md:p-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="text-2xl font-bold tracking-tight md:text-3xl">Mercado</h1><p className="mt-1 text-sm text-muted-foreground">Candles ao vivo · dados públicos da Binance</p></div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs text-muted-foreground">Ativo <select aria-label="Ativo do Mercado" value={symbol} onChange={e => setSymbol(e.target.value)} className="h-9 rounded-lg border bg-background px-2 text-sm text-foreground">{SYMBOLS.map(s => <option key={s} value={s}>{s.replace('USDT','')}/USDT</option>)}</select></label>
          <div className="segmented" role="radiogroup" aria-label="Tempo gráfico">{(["1m", "15m", "1h", "4h", "1d"] as Interval[]).map((i) => <button key={i} role="radio" aria-checked={i === interval} data-active={i === interval} onClick={() => setInterval_(i)}>{i}</button>)}</div>
        </div>
      </header>
      <div className="panel overflow-hidden p-3"><CryptoChart symbol={symbol} interval={interval} height={520} /></div>
      <CryptoAnalysisPanel symbol={symbol} interval={interval} />
      <h2 className="text-sm font-semibold text-muted-foreground">Outros ativos · 1h</h2>
      <div className="grid gap-4 md:grid-cols-3">
        {SYMBOLS.filter((s) => s !== symbol).slice(0, 3).map((s) => (
          <button key={s} onClick={() => setSymbol(s)} className="panel overflow-hidden p-3 text-left transition-transform hover:-translate-y-0.5" aria-label={`Abrir ${s}`}><CryptoChart symbol={s} interval="1h" height={200} /></button>
        ))}
      </div>
    </main>
  );
}
