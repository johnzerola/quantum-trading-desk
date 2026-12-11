"""Consistent daily SQLite backup, checksum manifest, no pruning and no credentials."""
import datetime,gzip,hashlib,json,os,sqlite3,tempfile
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
DATA=Path(os.environ.get('TRADE_DATA_DIR',ROOT.parent/'data'))
DEST=Path(os.environ.get('TRADE_BACKUP_DIR',ROOT.parent/'backups'))/'daily'

def main():
    day=datetime.datetime.now(datetime.timezone.utc).date().isoformat();folder=DEST/day;folder.mkdir(parents=True,exist_ok=True)
    manifest=[]
    for name in ['paper-state.json.sqlite','paper-learning.sqlite','learning-history.sqlite','runner-audit.sqlite','range-shadow.json.sqlite','quantlab-challengers.sqlite']:
        source=DATA/name
        if not source.exists():continue
        target=folder/(name+'.gz')
        if not target.exists():
            src=sqlite3.connect(source.as_uri()+'?mode=ro',uri=True,timeout=15)
            handle,tmp=tempfile.mkstemp(prefix='backup-',suffix='.sqlite',dir=folder);os.close(handle)
            try:
                dst=sqlite3.connect(tmp);src.backup(dst);assert dst.execute('pragma quick_check').fetchone()[0]=='ok';dst.close();src.close()
                zipped=Path(str(target)+'.tmp')
                with open(tmp,'rb') as raw,gzip.open(zipped,'wb') as out:
                    while block:=raw.read(1024*1024):out.write(block)
                # Verify restored bytes are identical before committing the archive.
                with gzip.open(zipped,'rb') as restored:restored_hash=hashlib.file_digest(restored,'sha256').hexdigest()
                with open(tmp,'rb') as raw:assert hashlib.file_digest(raw,'sha256').hexdigest()==restored_hash
                os.replace(zipped,target)
            finally:
                if os.path.exists(tmp):os.remove(tmp) # disposable verified working copy only
        with target.open('rb') as f:checksum=hashlib.file_digest(f,'sha256').hexdigest()
        manifest.append({'file':target.name,'bytes':target.stat().st_size,'sha256':checksum})
    path=folder/'manifest.json'
    # Incremental first day may gain newly initialized learner databases; old archives stay untouched.
    path.write_text(json.dumps({'date':day,'files':manifest,'retention':'NO_AUTOMATIC_PRUNING'},indent=2),encoding='utf-8')
    print(json.dumps({'folder':str(folder),'verifiedFiles':len(manifest)}))
if __name__=='__main__':main()
