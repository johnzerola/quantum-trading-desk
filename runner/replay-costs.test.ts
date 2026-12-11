import {test,expect} from 'bun:test';
import {replayExitLevels} from '../src/lib/replay-costs';
import {netPnlOf,openPaper,closePaper,DEFAULT_LIMITS} from '../src/lib/trading';
test('replay net barriers agree with production paper accounting in both directions and cost stresses',()=>{
 for(const side of ['LONG','SHORT'] as const)for(const mult of [1,2,3]){
  const op:any={side,status:'open',...openPaper(100,side,20,{...DEFAULT_LIMITS,feePct:.1*mult,slippagePct:.05*mult})};
  const {stop,target}=replayExitLevels(op.entry,side,1,2,.1*mult,.05*mult);
  for(const [raw,want] of [[stop,-.2],[target,.4]])expect(netPnlOf({...op,...closePaper(op,raw),status:'closed'})).toBeCloseTo(want,10);
 }
});
