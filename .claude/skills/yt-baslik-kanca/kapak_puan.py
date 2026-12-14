"""Kapak puanı (0-100): cover.json + başlık. Otomatik kısım (60) + göz kontrolü (40, elle verilir).
Kullanım: python3 kapak_puan.py DIR/cover.json "BAŞLIK" [--goz yuz,ozne,temiz,kontrast]
  --goz: göz kontrolünde geçen maddeler (her biri 10):
    yuz      = yüz/duygu ya da insan tepkisi görünüyor
    ozne     = ana nesne küçük boyda (120 px genişlik) bile tanınıyor
    temiz    = damga/etiket ana nesneye ya da yazıya binmiyor
    kontrast = yazı küçük boyda okunuyor (arka plan yazıyı yutmuyor)"""
import json, re, sys, argparse
ap = argparse.ArgumentParser(); ap.add_argument('cover'); ap.add_argument('baslik'); ap.add_argument('--goz', default='')
a = ap.parse_args()
C = json.load(open(a.cover))
lines = [l[0] for l in C.get('lines', [])]
big = ' '.join(lines); words = big.split()
norm = lambda s: set(w for w in re.findall(r'\w{3,}', s.lower()))
tb = norm(re.sub(r'#\w+', '', a.baslik))
p, notlar = 0, []
def k(ok, pts, msg):
    global p
    if ok: p += pts
    else: notlar.append(msg)
k(len(lines) <= 3 and len(words) <= 6, 12, f'Büyük yazı {len(words)} kelime / {len(lines)} satır: en çok 6 kelime, 3 satır.')
k(any(l[1] for l in C.get('lines', [])), 8, 'Sarı vurgu kutusu yok: şok kelimeyi kutuya al.')
k(bool(re.search(r'\d', big)), 10, 'Büyük yazıda rakam yok (rakam küçük boyda bile göze çarpar).')
ov = len(norm(big) & tb) / max(1, len(norm(big)))
k(ov <= 0.4, 15, f'Kapak yazısı başlığı tekrar ediyor (%{int(ov*100)} aynı kelime): kapak başlığı TAMAMLAMALI, tekrar etmemeli.')
sub = C.get('sub', '')
k(sub and len(norm(sub) & tb) / max(1, len(norm(sub))) <= 0.4, 7, 'Alt cümle başlığı tekrar ediyor.')
k(not re.search(r'[.!]$', sub.strip()) or '?' in sub or '…' in sub, 3, 'Alt cümle cevabı veriyor gibi: soru ya da "…" ile bitir.')
k(bool(C.get('arrow')) or bool(C.get('circle')), 5, 'Ok/halka yok: gözü ana nesneye götür.')
goz = [g for g in a.goz.split(',') if g]
for g, m in [('yuz', 'Yüz/duygu yok.'), ('ozne', 'Ana nesne küçük boyda tanınmıyor.'), ('temiz', 'Damga/etiket nesneye ya da yazıya biniyor.'), ('kontrast', 'Yazı küçük boyda okunmuyor.')]:
    k(g in goz, 10, '(göz) ' + m)
print(f'KAPAK PUANI {p}/100'); [print('  - ' + n) for n in notlar]
print('  Sonuç: ' + ('hazır' if p >= 75 else 'düzelt' if p >= 55 else 'zayıf, yeniden yap'))
