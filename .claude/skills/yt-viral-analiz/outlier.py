"""Kanal(lar)ın en çok tutan videolarını bulur (outlier = kanal medyanının kaç katı izlendi).
Kullanım:
  python3 outlier.py KANAL_URL [KANAL_URL ...] [--n 60] [--tab shorts|videos] [--top 15]
  python3 outlier.py --ara "geschichte rätsel" [--n 40]   (YouTube araması, tüm kanallar)
Çıktı: tablo + outliers.json (aynı klasöre değil, çalışılan klasöre)."""
import json, subprocess, sys, statistics, argparse, re, urllib.request

def run(args):
    r = subprocess.run(['yt-dlp', '--no-warnings', *args], capture_output=True, text=True)
    return [json.loads(l) for l in r.stdout.splitlines() if l.startswith('{')]

def full(vid):
    d = run(['-j', '--skip-download', f'https://www.youtube.com/watch?v={vid}'])
    return d[0] if d else None

def info(e):
    return dict(id=e.get('id'), title=e.get('title'), views=e.get('view_count') or 0,
                dur=e.get('duration'), date=e.get('upload_date'), channel=e.get('channel') or e.get('uploader'),
                ch_subs=e.get('channel_follower_count'))

ap = argparse.ArgumentParser()
ap.add_argument('urls', nargs='*'); ap.add_argument('--ara'); ap.add_argument('--n', type=int, default=60)
ap.add_argument('--tab', default='shorts'); ap.add_argument('--top', type=int, default=15)
a = ap.parse_args()

def num(t):
    m = re.match(r'([\d.,]+)\s*(thousand|million|billion|K|M|B)?', t.strip())
    if not m: return 0
    v = float(m.group(1).replace(',', ''))
    return int(v * {'thousand': 1e3, 'K': 1e3, 'million': 1e6, 'M': 1e6, 'billion': 1e9, 'B': 1e9}.get(m.group(2), 1))

def shorts_page(url):
    """Shorts sekmesi: yt-dlp izlenme vermiyor, sayfanın kendisinden okunur (tek istek, bot engeline takılmaz)."""
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0', 'Accept-Language': 'en-US,en'})
    h = urllib.request.urlopen(req, timeout=30).read().decode('utf-8', 'ignore')
    ch = re.search(r'<meta property="og:title" content="([^"]*)"', h)
    ch = ch.group(1) if ch else url
    out = []
    for m in re.finditer(r'"accessibilityText":"((?:[^"\\]|\\.)*), ([\d.,]+ ?(?:thousand|million|billion|[KMB])?) views - play Short".{0,3000}?"videoId":"([\w-]{11})"', h):
        out.append(dict(id=m.group(3), title=json.loads('"' + m.group(1) + '"'), views=num(m.group(2)), dur=None, date=None, channel=ch, ch_subs=None))
    return out

rows = []
if a.ara:
    for e in run(['--flat-playlist', '--playlist-end', str(a.n), '-j', f'ytsearch{a.n}:{a.ara}']):
        rows.append(info(e))
else:
    for u in a.urls:
        u = u.rstrip('/')
        if u.endswith('/shorts') or (a.tab == 'shorts' and not u.endswith('/videos')):
            rows += shorts_page(u if u.endswith('/shorts') else u + '/shorts')
        else:
            rows += [info(e) for e in run(['--flat-playlist', '--playlist-end', str(a.n), '-j', u if u.endswith('/videos') else u + '/videos'])]

by_ch = {}
for r in rows: by_ch.setdefault(r['channel'], []).append(r['views'])
for r in rows:
    med = statistics.median(by_ch[r['channel']]) or 1
    r['x'] = round(r['views'] / med, 1)
    r['views_per_sub'] = round(r['views'] / r['ch_subs'], 2) if r.get('ch_subs') else None
key = (lambda r: r['views']) if a.ara else (lambda r: r['x'])
rows.sort(key=key, reverse=True)
print(f"{'kat':>6} {'izlenme':>10}  {'tarih':8}  kanal | başlık")
for r in rows[:a.top]:
    k = f"{r['x']}x"
    print(f"{k:>6} {r['views']:>10}  {r['date'] or '':8}  {r['channel']} | {r['title']}  [{r['id']}]")
json.dump(rows, open('outliers.json', 'w'), ensure_ascii=False, indent=1)
