import {test,expect} from 'bun:test';
import {translateTradeAI} from '../src/lib/tradeai-contract';
import {netPnlOf} from '../src/lib/trading';
const base={mode:'PAPER_ONLY',cash:10000,equity:10000,positions:[],trades:[],config:{}};
test('USD remains USD and backend owns simulated lots',()=>{
 const s=translateTradeAI({...base,positions:[{lot_id:'a',asset:'BTC/USD',quantity:.01,entry_price:100,cost:1.01,at:'2026-11-22T10:00:00Z'}]});
 expect(s.account.currency).toBe('USD');expect(s.operations[0].executionOwner).toBe('backend');expect(s.operations[0].simulated).toBe(true);
 expect(s.operations[0].symbol).toBe('BTC/USD');
});
test('closed PnL reconciles without duplicate fees',()=>{
 const t={id:'a',asset:'BTC/USD',quantity:.01,entry_cost:20,exit_proceeds:19.94,pnl:-.06,entry_at:'2026-11-22T10:00:00Z',at:'2026-11-22T10:01:00Z'};
 const a=translateTradeAI({...base,trades:[t]});expect(netPnlOf(a.operations[0])).toBeCloseTo(-.06);
 expect(a.account.realized).toBe(-.06);expect(translateTradeAI({...base,trades:[t]}).operations[0].id).toBe(a.operations[0].id);
});
test('invalid financial state and live mode are rejected',()=>{
 expect(()=>translateTradeAI({...base,mode:'LIVE'})).toThrow();expect(()=>translateTradeAI({...base,cash:NaN})).toThrow();
 expect(()=>translateTradeAI({...base,positions:[{lot_id:'a',asset:'BTC/USD',quantity:0,entry_price:1,cost:1,at:''}]})).toThrow();
});
