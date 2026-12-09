/** Account authority: transactional SQLite, immutable financial events, verified checkpoints. */
import {Database} from 'bun:sqlite';
import {mkdirSync,existsSync,readFileSync,openSync,writeFileSync,fsyncSync,closeSync,renameSync,readdirSync,unlinkSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {createHash} from 'node:crypto';
import {validateSavedState} from './safety';
const hash=(s:string)=>createHash('sha256').update(s).digest('hex');
type Envelope={sequence:number;at:number;sha256:string;payload:string};
const financial=(o:any)=>JSON.stringify(Object.fromEntries(['id','agentId','symbol','side','status','entry','exit','quantity','feeIn','feeOut','openedAt','closedAt','strategyId'].map(k=>[k,o[k]??null])));
export class DurableStore {
 readonly database:Database;readonly path:string;private checkpointAt=0;
 constructor(readonly legacyPath:string){
  mkdirSync(dirname(legacyPath),{recursive:true});this.path=legacyPath+'.sqlite';
  this.database=new Database(this.path,{create:true,strict:true});
  this.database.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=5000;');
  const check=this.database.query('PRAGMA quick_check').get() as any;
  if(!check||Object.values(check)[0]!=='ok')throw Error('SQLite integrity check failed; manual recovery required');
  this.database.exec('CREATE TABLE IF NOT EXISTS snapshots(sequence INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, sha256 TEXT NOT NULL, payload TEXT NOT NULL); CREATE TABLE IF NOT EXISTS operation_events(op_id TEXT NOT NULL,status TEXT NOT NULL,financial_sha TEXT NOT NULL,payload TEXT NOT NULL,PRIMARY KEY(op_id,status)); CREATE TABLE IF NOT EXISTS recovery_metadata(id INTEGER PRIMARY KEY CHECK(id=1),payload TEXT NOT NULL);');
 }
 load():unknown|null{
  const row=this.database.query('SELECT sequence,at,sha256,payload FROM snapshots ORDER BY sequence DESC LIMIT 1').get() as Envelope|null;
  if(row){if(hash(row.payload)!==row.sha256)throw Error('Latest state checksum mismatch; refusing silent rollback');return validateSavedState(JSON.parse(row.payload))}
  if(!existsSync(this.legacyPath))return null;
  const text=readFileSync(this.legacyPath,'utf8');const data=validateSavedState(JSON.parse(text));
  this.save(JSON.stringify(data));return data;
 }
 save(payload:string){
  const data=validateSavedState(JSON.parse(payload)) as any;
  const ids=new Set(data.operations.map((o:any)=>o.id));
  if(ids.size!==data.operations.length)throw Error('Duplicate operation IDs');
  const commit=this.database.transaction(()=>{
   const recovery=JSON.stringify(data.recovery??null);
   const oldRecovery=this.database.query('SELECT payload FROM recovery_metadata WHERE id=1').get() as {payload:string}|null;
   if(oldRecovery&&oldRecovery.payload!==recovery)throw Error('Cannot change or remove recovery reconciliation');
   this.database.query('INSERT OR IGNORE INTO recovery_metadata(id,payload) VALUES(1,?)').run(recovery);
   const existing=this.database.query('SELECT DISTINCT op_id FROM operation_events').all() as {op_id:string}[];
   if(existing.some(o=>!ids.has(o.op_id)))throw Error('Refusing loss of recorded operations');
   for(const op of data.operations){
    if(typeof op.id!=='string'||!['open','closed'].includes(op.status))throw Error('Invalid operation event');
    const sha=hash(financial(op));
    const old=this.database.query('SELECT financial_sha FROM operation_events WHERE op_id=? AND status=?').get(op.id,op.status) as {financial_sha:string}|null;
    if(old&&old.financial_sha!==sha)throw Error('Refusing modification of recorded financial history');
    if(op.status==='open'&&this.database.query("SELECT 1 FROM operation_events WHERE op_id=? AND status='closed'").get(op.id))throw Error('Cannot reopen closed operation');
    this.database.query('INSERT OR IGNORE INTO operation_events(op_id,status,financial_sha,payload) VALUES(?,?,?,?)').run(op.id,op.status,sha,JSON.stringify(op));
   }
   const at=Date.now(),sha256=hash(payload);
   const result=this.database.query('INSERT INTO snapshots(at,sha256,payload) VALUES(?,?,?)').run(at,sha256,payload);
   const sequence=Number(result.lastInsertRowid);
   this.database.query('DELETE FROM snapshots WHERE sequence < ?').run(sequence-19);
   return {sequence,at,sha256,payload};
  });
  const row=commit();
  const stored=this.database.query('SELECT payload,sha256 FROM snapshots WHERE sequence=?').get(row.sequence) as Envelope;
  if(!stored||hash(stored.payload)!==row.sha256)throw Error('Post-commit verification failed');
  if(Date.now()-this.checkpointAt>=3600_000){this.checkpoint(row);this.checkpointAt=Date.now()}
  return row.sequence;
 }
 private checkpoint(row:Envelope){
  const dir=join(dirname(this.legacyPath),'checkpoints');mkdirSync(dir,{recursive:true});
  const name=`checkpoint-${String(row.at).padStart(13,'0')}-${row.sequence}.json`,path=join(dir,name),temp=path+'.tmp';
  const body=JSON.stringify({format:'paper.checkpoint.v1',...row});
  const fd=openSync(temp,'wx');try{writeFileSync(fd,body,'utf8');fsyncSync(fd)}finally{closeSync(fd)}
  const parsed=JSON.parse(readFileSync(temp,'utf8')) as Envelope;
  if(hash(parsed.payload)!==parsed.sha256)throw Error('Checkpoint checksum mismatch');
  renameSync(temp,path);
  // Retain checkpoints indefinitely; storage guard pauses entries before low space.
  // Rolling working snapshots are not history: immutable operation_events remain.
 }
 close(){this.database.close()}
}
