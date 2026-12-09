import {test,expect} from 'bun:test';
import {mkdtempSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join} from 'node:path';
import {initializeDemo} from './initialize-demo';
test('explicit new demo initializes paused and refuses an existing ledger',()=>{
 const p=join(mkdtempSync(join(tmpdir(),'demo-seed-')),'state.json');expect(initializeDemo(p).automation).toBe(false);
 const original=readFileSync(p+'.sqlite');expect(()=>initializeDemo(p)).toThrow('already exists');expect(readFileSync(p+'.sqlite')).toEqual(original);
});
