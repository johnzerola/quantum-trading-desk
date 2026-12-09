import {Database} from 'bun:sqlite';
import {createHash} from 'node:crypto';
export class DurableAudit{
 private db:Database;
 constructor(path:string){this.db=new Database(path,{create:true});this.db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; CREATE TABLE IF NOT EXISTS events(sequence INTEGER PRIMARY KEY AUTOINCREMENT,at INTEGER NOT NULL,kind TEXT NOT NULL,payload TEXT NOT NULL,previousHash TEXT NOT NULL,hash TEXT NOT NULL);');const check=this.db.query('PRAGMA quick_check').get() as any;if(Object.values(check)[0]!=='ok')throw Error('Audit integrity check failed')}
 append(kind:string,payload:unknown,at=Date.now()){
  return this.db.transaction(()=>{const previous=(this.db.query('SELECT hash FROM events ORDER BY sequence DESC LIMIT 1').get() as {hash:string}|null)?.hash??'GENESIS';const text=JSON.stringify(payload);const hash=createHash('sha256').update(JSON.stringify([at,kind,text,previous])).digest('hex');this.db.query('INSERT INTO events(at,kind,payload,previousHash,hash) VALUES(?,?,?,?,?)').run(at,kind,text,previous,hash);return hash})();
 }
 close(){this.db.close()}
}
