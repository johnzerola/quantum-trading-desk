import {test,expect} from 'bun:test';
import {OPERATOR_PROFILES,operatorRoster,operatorName} from '../src/lib/operator-profiles';
test('fifteen distinct seats and names with stable bindings across generations',()=>{
 expect(OPERATOR_PROFILES).toHaveLength(15);expect(new Set(OPERATOR_PROFILES.map(p=>p.binding)).size).toBe(15);expect(new Set(OPERATOR_PROFILES.map(p=>p.name)).size).toBe(15);
 expect(operatorName('pilot-v2-trend-short-g7')).toBe('Boreal');
});
test('selection, retired status and open positions reflect runtime, never fictional trading',()=>{
 const f={slots:[{role:'trend-long',agentId:'pilot-v2-trend-long-g2'}]};
 const roster=operatorRoster(f,['pilot-v2-trend-long-g2'],{}, {},[]);
 expect(roster[0].status).toBe('SELECTED_WAITING_SIGNAL');expect(roster.filter(r=>r.status==='POSITION_OPEN')).toHaveLength(0);
 expect(operatorRoster(f,[],{}, {},[{agentId:'pilot-v2-trend-long-g2',status:'open'}])[0].status).toBe('POSITION_OPEN');
 expect(operatorRoster(f,[],{'pilot-v2-trend-long-g2':{}},{},[])[0].status).toBe('RETIRED');
});
