import sys,json,hashlib,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from windows_feed_bridge import validated_snapshot
class RelayTests(unittest.TestCase):
 def fixture(self):
  payload=json.dumps({'symbol':'BTCUSDT','price':'100'})
  return {'observedAt':1800000000000,'source':'binance_public_https_windows_trust','payload':payload,'sha256':hashlib.sha256(payload.encode()).hexdigest()}
 def test_fresh_quote_preserves_observation_time_and_hash(self):
  r=self.fixture();d=validated_snapshot(json.dumps(r),'price-BTCUSDT.json',1800000005000)
  self.assertEqual(d['observedAt'],r['observedAt']);self.assertEqual(d['sha256'],r['sha256']);self.assertEqual(d['relayedAt'],1800000005000)
 def test_refuses_stale_future_tampered_and_arbitrary_files(self):
  for patch,name,now in [({},'price-BTCUSDT.json',1800000015001),({},'price-BTCUSDT.json',1799999999999),({'sha256':'bad'},'price-BTCUSDT.json',1800000000000),({},'paper-state.json',1800000000000),({'source':'untrusted'},'price-BTCUSDT.json',1800000000000)]:
   with self.assertRaises(ValueError):validated_snapshot(json.dumps({**self.fixture(),**patch}),name,now)
if __name__=='__main__':unittest.main()
