import sys,unittest,json,tempfile,time
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
import quantlab_bridge as bridge
import quantlab_mcp as mcp

class BridgeTests(unittest.TestCase):
    def test_health_reports_stale_and_future_signals(self):
        old=bridge.FEED
        try:
            with tempfile.TemporaryDirectory() as d:
                bridge.FEED=Path(d)
                self.assertFalse(bridge.service_health()['ok'])
                now=int(time.time()*1000)
                for name in ['quantlab-signals.json','technical-context.json']:(Path(d)/name).write_text(json.dumps({'at':now}))
                self.assertTrue(bridge.service_health()['ok'])
                (Path(d)/'quantlab-signals.json').write_text(json.dumps({'at':now+60000}))
                self.assertFalse(bridge.service_health()['ok'])
        finally:bridge.FEED=old
    def test_risk_settings_disable_live_exploration_and_promotion(self):
        cfg=bridge.safe_config()
        self.assertEqual(cfg['execution']['mode'],'paper')
        self.assertFalse(cfg['explore']['enabled']);self.assertFalse(cfg['factory']['enabled']);self.assertFalse(cfg['llm']['enabled'])
        self.assertEqual(cfg['costs']['funding_daily'],0)
        self.assertLessEqual(cfg['capital']*cfg['risk']['max_leverage'],20)
    def test_nonfinite_values_never_escape_json(self):
        self.assertEqual(bridge.clean({'x':float('nan'),'y':float('inf')}),{'x':None,'y':None})
    def test_mcp_has_no_execution_or_approval_tool(self):
        names={x['name'] for x in mcp.handle({'method':'tools/list'})['tools']}
        self.assertEqual(names,{'quantlab_status','quantlab_knowledge'})
        with self.assertRaises(ValueError):mcp.handle({'method':'tools/call','params':{'name':'approve','arguments':{}}})
        with self.assertRaises(ValueError):mcp.handle({'method':'tools/call','params':{'name':'quantlab_knowledge','arguments':{'query':'x','url':'https://example.com'}}})

if __name__=='__main__':unittest.main()
