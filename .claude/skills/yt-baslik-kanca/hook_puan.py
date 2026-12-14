"""Başlık + kanca (ilk cümle) puanı, 0-100, yayından önce. Kredi harcamaz, internet gerekmez.
Kullanım:
  python3 hook_puan.py --baslik "..." --kanca "ilk cümle" [--tur short|uzun] [--dil de|tr]
  python3 hook_puan.py --dosya YUKLEME.md --metin script.txt   (başlığı ve ilk cümleyi dosyalardan alır)"""
import re, argparse

MERAK = {'de': r'\b(warum|wie|wer|was|niemand|keiner|geheim\w*|rätsel\w*|wirklich|eigentlich|plötzlich|verschw\w+|nie|niemals|spurlos|verborgen\w*|versteckt\w*|wahrheit)\b',
         'tr': r'\b(neden|nasıl|kim|ne|kimse|hiç|gizli|sır\w*|aslında|gerçekte|birden|kayboldu|kaybolan|bilmiyor\w*|saklı|gizem\w*)\b'}
DUYGU = {'de': r'\b(tod\w*|tot\w*|angst|allein\w*|verrat\w*|verräter|mutter|kind\w*|liebe|tränen|weint\w*|schrei\w*|falle|lüge\w*|skandal|letzte\w*|verloren)\b',
         'tr': r'\b(ölüm\w*|öldü|korku\w*|yalnız\w*|ihanet\w*|hain|anne\w*|çocuk\w*|aşk\w*|gözyaşı\w*|ağla\w*|çığlık|tuzak\w*|yalan\w*|skandal|son\b|kayıp)\b'}
BOS = {'de': r'\b(in diesem video|heute (zeige|erzähle)|hallo|willkommen|lass uns)\b',
       'tr': r'\b(bu videoda|merhaba|hoş geldin\w*|bugün size|hadi başlayalım)\b'}

def dil_bul(t):
    tr = len(re.findall(r'[ğışçĞİŞÇ]', t)) + 2 * len(re.findall(r'\b(ve|bir|bu|ama|neden)\b', t.lower()))
    de = len(re.findall(r'[äßÄ]', t)) + 2 * len(re.findall(r'\b(der|die|das|ein|eine|und|nicht)\b', t.lower()))
    return 'tr' if tr > de else 'de'

def puanla(baslik, kanca, tur='short', dil=None):
    dil = dil or dil_bul(baslik + ' ' + kanca)
    b = re.sub(r'#\w+', '', baslik).strip(); bl = b.lower(); kl = kanca.lower()
    p, notlar = 0, []
    def kural(ok, puan, iyi, kotu):
        nonlocal p
        if ok: p += puan
        else: notlar.append(kotu)
    # BAŞLIK (60)
    n = len(re.sub(r'[\U0001F300-\U0001FAFF\u2600-\u27BF]', '', b).strip())
    kural(25 <= n <= (60 if tur == 'short' else 70), 10, '', f'Başlık {n} karakter: 25–{60 if tur=="short" else 70} arası olmalı (telefonda ~40 karakter görünür).')
    kural(bool(re.search(r'\d', b)), 8, '', 'Başlıkta rakam yok (yıl, sayı, miktar dikkat çeker).')
    kural(bool(re.search(MERAK[dil], bl)) or '…' in b, 12, '', 'Merak boşluğu yok (neden/kim/kimse/gizli/aslında…).')
    kural(bool(re.search(DUYGU[dil], bl)) or bool(re.search(r'\b(aber|doch|und|ama|fakat|ve|sonunda)\b', bl)), 10, '', 'Duygu ya da çelişki yok (ölüm, ihanet, tuzak… ya da "X – aber/ama Y").')
    kural(bool(re.search(r'\b[A-ZÄÖÜÇĞİŞ]{3,}\b', b)) or bool(re.search(r'[\U0001F300-\U0001FAFF]', b)), 5, '', 'Vurgu yok: tek bir kelimeyi BÜYÜK yaz ya da bir emoji ekle.')
    kural(len(re.findall(r'\b[A-ZÄÖÜÇĞİŞ]{3,}\b', b)) <= 2, 5, '', 'Çok fazla BÜYÜK harf: en fazla 1–2 kelime.')
    kural(not re.search(r'[.!]$', b.replace('😱','').replace('😳','').strip()) or '…' in b, 5, '', 'Başlık nokta ile bitiyor: cevabı vermiş gibi duruyor, "…" ya da soru daha iyi.')
    kural(tur != 'short' or '#shorts' in baslik.lower(), 5, '', '#shorts etiketi yok.')
    # KANCA (40)
    kel = len(kanca.split())
    lim = 8 if tur == 'short' else 14
    kural(0 < kel <= lim, 8, '', f'Kanca {kel} kelime: en çok {lim} (Short: ilk 2 saniye).')
    kural(not re.match(r'^\s*\d{3,4}\.', kanca), 4, '', 'Kanca tek başına yılla başlıyor ("1453."): paradoksla başla, yılı sonra ver.')
    kural(not re.search(BOS[dil], kl), 8, '', 'Kanca boş girişle başlıyor ("bu videoda", "merhaba"…): doğrudan olayla başla.')
    kural(bool(re.search(r'\d', kanca)) or bool(re.search(MERAK[dil], kl)) or len(set(re.findall(r'\w{4,}', kl))) < len(re.findall(r'\w{4,}', kl)), 10, '', 'Kancada rakam ya da merak kelimesi yok.')
    kural(bool(re.search(DUYGU[dil], kl)) or '?' in kanca or bool(re.search(r'\b(aber|doch|und|ama|fakat|ve)\b', kl)), 10, '', 'Kancada çatışma yok (ama/aber, soru ya da duygu kelimesi).')
    return p, notlar, dil

if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--baslik'); ap.add_argument('--kanca', default=''); ap.add_argument('--tur', default='short')
    ap.add_argument('--dil'); ap.add_argument('--dosya'); ap.add_argument('--metin')
    a = ap.parse_args()
    if a.dosya:
        t = open(a.dosya).read()
        m = re.search(r'\*\*Başlık:?\*\*:?\s*```\s*(.+?)\s*```', t, re.S) or re.search(r'Başlık[^\n]*\n```\n(.+?)\n```', t, re.S)
        a.baslik = m.group(1).strip() if m else ''
    if a.metin:
        k = ''
        for c in re.split(r'(?<=[.!?…])\s+', open(a.metin).read().strip()):
            k = (k + ' ' + c).strip()
            if len(k.split()) >= (4 if a.tur == 'short' else 10): break
        a.kanca = k
    p, notlar, dil = puanla(a.baslik or '', a.kanca, a.tur, a.dil)
    print(f'PUAN {p}/100  ({dil}, {a.tur})\n  başlık: {a.baslik}\n  kanca : {a.kanca}')
    for n in notlar: print('  - ' + n)
    print('  Sonuç: ' + ('hazır' if p >= 75 else 'düzelt' if p >= 55 else 'zayıf, yeniden yaz'))
