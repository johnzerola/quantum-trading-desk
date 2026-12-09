"""Supervise only our own Python children; never starts an exchange broker."""
import json,os,signal,subprocess,sys,time
from pathlib import Path
ROOT=Path(__file__).resolve().parent
FEED=Path(os.environ.get('PUBLIC_FEED_DIR',ROOT.parent/'work/public-feed'))
WORKERS={
 'news_collector.py':(['news.json'],900,[]),
 'local_research_services.py':(['book-BTCUSDT.json'],120,[]),
 'windows_public_feed.py':(['price-BTCUSDT.json','price-ETHUSDT.json'],120,[]),
 'technical_collector.py':(['technical-context.json'],900,[]),
 'quantlab_bridge.py':(['quantlab-signals.json'],180,['--loop']),
}
if os.environ.get('WINDOWS_PUBLIC_FEED_DIR'):
    WORKERS={'windows_feed_bridge.py':(['price-BTCUSDT.json','price-ETHUSDT.json','quantlab-signals.json','technical-context.json'],180,[])}
stopping=False

def stop(*_):
    global stopping
    stopping=True

def healthy_files(names,age,now):
    try:return all(0<=now-(FEED/name).stat().st_mtime<=age for name in names)
    except OSError:return False

def run():
    FEED.mkdir(parents=True,exist_ok=True);children={};retries={};signal.signal(signal.SIGTERM,stop);signal.signal(signal.SIGINT,stop)
    try:
        while not stopping:
            now=time.time()
            for name,(files,maxage,args) in WORKERS.items():
                item=children.get(name)
                if item:
                    p,started=item
                    if p.poll() is None and (now-started<180 or healthy_files(files,maxage,now)):continue
                    if p.poll() is None:
                        p.terminate()
                        try:p.wait(timeout=10)
                        except subprocess.TimeoutExpired:p.kill();p.wait()
                    print(json.dumps({'worker':name,'event':'restart','exit':p.returncode}),flush=True);children.pop(name);retries[name]=now+15
                if now<retries.get(name,0):continue
                p=subprocess.Popen([sys.executable,'-u',str(ROOT/name),*args],cwd=ROOT.parent,env=os.environ.copy())
                children[name]=(p,now);print(json.dumps({'worker':name,'event':'started','pid':p.pid}),flush=True)
            time.sleep(2)
    finally:
        for p,_ in children.values():
            if p.poll() is None:p.terminate()
        for p,_ in children.values():
            try:p.wait(timeout=10)
            except subprocess.TimeoutExpired:p.kill();p.wait()

if __name__=='__main__':run()
