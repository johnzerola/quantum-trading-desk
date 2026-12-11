"""Freeze only public candles and compare diagnostics; imports no broker."""
import datetime,json,hashlib,os,sqlite3
from pathlib import Path
from vendor.vibe_trading.frozen_input import read_frozen_input
from research_metrics import trade_diagnostics,observed_drawdown,chronological_split,dated_risk_note
ROOT=Path(__file__).resolve().parents[1];DATA=ROOT.parent/'data';FEED=ROOT/'work/public-feed'

def main():
    now=int(datetime.datetime.now(datetime.timezone.utc).timestamp()*1000);folder=DATA/'research-snapshots'/str(now);folder.mkdir(parents=True,exist_ok=False);entries=[]
    for symbol in ['BTCUSDT','ETHUSDT']:
        source=json.loads((FEED/f'candles-{symbol}.json').read_text(encoding='utf-8'))
        age=now-source['observedAt']
        if not 0<=age<=120000:raise ValueError('Public candles stale')
        raw=source['payload'].encode()
        if hashlib.sha256(raw).hexdigest()!=source['sha256']:raise ValueError('Public candle checksum mismatch')
        rows=[r for r in json.loads(raw) if r[6]<now];rows.sort(key=lambda r:r[0])
        if len(rows)<100 or any(rows[i][0]-rows[i-1][0]!=60000 for i in range(1,len(rows))):raise ValueError('Insufficient or gapped 1m data')
        path=folder/(symbol+'.json');path.write_text(json.dumps(rows,separators=(',',':')),encoding='utf-8')
        entry={'path':path.name,'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'symbol':symbol,
               'researchPartition':chronological_split([{'at':r[0]} for r in rows],embargo_bars=120),
               'partitionWarning':'Illustrative research partitions, not new validated strategy results; 120 bars match max pilot hold only.'};read_frozen_input(folder,entry,symbol);entries.append(entry)
    (folder/'manifest.json').write_text(json.dumps({'at':now,'source':'public Binance closed 1m','entries':entries},indent=2),encoding='utf-8')
    db=sqlite3.connect((DATA/'paper-state.json.sqlite').as_uri()+'?mode=ro',uri=True);row=db.execute('select payload,sha256 from snapshots order by sequence desc limit 1').fetchone();db.close()
    if hashlib.sha256(row[0].encode()).hexdigest()!=row[1]:raise ValueError('Wallet checksum mismatch')
    state=json.loads(row[0]);ops=[o for o in state['operations'] if o['status']=='closed' and o.get('strategyId')!='technical-round-trip-v1']
    grouped={}
    for op in ops:grouped.setdefault(op['agentId'],[]).append(op)
    audit=sqlite3.connect((DATA/'runner-audit.sqlite').as_uri()+'?mode=ro',uri=True);equity=[]
    for at,payload in audit.execute("select at,payload from events where kind='cycle' order by at"):
        d=json.loads(payload);account=d.get('account',{})
        if isinstance(account.get('equity'),(int,float)):equity.append({'at':at,'equity':account['equity']})
    audit.close()
    report={'mode':'READ_ONLY_RESEARCH_PACK','at':now,'snapshot':str(folder),'verifiedPublicFiles':entries,
            'drawdown':observed_drawdown(equity),'agents':{a:trade_diagnostics(o) for a,o in grouped.items()},
            'datedRiskMemory':[dated_risk_note(a,o,now) for a,o in grouped.items()],
            'reconciliation':{'aggregateAdjustment':state.get('recovery',{}).get('netAdjustmentUsd',0),'missingDetails':state.get('recovery',{}).get('missingDetailedOperations',0)},
            'promotionAllowed':False,'liveOrders':False,
            'adaptations':['Vibe-Trading MIT frozen input verification (extracted with license).','Independent trade diagnostics inspired by Backtrader concepts; no GPL source copied.','Observed trailing drawdown analysis inspired by LEAN; no reset on research report.','Sample/coverage caution inspired by TradingAgents riskOf.']}
    path=FEED/'research-pack.json';temp=path.with_suffix('.tmp');temp.write_text(json.dumps(report,allow_nan=False),encoding='utf-8');os.replace(temp,path)
    print(json.dumps({'snapshot':str(folder),'agents':len(grouped),'equitySamples':len(equity),'observedDrawdownPct':report['drawdown']['maxDrawdownPct']}))
if __name__=='__main__':main()
