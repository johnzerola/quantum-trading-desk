import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { CryptoChart } from "@/components/CryptoChart";
import { SYMBOLS, type Interval } from "@/lib/market";
import { Button } from "@/components/ui/button";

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
  const [symbol, setSymbol] = useState<string>("BTCUSDT");
  const [interval, setInterval_] = useState<Interval>("15m");
  return (
    <main className="space-y-4 p-4">
      <div className="flex flex-wrap gap-2 font-mono text-xs">
        {SYMBOLS.map((s) => (
          <Button size="sm" variant="outline" aria-pressed={s === symbol} key={s} onClick={() => setSymbol(s)} className={s === symbol ? "border-primary text-primary" : "text-muted-foreground"}>
            {s.replace("USDT", "")}
          </Button>
        ))}
        <span className="mx-2 w-px bg-border" />
        {(["1m", "15m", "1h", "4h", "1d"] as Interval[]).map((i) => (
          <Button size="sm" variant="outline" aria-pressed={i === interval} key={i} onClick={() => setInterval_(i)} className={i === interval ? "border-primary text-primary" : "text-muted-foreground"}>
            {i}
          </Button>
        ))}
      </div>
      <div className="panel p-2"><CryptoChart symbol={symbol} interval={interval} height={520} /></div>
      <div className="grid gap-4 md:grid-cols-3">
        {SYMBOLS.filter((s) => s !== symbol).slice(0, 3).map((s) => (
          <div key={s} className="panel p-2"><CryptoChart symbol={s} interval="1h" height={220} /></div>
        ))}
      </div>
    </main>
  );
}
