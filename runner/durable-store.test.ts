import {test,expect} from 'bun:test';
import {mkdtempSync,writeFileSync,readdirSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join} from 'node:path';
import {DurableStore} from './durable-store';
const base=(ops:unknown[]=[])=>({operations:ops,strategies:[],limits:{},automation:false});
test('transactions survive reopen; incomplete legacy writes cannot replace valid SQLite',()=>{
 const path=join(mkdtempSync(join(tmpdir(),'paper-durable-')),'state.json');
 writeFileSync(path,JSON.stringify(base()));let store=new DurableStore(path);expect(store.load()).toEqual(base());
 store.save(JSON.stringify({...base(),automation:true}));store.close();writeFileSync(path,'\0'.repeat(100));
 store=new DurableStore(path);expect((store.load() as any).automation).toBe(true);
 expect(readdirSync(join(path,'..','checkpoints')).length).toBeGreaterThan(0);store.close();
});
test('financial history cannot disappear, change or reopen; failed transaction keeps previous snapshot',()=>{
 const path=join(mkdtempSync(join(tmpdir(),'paper-durable-')),'state.json'),store=new DurableStore(path);
 const op={id:'one',agentId:'pilot',symbol:'BTCUSDT',status:'closed',side:'LONG',entry:100,exit:101,quantity:1};
 store.save(JSON.stringify(base([op])));
 expect(()=>store.save(JSON.stringify(base()))).toThrow();
 expect(()=>store.save(JSON.stringify(base([{...op,exit:200}])))).toThrow();
 expect(()=>store.save(JSON.stringify(base([{...op,status:'open'}])))).toThrow();
 expect((store.load() as any).operations[0].exit).toBe(101);store.close();
});
test('latest checksum corruption fails closed instead of silently restoring an older balance',()=>{
 const store=new DurableStore(join(mkdtempSync(join(tmpdir(),'paper-durable-')),'state.json'));
 store.save(JSON.stringify(base()));store.save(JSON.stringify({...base(),automation:true}));
 store.database.query('UPDATE snapshots SET payload=? WHERE sequence=(SELECT MAX(sequence) FROM snapshots)').run('{}');
 expect(()=>store.load()).toThrow('checksum');store.close();
});
test('invalid legacy file never becomes a fresh empty wallet',()=>{
 const path=join(mkdtempSync(join(tmpdir(),'paper-durable-')),'state.json');writeFileSync(path,'\0\0');const store=new DurableStore(path);
 expect(()=>store.load()).toThrow();store.close();
});
test('process termination during an uncommitted write preserves the last verified state',async()=>{
 const path=join(mkdtempSync(join(tmpdir(),'paper-crash-')),'state.json');let store=new DurableStore(path);
 store.save(JSON.stringify({...base(),automation:true}));store.close();
 const script=`import {Database} from 'bun:sqlite';const db=new Database(process.env.TEST_DB);db.exec('BEGIN IMMEDIATE');db.query('UPDATE snapshots SET payload=?').run('{}');console.log('ready');setInterval(()=>{},1000);`;
 const child=Bun.spawn([process.execPath,'-e',script],{env:{...process.env,TEST_DB:path+'.sqlite'},stdout:'pipe',stderr:'pipe'});
 const reader=child.stdout.getReader();const first=await reader.read();
 expect(new TextDecoder().decode(first.value)).toContain('ready');child.kill();await child.exited;
 store=new DurableStore(path);expect((store.load() as any).automation).toBe(true);store.close();
});
test('recovery balance adjustment cannot be erased or altered',()=>{
 const store=new DurableStore(join(mkdtempSync(join(tmpdir(),'paper-reconcile-')),'state.json'));
 store.save(JSON.stringify({...base(),recovery:{netAdjustmentUsd:-1.07}}));
 expect(()=>store.save(JSON.stringify(base()))).toThrow('recovery');store.close();
});
