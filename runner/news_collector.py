"""Public headline monitor; independent of the price collector and order execution."""
import argparse, concurrent.futures, hashlib, html, json, os, re, time
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
from urllib.parse import urlparse
from urllib.request import Request, urlopen
import xml.etree.ElementTree as ET
import truststore

ROOT = Path(os.environ.get('PUBLIC_FEED_DIR',Path(__file__).resolve().parents[1] / 'work' / 'public-feed'))
SOURCES = {
    'CoinDesk': 'https://www.coindesk.com/arc/outboundfeeds/rss/',
    'Cointelegraph': 'https://cointelegraph.com/rss',
    'Livecoins': 'https://livecoins.com.br/feed/',
    'Federal Reserve': 'https://www.federalreserve.gov/feeds/press_all.xml',
}

def parse_feed(raw, source, now):
    if len(raw) > 2_000_000 or b'<!DOCTYPE' in raw.upper() or b'<!ENTITY' in raw.upper():
        raise ValueError('Unsupported XML')
    tree = ET.fromstring(raw)
    result = []
    for item in tree.findall('.//item')[:30]:
        title = html.unescape(re.sub('<[^>]*>', '', item.findtext('title', ''))).strip()[:400]
        link = item.findtext('link', '').strip()
        if not title or urlparse(link).scheme != 'https' or not urlparse(link).hostname:
            continue
        try:
            published = int(parsedate_to_datetime(item.findtext('pubDate', '')).timestamp() * 1000)
        except (ValueError, TypeError, OverflowError):
            published = None
        # A publisher date is untrusted. Preserve missing dates; reject future/really old items.
        if published is not None and (published > now + 300_000 or published < now - 7 * 86400_000):
            continue
        result.append(dict(id=hashlib.sha256(link.encode()).hexdigest(), title=title,
                           link=link, source=source, publishedAt=published, firstSeenAt=now))
    return result

def fetch_source(pair, now):
    source, url = pair
    try:
        with urlopen(Request(url, headers={'User-Agent': 'TradeAI-NewsMonitor/1.0'}), timeout=12) as res:
            items = parse_feed(res.read(2_000_001), source, now)
        return items, dict(source=source, ok=True, count=len(items), checkedAt=now)
    except Exception as exc:
        return [], dict(source=source, ok=False, count=0, checkedAt=now, error=type(exc).__name__)

def collect():
    now = int(time.time() * 1000)
    old = {}
    try:
        old = {x['id']: x for x in json.loads((ROOT / 'news.json').read_text('utf-8'))['items']}
    except (OSError, ValueError, KeyError, TypeError):
        pass
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        results = list(pool.map(lambda p: fetch_source(p, now), SOURCES.items()))
    items, seen = [], set()
    for batch, _ in results:
        for item in batch:
            key = item['title'].casefold()
            if key in seen:
                continue
            seen.add(key)
            item['firstSeenAt'] = old.get(item['id'], {}).get('firstSeenAt', now)
            items.append(item)
    # Failed sources are explicit; do not republish old headlines as newly fetched.
    items.sort(key=lambda x: x['publishedAt'] or x['firstSeenAt'], reverse=True)
    history = ROOT / 'news-history.jsonl'
    # Persist only first observations. Cap at 20 MB and expose failure instead of erasing history.
    known = set()
    if history.exists():
        if history.stat().st_size > 20_000_000:
            raise ValueError('News history capacity reached')
        for line in history.read_text('utf-8').splitlines():
            known.add(json.loads(line)['id'])
    with history.open('a', encoding='utf-8') as log:
        for item in items:
            if item['id'] not in known:
                log.write(json.dumps(item, ensure_ascii=False) + '\n')
                known.add(item['id'])
        log.flush()
        os.fsync(log.fileno())
    data = dict(observedAt=now, source='public_rss_https_windows_trust',
                items=items[:100], sources=[s for _, s in results])
    ROOT.mkdir(parents=True, exist_ok=True)
    temp = ROOT / 'news.json.tmp'
    temp.write_text(json.dumps(data, ensure_ascii=False), 'utf-8')
    os.replace(temp, ROOT / 'news.json')
    return data

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--once', action='store_true')
    args = parser.parse_args()
    truststore.inject_into_ssl()
    ROOT.mkdir(parents=True, exist_ok=True)
    from runtime_lock import try_lock
    lock = open(ROOT / 'news-collector.lock', 'a+b')
    lock.seek(0); lock.write(b'0'); lock.flush(); lock.seek(0)
    try:
        try_lock(lock)
    except OSError:
        raise SystemExit(0)
    while True:
        try:
            data = collect()
            if args.once:
                print(json.dumps({'items': len(data['items']), 'sources': data['sources']}))
        except Exception:
            # Previous snapshot ages out; never touch the market-price files.
            pass
        if args.once:
            break
        time.sleep(180)
