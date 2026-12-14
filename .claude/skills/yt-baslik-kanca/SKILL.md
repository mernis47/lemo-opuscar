---
name: yt-baslik-kanca
description: Bir videonun başlığını ve kancasını (ilk cümle, ilk 3 saniye) yayından önce 0-100 puanlar, zayıfsa 3 daha güçlü alternatif yazar. Her Short ve uzun video için YUKLEME.md yazıldıktan sonra, yüklemeden önce kullan.
---
# Başlık + kanca puanı

1. Puanla (kredi yok):
   ```
   python3 .claude/skills/yt-baslik-kanca/hook_puan.py --dosya DIR/YUKLEME.md --metin DIR/script.txt --tur short
   python3 .claude/skills/yt-baslik-kanca/hook_puan.py --baslik "..." --kanca "..." --tur uzun --dil de
   ```
   75+ hazır · 55–74 düzelt · altı yeniden yaz. Puan kurallara dayalı bir ön kontrol; son karar içerik.
2. 75 altıysa: listedeki eksiklere göre 3 alternatif başlık (ve gerekirse kanca) yaz, her birini tekrar puanla, en yükseğini YUKLEME.md'ye koy.
   Kanca değişirse ses yeniden üretilir (kredi), o yüzden kanca metin aşamasında kontrol edilir: script.txt yazılır yazılmaz puanla.
3. Kurallar (puanın arkasındaki mantık):
   - Telefonda ~40 karakter görünür: en güçlü kelime başa.
   - Rakam + merak boşluğu + duygu = tıklama. Cevabı başlıkta verme.
   - Tek kelime BÜYÜK ya da tek emoji; fazlası spam gibi durur.
   - Kanca: 14 kelimeyi geçmez, selam/giriş yok, ilk cümlede çatışma ("… Aber …", soru, rakam).
   - Başlık kapaktaki yazıyı tekrar etmez, tamamlar.

## Kapak puanı
```
python3 .claude/skills/yt-baslik-kanca/kapak_puan.py DIR/cover.json "BAŞLIK" --goz yuz,ozne,temiz,kontrast
```
Önce kapağı tam boy ve 120 px genişlikte (akıştaki boyut) yan yana çiz, gözle bak; `--goz`a sadece gerçekten geçen maddeleri yaz.
Kurallar: kapak başlığı TEKRAR ETMEZ, tamamlar (başlık = olay, kapak = şaşırtıcı rakam/ayrıntı) · büyük yazıda rakam ·
en çok 6 kelime · halka/ok ana nesnede · damga nesneye binmez (yer yoksa damgayı kaldır) · alt cümle "…" ile biter. 75+ hazır.

## Her video için zorunlu (panelden önce)
`python3 .claude/skills/yt-baslik-kanca/puanla.py DIR --tur short|uzun` → DIR/PUAN.json. İki puan da 75+ olmadan panele koyma.
Panel puanları her videonun yanında gösterir. Bekleyen (yüklenmemiş) videolar da yeniden puanlanır.
