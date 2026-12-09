"""Fill missing npm dist metadata for EXACT locked versions. Never upgrades packages."""
import base64,concurrent.futures,hashlib,json,re,urllib.parse,urllib.request
from pathlib import Path
import truststore

def complete(root,report_dir):
    truststore.inject_into_ssl();path=root/'package-lock.json';raw=path.read_bytes();lock=json.loads(raw);packages=lock['packages']
    before={k:v.get('version') for k,v in packages.items()};missing={}
    for key,entry in packages.items():
        if not key or entry.get('link') or entry.get('resolved') and entry.get('integrity'):continue
        name=entry.get('name') or key.rsplit('node_modules/',1)[-1];version=entry.get('version','')
        if not re.fullmatch(r'[0-9][A-Za-z0-9.+-]*',version):raise ValueError('Non-registry version; inspect manually: '+key)
        missing.setdefault((name,version),[]).append(key)
    def fetch(item):
        name,version=item;url='https://registry.npmjs.org/'+urllib.parse.quote(name,safe='@/')+'/'+urllib.parse.quote(version,safe='')
        req=urllib.request.Request(url,headers={'Accept':'application/json','User-Agent':'TradeAI-Exact-Lock-Metadata/1.0'})
        with urllib.request.urlopen(req,timeout=20) as response:body=response.read(2_000_001)
        if len(body)>2_000_000:raise ValueError('Metadata response exceeds limit')
        meta=json.loads(body)
        if meta.get('name')!=name or meta.get('version')!=version:raise ValueError('Registry identity mismatch')
        dist=meta['dist'];parsed=urllib.parse.urlparse(dist['tarball'])
        if parsed.scheme!='https' or parsed.hostname!='registry.npmjs.org' or parsed.username or parsed.password:raise ValueError('Unexpected artifact origin')
        integrity=dist.get('integrity')
        if not integrity:
            if not re.fullmatch(r'[a-fA-F0-9]{40}',dist.get('shasum','')):raise ValueError('Missing artifact hash')
            integrity='sha1-'+base64.b64encode(bytes.fromhex(dist['shasum'])).decode()
        return item,{'resolved':dist['tarball'],'integrity':integrity}
    results={};failures=[]
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        jobs={pool.submit(fetch,item):item for item in missing}
        for future in concurrent.futures.as_completed(jobs):
            try:item,metadata=future.result();results[item]=metadata
            except Exception as exc:failures.append({'package':jobs[future],'error':str(exc)[:180]})
    report_dir.mkdir(parents=True,exist_ok=True)
    if failures:
        (report_dir/'frontend-lock-metadata-errors.json').write_text(json.dumps(failures,indent=2),'utf-8')
        raise ValueError(f'{len(failures)} exact-version lookups failed; original lock preserved')
    changed=0
    for item,keys in missing.items():
        for key in keys:
            entry=packages[key];metadata=results[item]
            if entry.get('integrity') and entry['integrity']!=metadata['integrity']:raise ValueError('Existing integrity mismatch: '+key)
            for field in ['resolved','integrity']:
                if not entry.get(field):entry[field]=metadata[field]
            changed+=1
    if before!={k:v.get('version') for k,v in packages.items()}:raise ValueError('Version changed; refusing write')
    (report_dir/'package-lock.before-metadata.json').write_bytes(raw)
    if path.read_bytes()!=raw:raise ValueError('Lock changed concurrently; refusing overwrite')
    path.write_text(json.dumps(lock,indent=2,ensure_ascii=False)+'\n','utf-8')
    out={'entriesCompleted':changed,'exactVersionsUnchanged':True,'registry':'https://registry.npmjs.org','oldSha256':hashlib.sha256(raw).hexdigest(),'newSha256':hashlib.sha256(path.read_bytes()).hexdigest()}
    (report_dir/'frontend-lock-metadata-proof.json').write_text(json.dumps(out,indent=2),'utf-8');return out

if __name__=='__main__':
    root=Path(__file__).resolve().parents[1];print(json.dumps(complete(root,root.parent/'recovery-20261201')))
