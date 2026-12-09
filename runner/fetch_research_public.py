"""Public-only OHLCV collector using the OS certificate store, never bypasses TLS."""
import json,urllib.request
from pathlib import Path
import truststore
truststore.inject_into_ssl()
root=Path(__file__).resolve().parents[1]/'research-input';root.mkdir(exist_ok=True)
for symbol in ['BTCUSDT','ETHUSDT']:
 for interval in ['4h','1d']:
  url=f'https://data-api.binance.vision/api/v3/klines?symbol={symbol}&interval={interval}&limit=1000'
  with urllib.request.urlopen(url,timeout=25) as r:rows=json.load(r)
  (root/f'{symbol}-{interval}.json').write_text(json.dumps(rows),encoding='utf-8')
  print(symbol,interval,len(rows))
