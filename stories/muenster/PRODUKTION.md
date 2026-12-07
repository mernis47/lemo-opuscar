# Günlük Part üretimi (Die Gezählten)

Kullanıcı kararları: hareketli klip YOK (Kling yok). Anlatıcı Professor. Her gün otomatik üret ve YouTube'a Short olarak yükle, dikkat çekici kapakla, başlıkta "PART N".

Şablon: `part01/` (kopyala → `partNN/`). Aynı klasör yapısı: img/ audio/ build/ kit/.

1. **Metin:** `PART-NN.md` yaz (SERIE.md planı, FIGUREN.md, STAND.md). 130–145 kelime, sayılar yazıyla, her cümleye [SES]. Bitince FIGUREN.md ve STAND.md güncelle.
2. **Ses:** Artlist generate_voiceover, Professor (voiceId 75), {"language":"German","voice_stability":0.55}, folderId 01a25253-4751-79fe-8134-f7d2c2e78dfb. Fısıltı/alıntılar ayrı: Hushed (28). Part 1'deki gibi: indir → duraklar kısalt (keep .22 s) → atempo ≤1.10 → faster-whisper kelime zamanları → `audio/timing.json`. Hedef toplam ≤ 58 s + 1,9 s kapanış kartı.
3. **Resimler:** generate_batch, 9 resim, modelId 2453, aspect 9:16. Input: B4 stil ref (dış 910c03a0-f280-41cc-9283-7a724ced48d8 / iç 861abf7b-4db1-4b5c-8ec4-395043b1d697) + karakter ref (Lena: generationId 01a2525e-97b8-70ab-9916-b9a333e770ed). Prompt kalıbı part01 ile aynı (beyaz yuvarlak kafa, siyah çubuk uzuvlar, beyaz eldiven, hardal parka...). Yeni karakter ilk göründüğünde onun da referans resmini kaydet (FIGUREN.md'ye generationId yaz).
4. **Kurgu:** `build/video.py` çekim listesini (S) yeni zamanlara göre yaz, her çekim ≤3 s, zoom/pan/shake. `build/subs.py` (düzeltme sözlüğü + başlık "PART N", büyük yazılar). `build/mix.py` SFX zaman çizelgesini metne göre yeniden yaz: anlatıda geçen HER şeyin sesi (sentez: core/audio/sfx.py + kit). Müzik 0.2 + sidechain.
5. **Kontrol:** kontak sayfası (16 kare) ve ses yüksekliği (~-15 LUFS); süre ≤ 59 s.
6. **Kapak:** `build/cover.py` (PART N, DIE GEZÄHLTEN, tek satır kanca, 00:13 rozeti; o bölümün en güçlü yüz resmi).
7. **Yükleme:** crf 25 +faststart → git plumbing ile `videos` dalına `gezaehlten_partNN.mp4` ve `gezaehlten_partNN_cover.jpg`. Metricool blogId 7775285, YouTube type "short", privacy public, category FILM_ANIMATION, madeForKids false, isAiGeneratedContent true, videoThumbnailUrl = kapak. Başlık: "PART N – <kanca> 😨 | Die Gezählten #shorts". Saat: her gün **21:00 Europe/Berlin**.
8. Commit + push (claude/adoring-babbage-ouwjlf), MP4'ü SendUserFile ile gönder, Türkçe kısa rapor.

Kurallar: kan/vahşet yok, çocuk kurban yok; stil/ses/müzik kaynağını kullanıcı demeden değiştirme. Bütçe ~650 kredi/Part.
