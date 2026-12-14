# Uzun tablo videosu – üretim adımları (Almanca, yatay 16:9)

Haftada 2 video (Pazartesi, Perşembe). Sıra: `QUEUE.md`, ilk ⬜.

1. **Kaynak videoyu indir ve izle:** `yt-dlp` ile `QUEUE.md`'deki ID. Whisper ile Türkçe metni çıkar, kareleri incele:
   hangi tablo, hangi detaylar, hangi yorum, hangi kanca, hangi ders.
2. **Doğrula:** Gerçekler (tarih, müze, olaylar, alıntılar) web'de kontrol edilir. Doğrulanamayan alıntı/olay kullanılmaz.
3. **Metin (Almanca, ~3–4 dk):** Kaynağın yorumları ve detay okumaları alınır, **kendi cümlelerimizle** yeniden yazılır
   (birebir çeviri yok – telif). Üstüne kendi katkımız:
   - Kanca cümlesi (ilk 5 sn)
   - Detaylar + anlamları ("vielleicht", "als ob" ile yorum olarak)
   - Duygusal bir insan hikâyesi. "Uydurma/erfunden" diye ETİKETLENMEZ (kullanıcı isteği), ama gerçek tarih gibi de sunulmaz:
     "Stell dir vor…", "Vielleicht war es so…" çerçevesiyle anlatılır; gerçek kişilere uydurma olay/alıntı yüklenmez.
   - Sonda kişisel ders/soru
4. **Tablo görüntüsü:** Kaynağın videosu/kareleri KULLANILMAZ. Müze / Wikimedia kamu malı tarama indirilir,
   Artlist "Nano Banana 3 Upscale 4K" ile büyütülür (200 kredi). Hikâye sahneleri: tablonun tarzında 3–4 resim (50'şer kredi).
5. **Ses:** Professor (voiceId 75), German, stability 0.3, `[softly]` gerekirse. Zamanlama: `scratchpad/tvo.py` mantığı (whisper).
   Müzik: Artlist generate_music (300) ya da önceki parça.
6. **Montaj:** `tools/build_painting.py DIR shots.json` – `"size":[1920,1080]`, letterbox, kamera anahtarları, ring/gaze/card/label,
   stills (+flicker), xfade, dim. Okunmayan detay işaretlenmez. Altyazılar küçük, alt ortada.
6b. **Başlık + kanca kontrolü:** script.txt yazılınca ve YUKLEME.md yazılınca `/yt-baslik-kanca` (hook_puan.py --tur uzun). 75 altı → düzelt.
7. **Kapak 1280×720** (kanca yazısı + kırmızı halka), `YUKLEME.md` (başlık, açıklama, etiketler; `<!-- date: YYYY-MM-DD -->`).
7c. **ZORUNLU puan:** `python3 .claude/skills/yt-baslik-kanca/puanla.py DIR --tur uzun` (kapak için cover-meta.json + "goz"). 75+ olmadan panele koyma.
8. **Panel:** `stories/fallen/` içinde symlink (`ln -sfn ../tablo/<dir> <dir>`), `python3 tools/panel.py`, publish_files
   (slug 2dd67c48-b285-40a7-a651-db6966cd4435; mp4 < 32 MiB).
9. Repo: mp4 > 95 MB ise crf 22 ile sıkıştır. Commit + push. `QUEUE.md`'de ✅ işaretle.
10. Kullanıcıya kısa Türkçe rapor: konu, süre, kredi, panel linki.
