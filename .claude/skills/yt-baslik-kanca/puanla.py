"""Bir video klasörünü tam puanlar ve DIR/PUAN.json yazar (panel bunu gösterir).
Kullanım: python3 .claude/skills/yt-baslik-kanca/puanla.py DIR [--tur short|uzun]
Gerekenler: DIR/YUKLEME.md, DIR/script.txt, DIR/cover.json (yoksa cover-meta.json) içinde "goz": "yuz,ozne,temiz,kontrast"
(göz kontrolünü kapağa bakarak SEN doldurursun)."""
import sys, os, re, json, subprocess, argparse
H = os.path.dirname(os.path.abspath(__file__))
ap = argparse.ArgumentParser(); ap.add_argument('dir'); ap.add_argument('--tur', default='short'); a = ap.parse_args()
D = a.dir.rstrip('/')
def run(args): return subprocess.run([sys.executable, *args], capture_output=True, text=True).stdout
hk = run([f'{H}/hook_puan.py', '--dosya', f'{D}/YUKLEME.md', '--metin', f'{D}/script.txt', '--tur', a.tur])
cj = next((f'{D}/{f}' for f in ('cover.json', 'cover-meta.json') if os.path.exists(f'{D}/{f}')), None)
t = open(f'{D}/YUKLEME.md').read()
m = re.search(r'\*\*Başlık:?\*\*:?\s*```\s*(.+?)\s*```', t, re.S)
kp = run([f'{H}/kapak_puan.py', cj, m.group(1), '--goz', json.load(open(cj)).get('goz', '')]) if cj else 'KAPAK PUANI 0/100\n  - cover.json yok'
p1 = int(re.search(r'PUAN (\d+)', hk).group(1)); p2 = int(re.search(r'KAPAK PUANI (\d+)', kp).group(1))
notes = [l.strip()[2:] for l in (hk + kp).splitlines() if l.strip().startswith('- ')]
json.dump({'baslik_kanca': p1, 'kapak': p2, 'notlar': notes}, open(f'{D}/PUAN.json', 'w'), ensure_ascii=False, indent=1)
print(hk + kp)
print('HAZIR' if min(p1, p2) >= 75 else 'DÜZELT: 75 altı var, panele koyma')
