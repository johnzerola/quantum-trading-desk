import {test,expect} from 'bun:test';
import {validateRunnerSnapshot,runnerRoster} from '../src/lib/runner-snapshot';
const now=1800000000000;
const base=()=>({schemaVersion:1,mode:'PAPER_ONLY',at:now,cycleAt:now,account:{start:10000,equity:9978,cash:9978,realized:-22,realizedGross:-18,unrealized:0,reserved:0,fees:4,recoveryAdjustmentUsd:-1},operations:[],agents:[],events:[],activeIds:[],retiredIds:[],marks:{},limits:{}});
test('UI preserves authoritative recovery balance and rejects stale or invalid snapshots',()=>{
 expect(validateRunnerSnapshot(base(),now).account.equity).toBe(9978);
 for(const change of [{at:now-31000},{cycleAt:now-120001},{mode:'LIVE'},{account:{...base().account,equity:NaN}},{activeIds:Array(6).fill('x')}])expect(()=>validateRunnerSnapshot({...base(),...change},now)).toThrow();
});
test('UI rejects unowned, duplicated and malformed remote operations',()=>{
 const op={id:'1',agentId:'q',symbol:'BTCUSDT',side:'SHORT',status:'closed',simulated:true,executionOwner:'backend',entry:100,exit:90,quantity:1,feeIn:.1,feeOut:.1};
 expect(validateRunnerSnapshot({...base(),operations:[op]},now).operations[0].side).toBe('SHORT');
 for(const operations of [[op,op],[{...op,executionOwner:'browser'}],[{...op,exit:NaN}]])expect(()=>validateRunnerSnapshot({...base(),operations},now)).toThrow();
});
test('roster distinguishes selected waiters, open positions, reserves and retirees',()=>{
 const ids=['quantlab-BTCUSDT-bollinger_meanrev','pilot-v2-breakout-g2','old'];const agents=runnerRoster(ids,[],[ids[0]],['old'],{[ids[0]]:{reason:'Sem sinal'}},[]);
 expect(agents[0].name).toContain('Bollinger');expect(agents[0].status).toBe('analyzing');expect(agents[0].task).toBe('Sem sinal');expect(agents[1].role).toContain('Reserva');expect(agents[2].role).toContain('Retirado');
});
