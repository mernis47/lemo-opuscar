# AUTOPILOT – Schattenchronik (Almanca YouTube kanalı)

Bu dosya kalıcı hafızadır (lemo-opuscar `studio` dalı). 6 Ara 2026'da makine değişti, eski cas-studio/mardin altyapısı silindi; yeni altyapı lemo-opuscar kütüphanesi.

## Kullanıcı kuralları
- Türkçe, kısa, soru sorma, izin isteme ("yap git").
- Başlık/açıklama düz yazı. Almanca video.
- Güvenlik: gerçek ve kaynaklı (Wikipedia), kan/vahşet yok, kurban fotoğrafı yok, çocuk kurbanlı vaka yok; ölüm anlatılır, gösterilmez. Sadece CC/PD/lisanslı malzeme. isAiGeneratedContent=true.
- YENİ (6 Ara): DUYGUSAL konular (sadakat, fedakârlık, kavuşma, umut). Müzik DUYGUSAL PİYANO (kısık, ciddi). Ağlama sahnelerinde karakterlerin yüzü üzgün (kaşlar aşağı-içe, ağız ters kavis) ve gözyaşı akar.
- Altyazı küçük: dikey fs≈68 Y≈1340 (1080x1920), tek tek kelime/kısa satır, beyaz + az sarı vurgu.
- Renk: doygun, sıcak, hafif vinyet. Kamera sürekli hareketli, cümle başına 2–3 görüntü.
- Her bitmiş video SendUserFile ile gönderilir.
- Yayın (Europe/Berlin): hafta içi 16:00 ve 19:00; cumartesi-pazar 12:00 ve 18:00. Metricool blogId 7775285, YouTube short, category EDUCATION, madeForKids=false, privacy public.
- Barındırma: lemo-opuscar `videos` dalı, raw.githubusercontent.com/mernis47/lemo-opuscar/videos/<dosya>, crf 25 +faststart. Metricool zaman aşımı verirse bir kez tekrar dene.
- mardin-3d-studio push 403 → kalıcı her şey bu `studio` dalına.

## Konu listesi (duygusal öncelik)
1. Hachiko – 9 yıl istasyonda bekleyen köpek (1925–1935, Shibuya)
2. Weihnachtsfrieden 1914 – cephede Noel ateşkesi
3. Greyfriars Bobby (kaynaklarda kısmen efsane, dikkat)
4. Tunnel 57 (1964, Berlin) – ailelere kavuşma
5. Violet Jessop – üç gemi kazasından sağ çıkan hemşire
6. Harrison Okene – 3 gün deniz dibinde hava cebinde
7. Hiroo Onoda – 29 yıl ormanda
8. Strazburg dans vebası (1518)

## Yayınlananlar
- 6 Ara 12:00 Schabowski (Short), 15:00 Die Ballonflucht (uzun), 18:00 Mauersprung (Short)

## İZİN
- Kullanıcı: "hep izinlisin, izin isteme, yap". Her işi sormadan yap.
- mardin-3d-studio (mernis4747 hesabı) push 403: Claude GitHub App o hesapta kurulu değil, bunu ancak kullanıcı düzeltebilir. Kalıcı her şey lemo-opuscar (mernis47) studio dalına.

## GÜNCEL TARZ KARARI (kullanıcı, 7 Ara)
- Yeni tarz STICKMAN. Üretim ayrı bir oturumda yapılıyor ("Stickman video director GitHub", session_011R3aMF8aqTZL9YrDaKAHTM).
- Artlist kredileri bitene kadar Stickman tarzıyla devam edilecek, krediler bitince 3D tarza dönülecek.
- Pastel boya (crayon) tarzı kullanılmayacak.
- Bu oturumdaki günlük görev çift üretim olmasın diye kapalı.

## GÜNLÜK UZUN VİDEO (kullanıcı, 7 Ara)
- Her gün 19:00 (Europe/Berlin) bir yatay video, YouTube type "video" (Short değil). Günlük görev 10:13'te çalışır (trig_01SWv6TmdD4DSSBHFjdeUe3b).
- Süre artık ~3 dakika (1 dk değil). Hayatımızdan daha çok örnek ve benzetme. Karakterler daha canlı: farklı kişiler, mimikler (üzgün, mutlu, şaşkın, gözyaşı).
- Kullanıcı uzun bir referans video atarsa: o gün onun aynısını yap ve onu at (konu, yapı, tarz aynı; müzik demucs ile ayrılabilir, kullanıcı telif yok diyor).
- 8 ve 9 Ara zaten dolu (1 dk'lık Elefant, Zeigarnik). 3 dakikalık seri 10 Ara'da başlar: Pygmalion.

## GÜNLÜK SHORT (kullanıcı, 7 Ara)
- Her gün 1 Short, en yoğun saatten 10 dk önce. Metricool en iyi saat: her gün 16:00 → Short 15:50 (Europe/Berlin), YouTube type "short".
- Tarz: STICKMAN (kullanıcının örnek kareleri: resimli oda arka planı, yuvarlak beyaz kafalı çöp adamlar, renkli kıyafet). Eski low-poly 3D değil.
- GÖRSEL (kullanıcı 7 Ara seçti): Artlist RESİM. SES DE ARTLIST (kullanıcı 7 Ara: "anlatıcı sesi çok kötü, artlistten ses kullan"; edge-tts KULLANMA). Kodla çizim kullanıcı beğenmedi ("hiç güzel değil").
  - Resim: Artlist generate_batch, modelId 2453 (Nano Banana 2 Lite I2I), settings {"aspect_ratio":"9:16"}, 50 kredi/resim, ~8 resim = ~400 kredi. folderId 019fd0ba-1281-70be-86ee-1aefab020e09.
  - B4 stil referansı input {assetId}: dış mekân 910c03a0-f280-41cc-9283-7a724ced48d8, iç mekân 861abf7b-4db1-4b5c-8ec4-395043b1d697.
  - Her prompta stil kilidi: "Use the attached illustration ONLY as a drawing-style reference. ... Refined full-color 2D hand-drawn story illustration with clear black ink contours, broad painted color fields, simple cel shadows, subtle texture, readable foreground/midground/background. Characters: plain circular white heads, tiny black dot eyes, minimal mouth, single-line torso, black stick limbs, rounded WHITE cartoon gloves outlined black. No photorealism, no 3D, no text, no captions, no watermark."
  - İndirme: get_generation_status sonrası assetUrl'i curl ile al (transcript jsonl'den regex). Resimler page/art/ içine (render sunucusu sadece page klasörünü görür).
  - Şablon: films/isdal/page/main.js (PLAN: satır başına çerçeveler [img,u,v,z0,z1,du,dv], her çekim ≤3 sn, beyaz flaş geçiş, üst başlık TIT, alt kelime altyazı, lib2d sp=30).
  - Ses: Artlist generate_voiceover voiceId 224905, settings {"language":"German","voice_stability":0.55}, satır başına ~8–17 kredi (paralel çağrı çalışır). asr.py; tim.py 0.4 0.3 2.5 (+gaps.json). Süre ≤59 sn.
  - SAYILAR YAZIYLA (kullanıcı: "sayıları güzel söyleyemiyor"): Artlist metninde rakam KULLANMA. 1970 → "neunzehnhundertsiebzig", 2017 → "zweitausendsiebzehn", 29. → "neunundzwanzigster", 60 % → "sechzig Prozent". Altyazı (lines.json 3. sütun) rakamlı kalabilir.
  - MÜZİK KISIK (kullanıcı: "arkadaki müzik çok yüksek"): miks volume=0.2, sidechaincompress threshold=0.03 ratio=6. Müzik konuşmanın ~20 dB altında olmalı.
  - Render ~2 dk; miks music_ref + sidechain; crf 20.
- KONU: KORKU / SUÇ / ÇÖZÜLMEMİŞ GİZEM (kullanıcı: "korku bir şey bul, cinayet falan"). Gerçek ve kaynaklı, vahşet yok, çocuk kurban yok. Önceden yapılanları TEKRARLAMA (videos dalındaki dosya adlarına bak: phantom_heilbronn, haarmann, kuerten, gladbeck, hinterkaifeck, dagobert, rolex_moerder, somerton, mary_celeste, flannan, djatlow, kaspar_hauser, tanzwut, rosenheim, shipman, oetker, gladow, isdal...).
  - Sıradaki adaylar: Lead Masks (Brezilya 1966), Max Headroom yayın korsanı (1987), Zodiac şifresi 340 (2020 çözüldü), Tamam Shud değil (yapıldı), D. B. Cooper (1971), Jack the Ripper değil (vahşet), Villisca değil (çocuk), Yuba County Five (1978), Elisa Lam değil (görüntü), Bella im Wych Elm (1943), Dyatlov değil (yapıldı), Oak Island Geldgrube, Voynich-Manuskript.
- IKEA-Effekt Short (Metricool 458096975) kullanıcı beğenmedi: TASLAK, private. Phantom von Heilbronn zaten yapılmıştı, iptal.
- 7 Ara 21:15 Frosch Short (kullanıcı acil istedi; yatay videodan dikey, Metricool 458349513, frosch_short.mp4).
- Yayınlanan Short: 8 Ara 15:50 Die Isdal-Frau (Metricool 458190717, uuid 5344126048996904013, isdal_frau_short_v3.mp4, Artlist sesli).
- GitHub'daki kaomei/stickman-video-director (B4 stili) görsel üretimi için kredi istiyor, kullanılmıyor.
- Uzun videolar aynen devam: her gün 19:00, yatay, ~3 dk. Onlarda da ses Artlist voiceId 224905 (kullanıcı edge-tts sesini beğenmedi), müzik kısık (volume 0.2).

## YATAY PSİKOLOJİ SERİSİ (kullanıcı, 7 Ara)
- Kullanıcı referans videoyu istedi: koyu arka plan, düz vektör çizim, kelime kelime beyaz altyazı (anahtar kelimeler turuncu), termometre/sayaç, çöp adam (turuncu kafa).
- Yapı: benzetme/hikâye → "Psychologen nennen das …" → günlük örnekler → kapanış sorusu. Gerçek bilgi; efsaneyse videoda söyle.
- Format: YATAY 1920x1080, şimdilik KISA (1,5–3 dk), YouTube'a NORMAL VİDEO (type "video"), Short DEĞİL. Amaç: 4000 saat izlenme. Sonra 8–12 dk uzun videolara geçilecek.
- Müzik: hep aynı referans müzik (films/frosch/music_ref.wav, kullanıcı "telif yok" dedi). Ses: Artlist voiceId 224905. Görsel: kodla Canvas2D (kredi yok).
- Şablon: films/frosch/page/main.js (sahneler bölümünü değiştir). Kapak: thumbpage (window.THUMB), 1280x720, videoThumbnailUrl.
- Planlananlar: 7 Ara 19:00 Frosch, 8 Ara 19:00 Elefant, 9 Ara 19:00 Zeigarnik (hepsi type video + kapak).
- Konu sırası (kullanıcı: 10'dan geriye): 9 Pygmalion (Rosenthal 1968), 8 Spotlight (Gilovich 2000), 7 Anker (Kahneman/Tversky 1974), 6 Sunk Cost/Concorde, 5 Hedonische Tretmühle (Brickman 1978), 4 Marshmallow (Mischel 1972; zayıf replikasyonu söyle), 3 Dunning-Kruger/McArthur Wheeler 1995, 2 Zuschauereffekt (Darley & Latané 1968 duman deneyi), 1 Asch 1951.

## TARZ KURALI (kullanıcı, 7 Ara)
- Kullanıcı söylemeden görsel tarzı, ses ya da müzik kaynağını ASLA değiştirme.
- 7 Ara: Kullanıcı pastel boya (crayon) videolarını PAYLAŞMA dedi. Hachiko, Weihnachtsfrieden ve Shipman Metricool'da taslağa çekildi (draft, private). Crayon tarzı kullanma. Günlük görev durduruldu, kullanıcı kararını bekliyor.
- (eski not) crayon-book tarzı bir denemeydi. Hachiko ve Weihnachtsfrieden (7 Ara) yayınlanınca sonuca bakılacak.
- Ölçüt: eski 3D tarz 1000 izlenmede 1–3 abone getiriyordu. Crayon tarzı bununla karşılaştırıp kullanıcıya bildir.

## Üretim hattı (7 Ara 2026'dan beri)
- Motor: lemo-opuscar crayon-book, dikey 1080x1920. Film kaynağı: studio/films/<ad>/page (gl.js, crayon.js, rig.js, chars.js: person() + pickel/brit şapka, ifadeler smile/sad/cry/sing; film.js sahneleri yan yana, GAP=1700).
- Ses: Artlist generate_voiceover, voiceId 224905, {"language":"German","voice_stability":0.55}. Her satırı Whisper small ile kontrol et, yanlışsa satırı yeniden üret.
- Müzik: Artlist generate_music, modelGroupId 356 (Lyria 3 Pro), instrumental/classical/sad/slow, 90 sn, duygusal piyano.
- Miks: sidechain + loudnorm −14 LUFS. Kodlama: hqdn3d=1.5:1.5:3:3, -b:v 7M -maxrate 9M (crayon grain crf ile 600MB+ oluyor), ~65–70MB.
- Barındırma: git plumbing ile videos dalına push (checkout gerekmez).
- Render: node core/render/video.mjs <page> --fps 24 --workers 4 --size 1080x1920 (~12–16 dk).

## Yayın planı
- 7 Ara 16:00 Hachiko (planlandı) · 7 Ara 19:00 Weihnachtsfrieden 1914 (planlandı)
- 8 Ara 16:00 Harold Shipman "Über 20 Jahre lang übersah man seine Morde" (kullanıcı isteği, planlandı). 8 Ara 19:00 boş: günlük görev doldurur.
