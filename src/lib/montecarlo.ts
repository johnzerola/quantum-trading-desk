import type { Candle } from "./market";

function randn() {
  let u = 0, v = 0;
  while (!u) u = Math.random();
  while (!v) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export function estimateParams(candles: Candle[]) {
  if (candles.length < 2 || candles.some(c => !Number.isFinite(c.close) || c.close <= 0)) throw new Error("Histórico de preços insuficiente ou inválido");
  const rets: number[] = [];
  for (let i = 1; i < candles.length; i++) rets.push(Math.log(candles[i].close / candles[i - 1].close));
  const mu = rets.reduce((a, b) => a + b, 0) / rets.length;
  const sigma = Math.sqrt(rets.reduce((a, b) => a + (b - mu) ** 2, 0) / rets.length);
  return { mu, sigma, last: candles[candles.length - 1].close };
}

/** Simula um lote de caminhos GBM. */
export function simulateBatch(last: number, mu: number, sigma: number, steps: number, n: number) {
  const paths: number[][] = [];
  for (let p = 0; p < n; p++) {
    const path = [last];
    let price = last;
    for (let s = 0; s < steps; s++) {
      price *= Math.exp(mu - 0.5 * sigma * sigma + sigma * randn());
      path.push(price);
    }
    paths.push(path);
  }
  return paths;
}

export function summarize(finals: number[], last: number) {
  const sorted = [...finals].sort((a, b) => a - b);
  const q = (p: number) => sorted[Math.floor(p * (sorted.length - 1))];
  const up = finals.filter((f) => f > last).length / finals.length;
  return {
    probUp: up,
    p5: q(0.05), p50: q(0.5), p95: q(0.95),
    var95: (last - q(0.05)) / last,
    expected: finals.reduce((a, b) => a + b, 0) / finals.length,
  };
}
