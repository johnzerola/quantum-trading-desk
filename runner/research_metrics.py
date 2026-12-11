"""Independent diagnostic metrics; no strategy promotion or wallet writes."""
import math

def fit_return_context(train_rows, inference_rows):
    """Fit only train returns; never update parameters from held-out observations."""
    if len(train_rows)<30 or not inference_rows or train_rows[-1]['at']>=inference_rows[0]['at']:raise ValueError('Disjoint chronological samples required')
    rows=train_rows+inference_rows
    if any(not math.isfinite(r['close']) or r['close']<=0 for r in rows) or any(rows[i]['at']<=rows[i-1]['at'] for i in range(1,len(rows))):raise ValueError('Invalid return context')
    returns=[math.log(train_rows[i]['close']/train_rows[i-1]['close']) for i in range(1,len(train_rows))]
    mean=sum(returns)/len(returns);std=math.sqrt(sum((v-mean)**2 for v in returns)/max(1,len(returns)-1))
    observed=[math.log(inference_rows[i]['close']/inference_rows[i-1]['close']) for i in range(1,len(inference_rows))]
    return {'fitFirstAt':train_rows[0]['at'],'fitLastAt':train_rows[-1]['at'],'fitSamples':len(returns),'mean':mean,'std':std,
            'inferenceFirstAt':inference_rows[0]['at'],'inferenceSamples':len(observed),
            'outsideThreeSigma':sum(abs(v-mean)>3*std for v in observed) if std else None,
            'inferenceRefit':False,'executionAuthority':False}

def dated_risk_note(agent,operations,now):
    metrics=trade_diagnostics(operations);n=metrics['closed']
    return {'agentId':agent,'at':now,'source':'persisted closed demo operations','lastTradeAt':max((o['closedAt'] for o in operations),default=None),
            'sample':n,'sufficientForComparativeResearch':n>=30,'netUsd':metrics['netUsd'],'feesUsd':metrics['feesUsd'],
            'warning':'Small sample; no proven advantage.' if n<30 else 'Historical observations; no guarantee of future advantage.',
            'causalExplanation':'Unknown: P&L alone does not identify why a trade won or lost.','executionAuthority':False}

def chronological_split(rows,train_fraction=.6,validation_fraction=.2,embargo_bars=120):
    if not rows or any(rows[i]['at']<=rows[i-1]['at'] for i in range(1,len(rows))):raise ValueError('Strictly increasing unique timestamps required')
    if not 0<train_fraction<1 or not 0<validation_fraction<1 or train_fraction+validation_fraction>=1 or not isinstance(embargo_bars,int) or embargo_bars<0:raise ValueError('Invalid split')
    n=len(rows);train_end=int(n*train_fraction);validation_end=int(n*(train_fraction+validation_fraction))
    partitions={'train':rows[:train_end],'validation':rows[train_end+embargo_bars:validation_end],'final':rows[validation_end+embargo_bars:]}
    if any(not p for p in partitions.values()):raise ValueError('Insufficient data after embargo')
    return {k:{'firstAt':v[0]['at'],'lastAt':v[-1]['at'],'rows':len(v)} for k,v in partitions.items()}

def trade_diagnostics(operations):
    wins=losses=flats=0;win_streak=loss_streak=0;longest_win=longest_loss=0
    fees=gross=0.;gain=loss=0.;durations=[];by_side={s:{'trades':0,'netUsd':0.} for s in ['LONG','SHORT']}
    for op in sorted(operations,key=lambda o:o['closedAt']):
        if op['status']!='closed':continue
        side=op['side'];entry=op['entry'];exit=op['exit'];qty=op['quantity']
        if side not in by_side or not all(isinstance(x,(int,float)) and math.isfinite(x) for x in [entry,exit,qty,op.get('feeIn',0),op.get('feeOut',0)]):raise ValueError('Invalid financial history')
        g=(exit-entry)*qty*(1 if side=='LONG' else -1);f=op.get('feeIn',0)+op.get('feeOut',0);net=g-f;gross+=g;fees+=f
        by_side[side]['trades']+=1;by_side[side]['netUsd']+=net
        if net>0:wins+=1;gain+=net;win_streak+=1;loss_streak=0
        elif net<0:losses+=1;loss-=net;loss_streak+=1;win_streak=0
        else:flats+=1;win_streak=loss_streak=0
        longest_win=max(longest_win,win_streak);longest_loss=max(longest_loss,loss_streak)
        duration=(op['closedAt']-op['openedAt'])/60000
        if duration<0:raise ValueError('Close precedes entry')
        durations.append(duration)
    n=wins+losses+flats;net=gross-fees
    return {'closed':n,'wins':wins,'losses':losses,'flat':flats,'grossUsd':gross,'feesUsd':fees,'netUsd':net,
            'expectancyUsd':net/n if n else None,'profitFactor':gain/loss if loss else None,
            'payoffRatio':(gain/wins)/(loss/losses) if wins and losses else None,
            'longestWinningStreak':longest_win,'longestLosingStreak':longest_loss,
            'averageHoldingMinutes':sum(durations)/n if n else None,'bySide':by_side}

def observed_drawdown(points,max_gap_ms=150000):
    """Marked account series only; never substitute trade P&Ls for portfolio equity."""
    rows=sorted(points,key=lambda p:p['at'])
    if not rows:return {'samples':0,'maxDrawdownPct':None,'complete':False}
    if any(not all(isinstance(p.get(k),(int,float)) and math.isfinite(p[k]) for k in ['at','equity']) or p['equity']<=0 for p in rows):raise ValueError('Invalid marked equity')
    peak=rows[0]['equity'];peak_at=rows[0]['at'];depth=0;worst_peak=worst_trough=None;largest_gap=0
    for i,p in enumerate(rows):
        if i:largest_gap=max(largest_gap,p['at']-rows[i-1]['at'])
        if p['equity']>peak:peak=p['equity'];peak_at=p['at']
        d=100*(1-p['equity']/peak)
        if d>depth:depth=d;worst_peak=peak_at;worst_trough=p['at']
    return {'samples':len(rows),'firstAt':rows[0]['at'],'lastAt':rows[-1]['at'],'maxDrawdownPct':depth,
            'peakAt':worst_peak,'troughAt':worst_trough,'largestGapSeconds':largest_gap/1000,
            'complete':largest_gap<=max_gap_ms,'scope':'Observed marked equity only; gaps may hide worse drawdowns.'}
