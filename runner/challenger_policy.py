"""Pure bounded candidate catalogue and conservative paper-qualification gate."""
import math,re
from replay_contract import VERSION

VARIANTS={
 'bollinger_meanrev':[{'n':30,'k':2.5,'atr_stop':1.5},{'n':20,'k':2.5,'atr_stop':2.}],
 'donchian_trend':[{'entry_n':40,'exit_n':20,'atr_stop':1.5},{'entry_n':20,'exit_n':10,'atr_stop':2.}],
 'ema_pullback':[{'fast':10,'mid':50,'slow':200,'atr_stop':1.5,'rr':2.},{'fast':20,'mid':50,'slow':200,'atr_stop':2.,'rr':2.}],
 'vwap_reversion':[{'n':96,'z_entry':2.5,'atr_stop':1.5},{'n':48,'z_entry':2.,'atr_stop':2.}],
 'momentum_volume':[{'n':40,'vz':1.5,'exit_ema':20,'atr_stop':1.5},{'n':20,'vz':1.,'exit_ema':10,'atr_stop':2.}],
 'orb_day':[{'or_bars':16,'atr_stop':1.5,'rr':2.},{'or_bars':8,'atr_stop':1.,'rr':2.5}],
}

def allowed_params(family,params):
    return family in VARIANTS and params in VARIANTS[family]

def qualifies(validation,final,stress,baseline,lower):
    values=[validation.get('netUsd'),final.get('netUsd'),stress.get('netUsd'),baseline.get('netUsd'),lower]
    if any(not isinstance(x,(int,float)) or isinstance(x,bool) or not math.isfinite(x) for x in values):return False
    return (validation.get('trades',0)>=30 and final.get('trades',0)>=30 and stress.get('trades',0)>=30
            and validation['netUsd']>0 and final['netUsd']>max(0,baseline['netUsd']) and stress['netUsd']>0 and lower>0)

def qualification_blockers(validation,final,stress,baseline,lower,new_bars):
    reasons=[]
    if validation.get('trades',0)<30:reasons.append('DEVELOPMENT_SAMPLE_TOO_SMALL')
    if validation.get('netUsd',0)<=0:reasons.append('DEVELOPMENT_NOT_PROFITABLE')
    if new_bars<31:reasons.append('WAITING_NEW_CLOSED_BARS')
    if final.get('trades',0)<30:reasons.append('FORWARD_SAMPLE_TOO_SMALL')
    if final.get('trades',0)>0 and final.get('netUsd',0)<=0:reasons.append('FORWARD_NOT_PROFITABLE')
    if stress.get('trades',0)>0 and stress.get('netUsd',0)<=0:reasons.append('DOUBLE_COSTS_NOT_PROFITABLE')
    if final.get('trades',0)>0 and final.get('netUsd',0)<=baseline.get('netUsd',0):reasons.append('NOT_BETTER_THAN_BASELINE')
    if lower is None or not math.isfinite(lower) or lower<=0:reasons.append('BOOTSTRAP_NOT_POSITIVE')
    return reasons

def qualified_model(report,id,now):
    if not isinstance(report,dict) or report.get('mode')!='QUANTLAB_CHALLENGERS' or report.get('liveOrders') is not False:return None
    at=report.get('at')
    if not isinstance(at,(int,float)) or not math.isfinite(at) or not 0<=now-at<=3600000:return None
    for m in report.get('models',[]):
        if m.get('replayVersion')!=VERSION:continue
        if m.get('id')!=id or m.get('status')!='QUALIFIED_PAPER' or m.get('causal') is not True:continue
        if not isinstance(m.get('expiresAt'),(int,float)) or not now<m['expiresAt']<=at+86400000:continue
        if not isinstance(m.get('version'),str) or not re.fullmatch('[a-f0-9]{64}',m['version']):continue
        if not allowed_params(m.get('strategy'),m.get('params')):continue
        if not qualifies(m.get('validation',{}),m.get('prospectiveFinal',{}),m.get('stressedFinal',{}),m.get('baseline',{}),m.get('bootstrapLower')):continue
        return m
    return None
