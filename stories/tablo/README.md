# Uzun videolar: tablo yorumları (Almanca)

Referans linkleri: https://claude.ai/artifact/RsDrLU1sRLZom4pWxLbdoF (slug `c95e6f91-60cf-4e4a-b28e-e4b343fe202a`, db koleksiyonu `refs`: url, note, at, seen).
"Linkleri izle" denince: `db_list` ile `refs` oku, `seen:false` olanları `yt-dlp` ile scratchpad'e indir, kare kare incele
(yakınlaştırma, detay vurgusu, kurgu, yazı, ses), sonra `db_write` ile `seen:true` yap.
Referanslardan sadece teknik öğrenilir; metin ve görüntüleri kopyalanmaz. Tablolar müzelerin kamu malı taramalarından.
Bu referanslar günlük Shorts'ta kullanılmaz.

## Kurallar (kullanıcıdan)
- Kan ve vahşet tablonun konusuysa gösterilebilir; yaş sınırını kullanıcı YouTube'da koyar (karışma).
- Uzun tablo videoları **yatay 16:9** (1920×1080). Dikey değil.
- Anlatım **duygulu** olmalı: kanca, insan hikâyesi, sonda kişisel bir ders/soru. Referansın tonu alınır, cümleleri birebir kopyalanmaz.
- Okunmayan detayı (ör. silik imza) işaretleme.
- Doğrulanamayan alıntıları kullanma.
- Araç: `tools/build_painting.py DIR shots.json` (`"size":[1920,1080]`).

## Haftalık uzun video (2026-12-14'ten itibaren)
- Haftada 2 uzun video (Almanca, yatay): Pazartesi ve Perşembe, otomatik görev.
- Konular sırayla `QUEUE.md`'den; kaynak "Tablonun Sesi" kanalı.
- Anlatıcının yorumları ve detay okumaları alınır ama kendi cümlelerimizle yazılır, üstüne kendi yorumumuz eklenir.
  Birebir çeviri, kaynağın görüntüsü ya da kurgusu kullanılmaz (telif).
- Uydurma hikâye "uydurma" diye etiketlenmez; "Stell dir vor…" çerçevesiyle anlatılır.
- Adımlar: `PRODUKTION-UZUN.md`. Shorts referansı değildir.
