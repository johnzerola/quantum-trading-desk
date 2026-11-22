import { useEffect, useRef, useState } from 'react';
import { usePrefs } from '@/components/PrefsProvider';
import { type useAgents } from '@/lib/backend';
import { subscribeLive, type LiveState } from '@/lib/live-prices';
import { botExit, botSignal, DEFAULT_BOT } from '@/lib/paper-bot';
import { fetchKlines } from '@/lib/market';

/** One browser executor, no server, no exchange orders, no artificial results. */
export function usePaperBot(engine: ReturnType<typeof useAgents>) {
  const { symbol } = usePrefs();
  const [enabled, setEnabled] = useState(false);
  const [settings, setSettings] = useState(DEFAULT_BOT);
  const [message, setMessage] = useState('Pausado · somente saldo virtual');
  const [busy, setBusy] = useState(false);
  const current = useRef({ engine, symbol, settings, enabled });
  current.current = { engine, symbol, settings, enabled };
  const live = useRef<LiveState>({ prices: {}, live: false, updatedAt: null });
  const working = useRef(false);
  const lastEntry = useRef(0);
  const lastCheck = useRef(0);
  const generation = useRef(0);

  const enter = async (side: 'LONG' | 'SHORT', automatic = false) => {
    if (working.current) return;
    const c = current.current;
    if (!c.engine.hydrated) return;
    const quote = live.current.prices[c.symbol];
    if (!live.current.live || !quote || Date.now() - quote.at > 15_000) { setMessage('Aguardando preço ao vivo atualizado'); return; }
    working.current = true; setBusy(true);
    const token = generation.current;
    try {
      const marks = Object.fromEntries(Object.values(live.current.prices).map(p => [p.symbol, p.price]));
      await c.engine.openVirtual(c.symbol, side, c.settings, marks, () => token === generation.current && c.symbol === current.current.symbol && (!automatic || current.current.enabled));
      if (token === generation.current) { lastEntry.current = Date.now(); setMessage(`Posição virtual ${side} · ${c.symbol}`); }
    } catch (e) { setMessage(e instanceof Error ? e.message : 'Falha na entrada virtual'); }
    finally { working.current = false; setBusy(false); }
  };
  const enterRef = useRef(enter); enterRef.current = enter;

  useEffect(() => subscribeLive(s => {
    live.current = s;
    const c = current.current;
    const now = Date.now();
    if (!c.enabled || working.current || now - lastCheck.current < 1000) return;
    lastCheck.current = now;
    const op = c.engine.operations.find(o => o.paperBot && o.status === 'open');
    const q = op ? s.prices[op.symbol] : undefined;
    if (!op || !q || !s.live || now - q.at > 15_000) return;
    const reason = botExit(op, q.price, now);
    if (!reason) return;
    working.current = true; setBusy(true);
    c.engine.closeOperation(op.id, q.price, reason)
      .then(() => { lastEntry.current = Date.now(); setMessage(`${reason} · posição virtual encerrada`); })
      .catch((e: unknown) => setMessage(e instanceof Error ? e.message : 'Falha na saída; posição mantida'))
      .finally(() => { working.current = false; setBusy(false); });
  }), []);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let analyzing = false;
    const analyze = async () => {
      const c = current.current;
      if (cancelled || analyzing || working.current || document.hidden || c.engine.operations.some(o => o.paperBot && o.status === 'open') || Date.now() - lastEntry.current < 60_000) return;
      if (c.engine.limits.killSwitch) { setMessage('Trava de emergência · entradas bloqueadas'); return; }
      analyzing = true;
      try {
        const candles = await fetchKlines(c.symbol, '1m', 30);
        if (cancelled || !current.current.enabled || c.symbol !== current.current.symbol) return;
        const side = botSignal(candles, Date.now());
        if (side) await enterRef.current(side, true);
        else setMessage('Analisando médias 5/20 · aguardando sinal');
      } catch { if (!cancelled) setMessage('Candles indisponíveis · nenhuma entrada'); }
      finally { analyzing = false; }
    };
    void analyze();
    const timer = setInterval(() => void analyze(), 60_000);
    return () => { cancelled = true; clearInterval(timer); };
  }, [enabled, symbol]);

  const position = engine.operations.find(o => o.paperBot && o.status === 'open');
  const status = !position && message.startsWith('Posição virtual') ? 'Posição encerrada · saldo e resultado atualizados' : message;
  return { enabled, settings, setSettings, message: status, busy, enter: (side: 'LONG' | 'SHORT') => enter(side), setEnabled: (v: boolean) => {
    generation.current++;
    current.current.enabled = v;
    setEnabled(v);
    setMessage(v ? 'Analisando mercado · saldo virtual' : 'Pausado · posições mantidas para fechamento manual');
  } };
}