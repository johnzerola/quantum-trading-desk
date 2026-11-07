// Browser/server-safe keyword sentiment for headlines (PT-BR + EN). Descriptive only, not a trade signal.
// Handles compound expressions ("selo de compra"), loss verbs ("perde selo de compra") and negations ("não sobe").
export type Sentiment = "positivo" | "negativo" | "neutro";

const POS = ["alta", "sobe", "subiu", "dispara", "disparou", "recorde", "ganho", "ganhos", "valoriza", "otimismo", "aprova", "aprovado", "acumula", "rali", "lucro",
  "surge", "soar", "rally", "gain", "gains", "record", "bullish", "approve", "approved", "inflow", "inflows", "adoption", "rebound", "jump", "jumps", "rise", "rises", "high"];
const NEG = ["queda", "cai", "caiu", "despenca", "despencou", "perda", "perdas", "prejuízo", "hack", "hacker", "golpe", "fraude", "proíbe", "multa", "sanção", "sanções", "colapso", "crise", "pessimismo", "baixa", "perde", "rebaixa", "cauteloso", "liquidação",
  "drop", "drops", "fall", "falls", "plunge", "crash", "bearish", "loss", "losses", "lawsuit", "ban", "fine", "sanctions", "exploit", "breach", "outflow", "outflows", "stole", "bleed", "sell-off", "selloff"];

/** Multi-word expressions, matched before single words (longest first). */
const PHRASES: Array<[string[], number]> = ([
  ["selo de compra", 1], ["recomendação de compra", 1], ["recomendacao de compra", 1], ["indicação de compra", 1],
  ["eleva para compra", 1], ["eleva recomendação", 1], ["preço-alvo maior", 1], ["buy rating", 1], ["upgrade to buy", 1],
  ["selo de venda", -1], ["recomendação de venda", -1], ["indicação de venda", -1], ["rebaixa para venda", -1],
  ["corta recomendação", -1], ["sell rating", -1], ["downgrade to sell", -1], ["all-time high", 1], ["máxima histórica", 1],
] as Array<[string, number]>).map(([p, s]) => [p.split(" "), s] as [string[], number]).sort((a, b) => b[0].length - a[0].length);

/** Verbs that invert the polarity of the following positive/negative expression and are not counted themselves. */
const LOSS_VERBS = ["perde", "perdeu", "perdem", "retira", "retirou", "corta", "cortou", "remove", "removeu", "loses", "lost", "drops", "cuts"];
const NEGATORS = ["não", "nao", "nem", "sem", "nunca", "jamais", "not", "no", "never", "without", "fails", "falha"];
const WINDOW = 3; // tokens after a negator/loss verb that it affects

const words = (t: string) => t.toLowerCase().normalize("NFC").split(/[^\p{L}\p{N}-]+/u).filter(Boolean);

export function scoreSentiment(text: string): { sentiment: Sentiment; score: number } {
  const toks = words(text);
  let score = 0;
  let flipUntil = -1;   // negation window end index
  let lossUntil = -1;   // loss-verb window end index
  for (let i = 0; i < toks.length; ) {
    const w = toks[i];
    let value = 0, len = 1;
    const phrase = PHRASES.find(([p]) => p.every((x, k) => toks[i + k] === x));
    if (phrase) { value = phrase[1]; len = phrase[0].length; }
    else if (NEGATORS.includes(w)) { flipUntil = i + WINDOW; i++; continue; }
    else if (LOSS_VERBS.includes(w)) {
      // Loss verb followed by a polar expression -> invert it; otherwise count as a plain negative word.
      const ahead = toks.slice(i + 1, i + 1 + WINDOW);
      const hasPolar = ahead.some((t, k) => POS.includes(t) || NEG.includes(t) || PHRASES.some(([p]) => p.every((x, j) => toks[i + 1 + k + j] === x)));
      if (hasPolar) { lossUntil = i + WINDOW; i++; continue; }
      value = NEG.includes(w) ? -1 : 0;
    }
    else if (POS.includes(w)) value = 1;
    else if (NEG.includes(w)) value = -1;
    if (value !== 0) {
      if (i <= lossUntil) { value = -value; lossUntil = -1; }
      if (i <= flipUntil) { value = -value; flipUntil = -1; }
      score += value;
    }
    i += len;
  }
  return { sentiment: score > 0 ? "positivo" : score < 0 ? "negativo" : "neutro", score };
}

/** Which agent consumes a headline (local rule while no agent backend is connected). */
export function agentForNews(category: "Cripto" | "Mercado" | "Análise"): "news" | "web" {
  return category === "Cripto" ? "news" : "web";
}
