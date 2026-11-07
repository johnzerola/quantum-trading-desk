import { beforeEach, describe, expect, it } from 'vitest';
import { act, render, screen, cleanup } from '@testing-library/react';
import { PrefsProvider, usePrefs } from '@/components/PrefsProvider';
import { SYMBOLS, fmt } from '@/lib/market';

function Probe() {
  const p = usePrefs();
  return <><output data-testid="state">{p.symbol}:{p.quality}</output><button onClick={() => p.setSymbol('SOLUSDT')}>SOL</button></>;
}
describe('Tracked market asset', () => {
  beforeEach(() => { cleanup(); localStorage.clear(); });
  it('shares and restores the selected crypto while keeping Equilibrado as the opening default', () => {
    localStorage.setItem('prefs', JSON.stringify({ quality: 'eco', symbol: 'ETHUSDT' }));
    const view = render(<PrefsProvider><Probe /></PrefsProvider>);
    expect(screen.getByTestId('state').textContent).toBe('ETHUSDT:balanced');
    act(() => screen.getByRole('button', { name: 'SOL' }).click());
    expect(screen.getByTestId('state').textContent).toBe('SOLUSDT:balanced');
    view.unmount();
    render(<PrefsProvider><Probe /></PrefsProvider>);
    expect(screen.getByTestId('state').textContent).toBe('SOLUSDT:balanced');
  });
  it('includes the requested BTC, ETH, BNB, XRP, DOGE and SOL assets', () => {
    for (const symbol of ['BTCUSDT','ETHUSDT','BNBUSDT','XRPUSDT','DOGEUSDT','SOLUSDT']) expect(SYMBOLS).toContain(symbol);
  });
  it('does not display a small nonzero crypto price as zero', () => {
    expect(fmt(0.00000321)).toBe('0.00000321');
  });
});