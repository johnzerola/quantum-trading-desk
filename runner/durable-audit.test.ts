import {test,expect} from 'bun:test';
import {mkdtempSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {Database} from 'bun:sqlite';
import {createHash} from 'node:crypto';
import {DurableAudit} from './durable-audit';
test('audit survives reopening and hashes include prior event',()=>{
 const path=join(mkdtempSync(join(tmpdir(),'paper-audit-')),'events.sqlite');let audit=new DurableAudit(path);
 const first=audit.append('started',{paper:true},100);audit.close();audit=new DurableAudit(path);audit.append('restarted',{paper:true},200);audit.close();
 const db=new Database(path,{readonly:true});const rows=db.query('SELECT * FROM events ORDER BY sequence').all() as any[];expect(rows).toHaveLength(2);expect(rows[1].previousHash).toBe(first);
 for(const row of rows)expect(row.hash).toBe(createHash('sha256').update(JSON.stringify([row.at,row.kind,row.payload,row.previousHash])).digest('hex'));db.close();
});
