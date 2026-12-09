import json,os,subprocess,sys,tempfile,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from runtime_lock import try_lock
from portable_services import healthy_files

class PortabilityTests(unittest.TestCase):
    def test_lock_excludes_another_process_and_releases_on_close(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'worker.lock';h=p.open('a+b');h.write(b'0');h.flush();try_lock(h)
            code="import sys;from runtime_lock import try_lock;h=open(sys.argv[1],'a+b');\ntry:try_lock(h)\nexcept OSError:sys.exit(17)"
            env={**os.environ,'PYTHONPATH':str(Path(__file__).resolve().parent)}
            self.assertEqual(subprocess.run([sys.executable,'-c',code,str(p)],env=env,timeout=10).returncode,17)
            h.close()
            self.assertEqual(subprocess.run([sys.executable,'-c',code,str(p)],env=env,timeout=10).returncode,0)
    def test_supervisor_does_not_accept_missing_snapshots(self):
        self.assertFalse(healthy_files(['nonexistent-public-feed-check.json'],120,1800000000))

if __name__=='__main__':unittest.main()
