# Uzun videolar: tablo yorumları (Almanca)

Referans linkleri: https://claude.ai/artifact/RsDrLU1sRLZom4pWxLbdoF (slug `c95e6f91-60cf-4e4a-b28e-e4b343fe202a`, db koleksiyonu `refs`: url, note, at, seen).
"Linkleri izle" denince: `db_list` ile `refs` oku, `seen:false` olanları `yt-dlp` ile scratchpad'e indir, kare kare incele
(yakınlaştırma, detay vurgusu, kurgu, yazı, ses), sonra `db_write` ile `seen:true` yap.
Referanslardan sadece teknik öğrenilir; metin ve görüntüleri kopyalanmaz. Tablolar müzelerin kamu malı taramalarından.
Bu referanslar günlük Shorts'ta kullanılmaz.

## Kurallar (kullanıcıdan)
- Uzun tablo videoları **yatay 16:9** (1920×1080). Dikey değil.
- Anlatım **duygulu** olmalı: kanca, insan hikâyesi, sonda kişisel bir ders/soru. Referansın tonu alınır, cümleleri birebir kopyalanmaz.
- Okunmayan detayı (ör. silik imza) işaretleme.
- Doğrulanamayan alıntıları kullanma.
- Araç: `tools/build_painting.py DIR shots.json` (`"size":[1920,1080]`).
