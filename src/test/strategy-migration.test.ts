import { describe, expect, it } from 'vitest';
import { DEFAULT_STRATEGY } from '@/lib/strategies';
import { migrationSql, strategyFromRow, strategyToRow } from '@/lib/strategy-migration';

describe('strategy migration', () => {
  it('keeps stop, target and time through a DB round trip', () => {
    const back = strategyFromRow(strategyToRow({ ...DEFAULT_STRATEGY, stopLossPct: 0.8, takeProfitPct: 2, maxMinutes: 30 }));
    expect(back?.stopLossPct).toBe(0.8); expect(back?.takeProfitPct).toBe(2); expect(back?.maxMinutes).toBe(30);
  });
  it('rejects invalid rows', () => {
    expect(strategyFromRow({ ...strategyToRow(DEFAULT_STRATEGY), stop_loss_pct: 50 })).toBeNull();
  });
  it('exports only manual strategies and their assignments', () => {
    const sql = migrationSql([DEFAULT_STRATEGY, { ...DEFAULT_STRATEGY, id: 'ai-1', origin: 'ai' }], { exec: 'default-sma', quant: 'ai-1' });
    expect(sql).toContain("'default-sma'"); expect(sql).not.toContain("'ai-1'"); expect(sql).toContain("('exec', 'default-sma')");
  });
});
