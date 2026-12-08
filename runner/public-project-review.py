"""Read public repository metadata and README evidence. Never executes downloaded code."""
import concurrent.futures
import datetime
import hashlib
import json
import pathlib
import subprocess
import sys

PROJECTS = '''freqtrade/freqtrade
ccxt/ccxt
nautechsystems/nautilus_trader
hummingbot/hummingbot
jesse-ai/jesse
Drakkar-Software/OctoBot
QuantConnect/Lean
enarjord/passivbot
Superalgos/Superalgos
AI4Finance-Foundation/FinRL
microsoft/qlib
vnpy/vnpy
mementum/backtrader
kernc/backtesting.py
polakowo/vectorbt
pmorissette/bt
stefan-jansen/zipline-reloaded
nkaz001/hftbacktest
gbeced/pyalgotrade
mhallsmoore/qstrader
quantopian/alphalens
stefan-jansen/empyrical-reloaded
ranaroussi/quantstats
robertmartin8/PyPortfolioOpt
dcajasn/Riskfolio-Lib
skfolio/skfolio
bashtage/arch
Lumiwealth/lumibot
TA-Lib/ta-lib-python
bukosabino/ta
TradingView/lightweight-charts
binance/binance-connector-python
JKorf/Binance.Net
bmoscon/cryptofeed
bmoscon/cryptostore
TauricResearch/TradingAgents
AI4Finance-Foundation/FinRobot
AI4Finance-Foundation/FinGPT
OpenBB-finance/OpenBB
tensortrade-org/tensortrade
AI4Finance-Foundation/ElegantRL
optuna/optuna
mlflow/mlflow
evidentlyai/evidently
prometheus/prometheus
grafana/grafana
Qiskit/qiskit
qiskit-community/qiskit-finance
PennyLaneAI/pennylane
HQSquantumsimulations/qoqo'''.splitlines()

def gh(endpoint, raw=False):
    cmd = ['gh', 'api', endpoint]
    if raw:
        cmd += ['-H', 'Accept: application/vnd.github.raw+json']
    p = subprocess.run(cmd, capture_output=True, timeout=40)
    if p.returncode:
        raise RuntimeError(p.stderr.decode('utf-8', errors='replace')[-400:])
    return p.stdout if raw else json.loads(p.stdout)

def collect(repo, folder):
    result = {'requested': repo, 'url': 'https://github.com/' + repo}
    try:
        meta = gh('repos/' + repo)
        branch = meta['default_branch']
        commit = gh('repos/' + repo + '/commits/' + branch)['sha']
        readme = gh('repos/' + repo + '/readme?ref=' + commit, True)
        target = folder / (repo.replace('/', '__') + '.md')
        target.write_bytes(readme)
        result.update(name=meta['full_name'], commit=commit, archived=meta['archived'],
                      pushedAt=meta['pushed_at'], license=(meta.get('license') or {}).get('spdx_id'),
                      description=meta.get('description'), readmeSha256=hashlib.sha256(readme).hexdigest(),
                      readmeFile=target.name, readmeBytes=len(readme), status='READ')
    except Exception as exc:
        result.update(status='FAILED', error=str(exc))
    return result

if __name__ == '__main__':
    folder = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'work/reviews/public-50')
    folder.mkdir(parents=True, exist_ok=True)
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        rows = list(pool.map(lambda r: collect(r, folder), PROJECTS))
    report = {'at': datetime.datetime.now(datetime.timezone.utc).isoformat(),
              'scope': 'Metadata and pinned README review; not full source audit or profitability benchmark.',
              'projects': rows}
    (folder / 'evidence.json').write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding='utf-8')
    print(json.dumps({'read': sum(r['status']=='READ' for r in rows), 'failed': [r['requested'] for r in rows if r['status']!='READ']}))
