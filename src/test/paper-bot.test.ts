import { describe, expect, it } from 'vitest';
import { botExit, botSignal, DEFAULT_BOT, validBot } from '@/lib/paper-bot';
import { checkOrder, DEFAULT_LIMITS, openPaper, closePaper, netPnlOf, paperAccount, scoreAgents } from '@/lib/trading';
import type { Operation } from '@/lib/agents';

const now = 1_800_000_000_000;
const position = (extra: Partial<Operation> = {}): Operation => ({ id: 'bot', agentId: 'exec', symbol: 'BTCUSDT', side: 'LONG', simulated: true, paperBot: true, status: 'open', openedAt: now, entry: 100, quantity: 1, takeProfitPct: 1, stopLossPct: 0.5, maxHoldMs: 300_000, ...extra });
describe('virtual executor', () => {
  it('takes a 1% net gain', () => expect(botExit(position(), 101, now)).toBe('Meta de ganho'));
  it('stops a 0.5% net loss', () => expect(botExit(position(), 99.5, now)).toBe('Stop de perda'));
  it('closes after 5 minutes', () => expect(botExit(position(), 100, now + 300_000)).toBe('Tempo máximo'));
  it('never closes a real position', () => expect(botExit(position({ simulated: false }), 90, now)).toBeNull());
  it('honours stop and target on a manual agent position with automation paused', () => {
    expect(botExit(position({ paperBot: false }), 99.5, now)).toBe('Stop de perda');
    expect(botExit(position({ paperBot: false }), 101, now)).toBe('Meta de ganho');
  });
  it('does not apply default exits to unrelated manual operations', () => {
    const manual = position({ paperBot: false });
    delete manual.stopLossPct; delete manual.takeProfitPct; delete manual.maxHoldMs;
    expect(botExit(manual, 80, now)).toBeNull();
  });
  it('SHORT gains when price falls', () => expect(botExit(position({ side: 'SHORT' }), 99, now)).toBe('Meta de ganho'));
  it('invalid prices do not close', () => expect(botExit(position(), NaN, now)).toBeNull());
  it('rejects nonfinite settings', () => expect(validBot({ ...DEFAULT_BOT, notional: Infinity })).toBe(false));
  it('does not signal on stale candles', () => expect(botSignal(Array.from({ length: 30 }, (_, i) => ({ time: now / 1000 - 10_000 + i * 60, open: 100, high: 130, low: 100, close: 100 + i, volume: 1 })), now)).toBeNull());
  it('ignores unfinished candle in trend signal', () => {
    const candles = Array.from({ length: 20 }, (_, i) => ({ time: now / 1000 - (20 - i) * 60, open: 100, high: 130, low: 100, close: 100 + i, volume: 1 }));
    expect(botSignal([...candles, { time: now / 1000, open: 1, high: 1, low: 1, close: 1, volume: 1 }], now)).toBe('LONG');
  });
  it('keeps costs, cash and scoreboard consistent through an actual virtual fill', () => {
    const opened = position({ ...openPaper(100, 'LONG', 100, DEFAULT_LIMITS) });
    const closed = { ...opened, ...closePaper(opened, 102), status: 'closed' as const, closedAt: now + 1000 };
    const net = netPnlOf(closed);
    expect(net).toBeCloseTo(1.696201899);
    expect(paperAccount([closed], {}).cash).toBeCloseTo(10001.696201899);
    expect(scoreAgents([closed], {})[0]?.realized).toBe(net);
  });
  it('turns 100 USDT into 120 USDT after a 20% rise before costs', () => {
    const free = { feePct: 0, slippagePct: 0 };
    const opened = position({ ...openPaper(100, 'LONG', 100, free) });
    const closed = { ...opened, ...closePaper(opened, 120), status: 'closed' as const, closedAt: now + 1000 };
    expect(netPnlOf(closed)).toBeCloseTo(20);
    expect(paperAccount([closed], {}, 100).cash).toBeCloseTo(120);

    const withCosts = position({ ...openPaper(100, 'LONG', 100, DEFAULT_LIMITS) });
    const closedWithCosts = { ...withCosts, ...closePaper(withCosts, 120), status: 'closed' as const };
    expect(netPnlOf(closedWithCosts)).toBeGreaterThan(19);
    expect(netPnlOf(closedWithCosts)).toBeLessThan(20);
  });
  it('kill switch blocks virtual entries', () => expect(checkOrder({ notionalUsd: 100, dailyPnlUsd: 0, limits: { ...DEFAULT_LIMITS, killSwitch: true } }).ok).toBe(false));
  it('invalid stored risk limits cannot bypass checks', () => expect(checkOrder({ notionalUsd: 100, dailyPnlUsd: 0, limits: { ...DEFAULT_LIMITS, maxDailyLossUsd: NaN } }).ok).toBe(false));
  it('nonfinite capital cannot bypass checks', () => expect(checkOrder({ notionalUsd: Infinity, dailyPnlUsd: 0, limits: DEFAULT_LIMITS }).ok).toBe(false));
});
import { shouldReenter as reenter } from '@/lib/paper-bot';
describe('continuous mode', () => {
  it('re-enters 1 minute after closing, win or loss', () => { expect(reenter(0, 60_000)).toBe(true); });
  it('waits during the first minute after closing', () => { expect(reenter(1_000, 50_000)).toBe(false); });
});
