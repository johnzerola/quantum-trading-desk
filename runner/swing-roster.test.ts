import {test,expect} from 'bun:test';
import {OPERATOR_PROFILES,operatorRoster} from '../src/lib/operator-profiles';
test('thirty unique seats keep fifteen additional reserves disconnected from execution',()=>{
 expect(OPERATOR_PROFILES.length).toBe(30);expect(new Set(OPERATOR_PROFILES.map(p=>p.seat)).size).toBe(30);
 const roster=operatorRoster({slots:[]},[],{}, {},[]);const reserves=roster.filter(p=>p.binding.startsWith('swing-reserve:'));
 expect(reserves.length).toBe(15);expect(reserves.every(p=>p.status==='RESERVE')).toBe(true);
 expect(reserves.every(p=>!p.binding.startsWith('quantlab-')&&!p.binding.startsWith('pilot:'))).toBe(true);
});
