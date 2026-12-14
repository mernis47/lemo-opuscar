# Günlük üretim: Tarihin tuzakları (Miniature Dossier)

Her gün **1 Almanca + 1 Türkçe** video, **farklı konular** (`THEMEN.md`). Örnek ve referans: `teutoburg/`
(Die Varus-Falle). Stil: `my-styles/miniature-dossier/STYLE.md` (değiştirme).

## Sabit kurallar
- Kullanıcıyla Türkçe, kısa konuş. İzin isteme, yap. Kan/vahşet yok, çocuk kurban yok.
- **En ucuz yol, kaliteli:** video klip (Kling vb.) YOK. Hareket kodla (`animate.py`). Video başına
  **en çok 7 resim** (50 kredi/resim) + 1 anlatım (~150–200) + 1 kısa alıntı sesi (~5) ≈ **550 kredi**.
  Bir resimden 2–4 farklı çekim kes (zoom/kaydırma). Stop-motion ara pozu sadece birkaç büyük figürün
  olduğu sahnede (taş duvar gibi) işe yarar; kalabalıkta YAPMA (arkadakiler oynamaz, titrer).
- Gerçek, belgeli olaylar. Emin olmadığın sayı/ad yazma. TTS metninde sayılar **yazıyla**
  (neun, dokuz); ekranda `capmap` ile rakama çevrilir. Yıllar ekranda "9 n. Chr." / "MÖ 480" gibi açık.
- Müzik 0.2 + sidechain (build içinde). Ses ~-15 LUFS.
- Sadece `claude/adoring-babbage-ouwjlf` dalı. Commit sonu:
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ve
  `Claude-Session: https://claude.ai/code/session_011R3aMDeKvmF2zoAjpkeP1L`. `build/` klasörünü sil, commit etme.

## Altyazı yeri (YouTube Shorts)
- **İki dil için de** varsayılan: çok küçük yazı (`size` 34), kanal adının hemen üstünde (`y` 0.765). Eski videolara dokunma.
  `part.json`'a `cap` ekleme; kullanıcı küçük ve aşağıda istiyor ("insan ekranı izlemek istiyor").
- Alt %20 (kanal adı, başlık) ve sağ şerit (butonlar) boş kalmalı.

## Yükleme paneli (sabit sayfa)
Kullanıcı her şeyi tek sabit sayfadan alır: https://claude.ai/artifact/6fJ5vVsSSkU9X3Dok3gVfJ (slug `2dd67c48-b285-40a7-a651-db6966cd4435`).
Videolar sayfada oynar, video ve kapak indirilir, başlık/açıklama/etiket kopyalanır, her videonun yanında "Yüklendi / Yüklenmedi" düğmesi var.
Yeni videolar bitince (YUKLEME.md ve THEMEN ✅ yazıldıktan sonra):
1. `python3 tools/panel.py` (panel/ klasörünü üretir; videoları <32 MB'a sıkıştırır).
2. `get_artifact` ile sürümü al, `publish_files` ile slug'a patch: `index.html` + yeni `<klasör>.mp4` + `<klasör>.jpg` (eskilere dokunma). Bir çağrıda en fazla 64 MB.
3. Sohbette uzun metin yazma: kısa rapor + panel linki. Başlık/açıklama/etiketler panelde.

**Referans videolar ayrı sayfada** (https://claude.ai/artifact/RsDrLU1sRLZom4pWxLbdoF, slug `c95e6f91-60cf-4e4a-b28e-e4b343fe202a`, db `refs`). Sadece UZUN tablo videoları için; günlük Shorts üretiminde KULLANMA.

## Adımlar (her dil için ayrı klasör: `stories/fallen/<slug>/`)
1. **Konu:** `THEMEN.md`'de o dilin sıradaki açık konusu. O gün o dil için video zaten varsa atla.
2. **Metin** `script.txt`: 16–18 satır, ~160–175 kelime (≈75 sn). Yapı:
   - Satır 0 = kanca: yıl + olay + şaşırtıcı sonuç (ilk 3 sn).
   - Kurulum → tuzak nasıl kuruldu (adım adım, somut) → tuzak kapanıyor → sonuç → bugün ne biliyoruz.
   - Bir satır, bir alıntıya giriş (": " ile biter); alıntı ayrı ses (insert) olur.
   - Son satır merak bırakan kısa cümle.
3. **Ses** (Artlist `generate_voiceover`, folderId `01a25253-4751-79fe-8134-f7d2c2e78dfb`):
   - Anlatım: ses **Professor** (voiceId 75), `{"language":"German"|"Turkish","voice_stability":0.5}`,
     metin = script.txt satırları boşlukla birleşik → `audio/vo-raw.mp3`.
   - Alıntı: **Gravity** (113130) erkek / **Hushed** (28) kadın fısıltı → `audio/insert.mp3`.
   - `python3 ../../muenster/tools/prep_vo.py . de|tr <alıntıdan önceki son kelime> 76`
     (kelime iki noktasız yazılır; çıktı vo-final.wav + timing.json).
4. **Resimler** (en çok 7): `generate_batch`, her job `{"type":"image","modelId":2453,
   "settings":{"aspect_ratio":"9:16"},"input":[{"generationId":"01a263ec-e9cb-7017-99dc-e2dc70d4d9fb"}],
   "prompt":"Same handmade miniature diorama style as the reference (clay and felt figures, tilt-shift
   macro, shallow depth of field, moody cinematic light). Scene: … Vertical. No text, no letters."}`.
   Gelen `assetUrl`'leri curl ile `img/<ad>.png` olarak indir. Biri harita/kroki olsun (rota `route` fx).
   Bina/kişi adı, logo, yazı resme koyma; etiketleri kod ekler.
5. **part.json**: `teutoburg/part.json`'u örnek al. `insert_after` = alıntıya giren satır no;
   `lang`; `out`; 22–28 `shots` (her 2–4 sn bir kesme, line/f ile anlatıma bağlı, `z`,`c`, `fx`);
   `sfx`; `texts.<lang>`: `title`, `insert` (uzunsa `|` ile iki satır), `cards` (fact/tag, 4–6 adet,
   tag'ler `y` ile resimdeki yazılara binmesin), `capmap` (sayı kelimeleri→rakam), `end`
   (Soru kartı: DE "Und du?"/"AKTE ZU"/"Folge für die nächste Akte"; TR "Ya sen?"/"DOSYA KAPANDI"/
   "Sonraki dosya için takip et").
   fx türleri `animate.py` başında: rain, fog(thin), flicker(pts), dust, route(pin), strip, spears,
   ring, glint, flash, punch, vignette, label; kamera `bob` (yürüyüş), `shake`; `frames` (stop-motion).
   Kalabalık yürüyüşü = `bob` + ileri kamera, ara poz değil.
6. **Montaj:** `ln -sfn ../../muenster/part01/kit kit` sonra
   `python3 /home/user/lemo-opuscar/my-styles/miniature-dossier/tools/build_dossier.py . part.json`
   (~10 dk, arka planda). 8–12 kare + son kart kontrol et: altyazı taşmıyor, kartlar üst üste binmiyor,
   efektler doğru yerde. Gerekirse düzelt, tekrar.
7. **Kapak (kanca kapağı)** `cover.json` yaz, sonra
   `python3 ../../../my-styles/miniature-dossier/tools/make_cover.py cover.json` (örnek: `halic/cover.json`,
   `teutoburg/cover.json`). Kurallar: en dramatik resim; üstte kırmızı etiket (yer · yıl);
   3 satır DEV yazı, en fazla 3 kelime/satır, şok eden kelime sarı kutuda (sayı ya da fiil:
   "15.000 / SOLDATEN / SPURLOS!", "GEMİLER / KARADAN / YÜRÜDÜ!"); altta merak cümlesi
   (cevabı vermeyen, "…donup kaldı", "…war der Verräter"); kırmızı damga (GEHEIMAKTE / GİZLİ DOSYA);
   ana nesne yazının altında kalırsa `shift` (px) ile resmi aşağı kaydır, `arrow` ile ona ok koy.
   Küçültülmüş halini kontrol et: yazı binmiyor, ana nesne görünüyor, telefonda okunuyor.
8. **YUKLEME.md:** başlık = en güçlü kanca, büyük harfli tek vurgu kelime + merak boşluğu + 😱 + #shorts
   (≤ 80 karakter, cevabı verme: "Gemiler KARADAN yürüdü… Bizans sabah uyanınca donup kaldı 😱").
   Açıklamanın ilk satırı ikinci kanca (soru), sonra 3–4 cümle + yorum sorusu + hashtag;
   etiketler ~15–18 (aranan isimler + "tarihin sırları"/"rätsel der geschichte" gibi geniş terimler);
   ayarlar (Çocuklara özel değil · Eğitim · Yapay içerik: Evet).
9. `THEMEN.md`'de konuyu ✅ tarih + klasörle işaretle. Commit + push.
10. **Teslim:** `SendUserFile` ile iki video + iki kapak (`status: proactive`). Sohbette her dil için
    başlık, açıklama, etiketler kopyalanabilir kod bloklarında. Kısa Türkçe rapor: konu, süre, harcanan
    kredi, kalan kredi (`get_balance`).

## Başlık + kanca kontrolü
script.txt ve YUKLEME.md yazılınca: `python3 .claude/skills/yt-baslik-kanca/hook_puan.py --dosya DIR/YUKLEME.md --metin DIR/script.txt --tur short`. 75 altı → başlığı düzelt (kanca metin aşamasında, ses üretilmeden önce).
Konu seçimi: ayda bir `/yt-viral-analiz` ile benzer kanalların outlier'larına bak, THEMEN.md'ye ekle.
