# Günlük Part üretimi (Die Gezählten / Sayılanlar)

Kullanıcı kararları:
- Hareketli klip YOK (Kling yok). Sadece resim ve kamera hareketi.
- Anlatıcı Professor.
- Dizi **Lost tarzı** gizem ve hayatta kalma hikâyesi: incil `KURS-LOST.md`.
- Her bölüm heyecanlı, merak uyandıran bir sonla bitmeli.
- Her gün iki dil:
  - **Almanca** "Die Gezählten" (kanal Schattenchronik).
  - **Türkçe** "Sayılanlar".

Şablon: `part02/` ve `part02-tr/`. Araçlar `tools/` altında.

1. **Metin:** `PART-NN.md` yaz.
   - Kaynaklar: KURS-LOST.md (bölüm formülü ve Book 1 planı), FIGUREN.md, STAND.md.
   - Yapı: hook → olay → (Part 3'ten itibaren iki bölümde bir 2–3 cümlelik "VORHER" flashback) → gizem → cliffhanger.
   - Uzunluk ve yazım: 130–150 kelime, sayılar yazıyla, her cümleye [SES] notu.
   - Kayıt: `partNN/script.txt`, satır başına bir cümle.
   - Türkçesi: `partNN-tr/script.txt`, satır sayısı aynı olmalı.
   - Bitince FIGUREN.md, STAND.md ve KURS-LOST.md'deki gizem tahtasını güncelle.
2. **Ses (iki dil):** Artlist generate_voiceover.
   - Ayarlar: Professor (75), {"language":"German"/"Turkish","voice_stability":0.55}, folderId 01a25253-4751-79fe-8134-f7d2c2e78dfb.
   - Ölülerin sesi ya da fısıltı: Hushed (28), dosya adı `audio/insert.mp3`.
   - Ana metin `audio/vo-raw.mp3` olarak kaydedilir.
   - Ardından: `python3 ../tools/prep_vo.py partNN de <insert_after>` (Türkçe için `partNN-tr tr`).
3. **Resimler:** generate_batch, 9 resim, modelId 2453, aspect 9:16.
   - Stil ref: B4 dış 910c03a0-f280-41cc-9283-7a724ced48d8 veya iç 861abf7b-4db1-4b5c-8ec4-395043b1d697.
   - Karakter ref'leri FIGUREN.md'de; Lena: 01a2525e-97b8-70ab-9916-b9a333e770ed.
   - Resimler Almanca klasöre (`partNN/img/`) kaydedilir; `partNN-tr/img` buna symlink.
   - Resimde yazı olmasın (sayılar PIL ile).
4. **Kurgu:** `partNN/part.json` yaz (part02 örneği): shots, sfx, texts (de/tr), music_gaps.
   - Anlatıda geçen HER şeyin sesi olsun.
   - Çalıştır: `python3 ../tools/build.py partNN partNN/part.json`, ardından aynı komut `partNN-tr` için.
5. **Kontrol:** iki video için kontak sayfası (18 kare): altyazı senkronu ve resimler. Ses ~-15 LUFS. Süre ≤ 65 s.
6. **Kapak:** `python3 ../tools/cover_de.py N bg.png face.png "satır1" "satır2" partNN/cover-partNN.jpg`; Türkçesi `cover_tr.py` ile `partNN-tr/kapak-partNN.jpg`.
7. **Yükleme paketi (Metricool KULLANILMIYOR, limit doldu; kullanıcı elle yükler):**
   - Sıra: önce Almanca video, sonra Türkçe video.
   - Sonra her ikisi için `YUKLEME-PART-NN.md` yaz (örnek: YUKLEME-PART-02.md). İçinde başlık, açıklama, etiketler, ayarlar ve kapak/video yolu olsun.
   - Almanca başlık: "PART N – <kanca> 😨 | Die Gezählten #shorts".
   - Türkçe başlık: "PART N – <kanca> 😨 | Sayılanlar #shorts".
8. **Kapanış:** commit + push (claude/adoring-babbage-ouwjlf). SendUserFile ile sırayla gönder: Almanca MP4 + kapak, Türkçe MP4 + kapak, YUKLEME-PART-NN.md. Başlık, açıklama ve etiketleri sohbette kopyalanabilir şekilde de yaz.

Kurallar:
- Kan ve vahşet yok, çocuk kurban yok.
- Stil, ses ve müzik kaynağını kullanıcı demeden değiştirme.
- Bütçe ~1.000 kredi/Part (iki dil).
