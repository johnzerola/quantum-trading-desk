"""Paper replay v2: net-of-fee stop/target levels match trading.ts/netPnlOf."""
import math
VERSION='paper-replay-net-v4-usd5-flex'

def exit_levels(entry,side,stop_pct,target_pct,fee,slip):
    if side not in (-1,1) or not all(math.isfinite(v) for v in [entry,stop_pct,target_pct,fee,slip]) or entry<=0 or min(stop_pct,target_pct)<=0 or not 0<=fee<.1 or not 0<=slip<.1:raise ValueError('Invalid exit contract')
    def market(net_return):
        fill=entry*(side+fee+net_return)/(side-fee)
        return fill/(1-side*slip)
    return market(-stop_pct/100),market(target_pct/100)

def cost_contract(multiplier=1):
    if multiplier not in (1,2,3):raise ValueError('Only bounded stress levels')
    return {'fee':.001*multiplier,'slippage':.0005*multiplier,'notionalUsd':5,'estimatedStopBudgetUsd':.2,'version':VERSION}
