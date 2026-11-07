// Browser/server-safe keyword sentiment for headlines (PT-BR + EN). Descriptive only, not a trade signal.
export type Sentiment = "positivo" | "negativo" | "neutro";

const POS = ["alta", "sobe", "subiu", "dispara", "disparou", "recorde", "ganho", "ganhos", "valoriza", "otimismo", "aprova", "aprovado", "acumula", "rali", "lucro",
  "surge", "soar", "rally", "gain", "gains", "record", "bullish", "approve", "approved", "inflow", "inflows", "adoption", "rebound", "jump", "jumps", "rise", "rises", "high"];
const NEG = ["queda", "cai", "caiu", "despenca", "despencou", "perda", "perdas", "prejuízo", "hack", "hacker", "golpe", "fraude", "proíbe", "multa", "sanção", "sanções", "colapso", "crise", "pessimismo", "baixa", "perde", "rebaixa", "cauteloso", "liquidação",
  "drop", "drops", "fall", "falls", "plunge", "crash", "bearish", "loss", "losses", "lawsuit", "ban", "fine", "sanctions", "exploit", "breach", "outflow", "outflows", "stole", "bleed", "sell-off", "selloff"];

const words = (t: string) => t.toLowerCase().normalize("NFC").split(/[^\p{L}\p{N}-]+/u);

export function scoreSentiment(text: string): { sentiment: Sentiment; score: number } {
  let score = 0;
  for (const w of words(text)) { if (POS.includes(w)) score++; else if (NEG.includes(w)) score--; }
  return { sentiment: score > 0 ? "positivo" : score < 0 ? "negativo" : "neutro", score };
}

/** Which agent consumes a headline (local rule while no agent backend is connected). */
export function agentForNews(category: "Cripto" | "Mercado" | "Análise"): "news" | "web" {
  return category === "Cripto" ? "news" : "web";
}
