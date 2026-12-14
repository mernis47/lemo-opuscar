---
name: yt-viral-analiz
description: Rakip ya da örnek YouTube kanallarında ortalamanın çok üstünde tutan videoları (outlier) bulur ve neden tuttuklarını çözer (konu, başlık kalıbı, kanca, kapak). Yeni konu seçerken, konu listesi doldururken ya da "ne tutuyor" sorusunda kullan.
---
# Viral / outlier analizi

1. Kanalları belirle (kullanıcının verdiği ya da konuya uygun 3–5 kanal). Aramayla da olur.
2. Çalıştır (kredi harcamaz, sadece yt-dlp):
   ```
   python3 .claude/skills/yt-viral-analiz/outlier.py KANAL_URL ... --tab shorts --n 60
   python3 .claude/skills/yt-viral-analiz/outlier.py --ara "geschichte rätsel" --n 40
   ```
   `kat` = videonun izlenmesi / kanalın medyan izlenmesi. 3x ve üstü = outlier.
   Aramada sıralama izlenmeye göre. Shorts sekmesi sayfadan okunur (ilk ~48 Short).
3. İlk 5–10 outlier için: başlığı, ilk 3 saniyeyi (gerekirse `yt-dlp` ile indirip ilk kareler + whisper) ve kapağı incele.
4. Rapor (kısa, Türkçe), her outlier için: konu · başlık kalıbı · kanca cümlesi · neden tuttu (merak boşluğu, rakam, şok, duygu, tanıdık isim).
5. Sonuç: bizim konu listesine eklenecek 3–5 öneri (THEMEN.md / QUEUE.md). Kopyalama yok: kalıbı al, konu ve metin bizim.
