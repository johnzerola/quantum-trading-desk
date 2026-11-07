// Browser-safe asset tagging shared by news and community feeds.
export const COIN_PATTERNS: [string, RegExp][] = [
  ["BTC", /\b(bitcoin|btc)\b/i], ["ETH", /\b(ethereum|ether|eth)\b/i], ["SOL", /\b(solana|sol)\b/i],
  ["XRP", /\b(xrp|ripple)\b/i], ["BNB", /\b(bnb|binance coin)\b/i], ["DOGE", /\b(dogecoin|doge)\b/i],
  ["IBOV", /\b(ibovespa|ibov|b3)\b/i], ["USD", /\b(dólar|dolar|dollar)\b/i],
];
export const tagCoins = (text: string) => COIN_PATTERNS.filter(([, r]) => r.test(text)).map(([c]) => c);
export const matchesFilters = (text: string, coins: string[], coin: string, q: string) => {
  const term = q.trim().toLowerCase();
  return (coin === "Todas" || coins.includes(coin)) && (!term || text.toLowerCase().includes(term));
};
