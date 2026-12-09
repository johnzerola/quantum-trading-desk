"""Read-only demo evidence: no broker, credential, training or execution methods.

Bootstrap intervals describe the supplied sample, not a probability of future profit.
"""
import argparse
import collections
import datetime
import json
import math
import pathlib
import random
import urllib.request


def net_pnl(op):
    values = [op[k] for k in ('entry', 'exit', 'quantity')]
    values += [op.get('feeIn', 0), op.get('feeOut', 0)]
    if op.get('side') not in ('LONG', 'SHORT') or any(not isinstance(v, (int, float)) or isinstance(v, bool) or not math.isfinite(v) for v in values):
        raise ValueError('Invalid closed operation; evidence must not silently omit it')
    if min(values) < 0 or values[0] == 0 or values[1] == 0:
        raise ValueError('Invalid financial values')
    return (values[1] - values[0]) * values[2] * (1 if op['side'] == 'LONG' else -1) - values[3] - values[4]


def sample_stats(ops, paths=10000, seed=20261208):
    ordered = sorted(ops, key=lambda x: x['closedAt'])
    pnls = [net_pnl(o) for o in ordered]
    n = len(pnls)
    if not n:
        return {'trades': 0, 'status': 'NO_CLOSED_SAMPLE', 'automaticPromotion': False}
    if not 100 <= paths <= 100000:
        raise ValueError('paths must be between 100 and 100000')
    wins = sum(p > 0 for p in pnls)
    gross_win = sum(p for p in pnls if p > 0)
    gross_loss = -sum(p for p in pnls if p < 0)
    fees = sum(o.get('feeIn', 0) + o.get('feeOut', 0) for o in ordered)
    # Circular moving-block bootstrap, preserving short local sequences.
    block = min(3, n)
    rng = random.Random(seed)
    means = []
    for _ in range(paths):
        sample = []
        while len(sample) < n:
            start = rng.randrange(n)
            sample.extend(pnls[(start + j) % n] for j in range(min(block, n-len(sample))))
        means.append(sum(sample)/n)
    means.sort()
    lo, hi = means[int(paths*.025)], means[min(paths-1, int(paths*.975))]
    return {'trades': n, 'wins': wins, 'winRate': wins/n, 'netUsd': sum(pnls),
            'feesUsd': fees, 'expectancyUsd': sum(pnls)/n,
            'profitFactor': gross_win/gross_loss if gross_loss else None,
            'noLossesObserved': gross_loss == 0,
            'stressedNetDoubleRecordedFeesUsd': sum(pnls)-fees,
            'bootstrap': {'method': 'circular-moving-block', 'blockTrades': block,
                          'paths': paths, 'seed': seed, 'meanNet95IntervalUsd': [lo, hi]},
            'status': 'INSUFFICIENT_SAMPLE' if n < 30 else 'REQUIRES_SEPARATE_FORWARD_VALIDATION',
            'automaticPromotion': False,
            'warning': 'Dependent trades, regime changes and multiple comparisons limit inference. No future-win probability.'}


def journal_coverage(records, now):
    start = now - 86400000
    valid = {r['at']: r for r in records if isinstance(r.get('at'), (int, float)) and math.isfinite(r['at']) and start <= r['at'] <= now}
    rows = [valid[k] for k in sorted(valid)]
    gaps = [b['at']-a['at'] for a, b in zip(rows, rows[1:])]
    first, last = (rows[0]['at'], rows[-1]['at']) if rows else (None, None)
    bounded = bool(rows) and first-start <= 120000 and now-last <= 120000 and max(gaps, default=0) <= 150000
    unhealthy = sum(r.get('state') != 'healthy' or r.get('available') is not True for r in rows)
    return {'observations': len(rows), 'firstAt': first, 'lastAt': last,
            'largestGapSeconds': max(gaps, default=0)/1000,
            'unhealthyObservations': unhealthy, 'windowSampledWithinTolerance': bounded,
            'healthy24hEvidence': bounded and unhealthy == 0,
            'states': dict(collections.Counter(r.get('state', 'unknown') for r in rows)),
            'note': 'Sampling is not proof of zero outages between observations.'}


def rotation_review(operations, active):
    """Advise the agreed three-loss rule; never closes positions or enables a reserve."""
    if len(set(active)) != len(active) or len(active) > 5:
        raise ValueError('At most five distinct active agents')
    results = []
    for agent in active:
        own = [o for o in operations if o['agentId'] == agent]
        closed = sorted((o for o in own if o['status'] == 'closed'), key=lambda o: o['closedAt'], reverse=True)
        streak = 0
        for op in closed:
            if net_pnl(op) >= 0:
                break
            streak += 1
        has_open = any(o['status'] == 'open' for o in own)
        results.append({'agentId': agent, 'consecutiveNetLosses': streak,
                        'reviewBeforeNextEntry': streak >= 3,
                        'preserveExistingPositions': has_open,
                        'replacement': None, 'automaticChange': False,
                        'reserveRequirement': 'Separate forward validation, costs, uncertainty and style/exposure checks. Do not select by win rate alone.'})
    return results


def build_report(snapshot, continuity, health, records, now, paths=10000):
    if snapshot.get('mode') != 'PAPER_ONLY':
        raise ValueError('Only PAPER_ONLY snapshots accepted')
    ops = snapshot['operations']
    ids = [o['id'] for o in ops]
    if len(ids) != len(set(ids)):
        raise ValueError('Duplicate operation IDs')
    groups = collections.defaultdict(list)
    for o in ops:
        if o.get('status') == 'closed' and o.get('strategyId') != 'technical-round-trip-v1':
            if not isinstance(o.get('closedAt'), (int, float)) or not math.isfinite(o['closedAt']):
                raise ValueError('Missing close time')
            groups[(o['agentId'], o.get('strategyId', 'unattributed'))].append(o)
    stats = [{'agentId': a, 'strategyId': s, **sample_stats(v, paths)} for (a, s), v in sorted(groups.items())]
    last_entry = max((o['openedAt'] for o in ops), default=None)
    last_exit = max((o['closedAt'] for o in ops if o.get('status') == 'closed'), default=None)
    strategy_ops = [o for o in ops if o.get('strategyId') != 'technical-round-trip-v1']
    last_strategy_entry = max((o['openedAt'] for o in strategy_ops), default=None)
    cycle_age = (now-health['lastRunAt'])/1000 if health.get('lastRunAt') else None
    account = snapshot['account']
    known_net = sum(net_pnl(o) for o in ops if o.get('status') == 'closed')
    adjustment = account.get('recoveryAdjustmentUsd', 0)
    reconciliation = known_net + adjustment - account['realized']
    idle = last_strategy_entry is None or now-last_strategy_entry > 86400000
    return {'schemaVersion': 1, 'at': now, 'mode': 'PAPER_ONLY', 'readOnly': True,
            'account': account, 'recordedOperations': snapshot.get('recordedOperations'),
            'missingDetailedOperations': snapshot.get('missingDetailedOperations'),
            'reconciliationResidualUsd': reconciliation, 'reconciles': abs(reconciliation) < .000001,
            'processUptimeHours': max(0, (now-health['startedAt'])/3600000),
            'cycleAgeSeconds': cycle_age, 'freshCycle': cycle_age is not None and 0 <= cycle_age <= 120,
            'coverage': journal_coverage(records, now),
            'activity': {'lastEntry': last_entry, 'lastExit': last_exit,
                         'noEntryOver24h': last_entry is None or now-last_entry > 86400000,
                         'lastStrategyEntry': last_strategy_entry, 'noStrategyEntryOver24h': idle,
                         'strategyEntries24h': sum(o['openedAt'] >= now-86400000 for o in strategy_ops),
                         'openPositions': sum(o['status']=='open' for o in ops),
                         'entries24h': sum(o['openedAt'] >= now-86400000 for o in ops),
                         'exits24h': sum(o.get('closedAt', 0) >= now-86400000 for o in ops)},
            'activeAgents': continuity.get('active', []), 'entryChecks': continuity.get('entryChecks', {}),
            'technicalTestsExcludedFromStrategyStats': sum(o.get('strategyId') == 'technical-round-trip-v1' for o in ops),
            'rotationReview': rotation_review(ops, continuity.get('active', [])),
            'strategies': stats, 'drawdown': {'observedMaximumPct': None, 'reason': 'Requires marked equity time series; cannot infer from current loss.'},
            'recommendations': ['Review blocked signals and feed history; never force entries merely to increase activity.'] if idle else [],
            'learning': 'Rotation and statistical diagnostics are not LLM training or demonstrated improvement.'}


def fetch(path):
    # Fixed loopback target; caller cannot supply a credential-bearing remote URL.
    with urllib.request.urlopen('http://127.0.0.1:8787'+path, timeout=10) as response:
        data = response.read(16*1024*1024+1)
    if len(data) > 16*1024*1024:
        raise ValueError('Snapshot exceeds audit size limit')
    return json.loads(data)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--feed', type=pathlib.Path, default=pathlib.Path('work/public-feed'))
    parser.add_argument('--output', type=pathlib.Path, default=pathlib.Path('work/reviews/strategy-evidence.json'))
    parser.add_argument('--paths', type=int, default=10000)
    args = parser.parse_args()
    now = datetime.datetime.now(datetime.timezone.utc).timestamp()*1000
    rows, invalid = [], 0
    # Stream complete UTC-day journals; never silently discard yesterday's >3MB file.
    for stamp in (now-86400000, now):
        date = datetime.datetime.fromtimestamp(stamp/1000, datetime.timezone.utc).date()
        path = args.feed / ('runtime-heartbeats-'+str(date)+'.jsonl')
        if path.exists():
            with path.open(encoding='utf-8-sig') as source:
                for line in source:
                    try: rows.append(json.loads(line))
                    except (ValueError, TypeError): invalid += 1
    report = build_report(fetch('/ui/snapshot'), fetch('/continuity'), fetch('/health'), rows, now, args.paths)
    report['coverage']['invalidRecords'] = invalid
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(report, ensure_ascii=False, indent=2, allow_nan=False), encoding='utf-8')
    print(json.dumps({'file': str(args.output), 'strategies': len(report['strategies']), 'reconciles': report['reconciles'], 'activity': report['activity'], 'coverage': report['coverage']}))


if __name__ == '__main__':
    main()
