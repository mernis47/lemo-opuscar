# Dört Mevsim Avcı: kaynaklar

Oyunun kodu, arazisi, ağaçları, çimeni, suyu, gökyüzü, tüfek modelleri ve arayüzü bu klasörde sıfırdan yazıldı. Dışarıdan alınanlar:

| Ne | Kaynak | Lisans |
|---|---|---|
| 3B motor (`lib/three.*.js`) | three.js 0.186.1, https://threejs.org | MIT |
| Sesli sohbetin konuşma kodlayıcısı (`assets/audio/ses.json`, `lib/ses.js`) | Opus 1.5.2, https://opus-codec.org; C kitaplığından parçalar: wasi-libc ve musl, derleyici: Zig | BSD (3 madde) ve MIT (`lib/opus.LICENSE.txt`) |
| Hayvan, avcı ve yaprak görselleri, mevsim resimleri | Bu oyun için FLUX.2 [klein] 4B ile üretildi (Black Forest Labs) | Model: Apache 2.0 |
| Huş kabuğu, meşe, huş ve kayın yaprakları, kışın çıplak dallar, bulutlar | Bu oyunun kendi koduyla çizildi | Oyunun parçası |
| Hayvanların ve avcının 3B biçimleri (`assets/animals/*.json`) | Aynı görsellerden TripoSG ile çıkarıldı (VAST-AI-Research), iskelet ve dokuları burada yapıldı | Model: MIT |
| Zemin dokuları, kaya, kütük, ağaç kabuğu, ceviz ağacı | Poly Haven, https://polyhaven.com | CC0 |
| Hayvan ve doğa sesleri | National Park Service (Yellowstone ses arşivi) | Kamu malı |
| Silah, adım, rüzgâr, bağırma ve diğer sesler | Freesound / FSD50K içindeki CC0 kayıtlar | CC0 |
| Yazı tipi (`assets/fonts`) | Barlow, Jeremy Tribby; Kiril harfleri için Sofia Sans, The Sofia Sans Project Authors (https://github.com/lettersoup/Sofia-Sans) | SIL OFL 1.1 (`assets/fonts/OFL.txt`) |
| Ülke bayrakları (`js/flags.js`) | country-flag-icons | MIT |

Tüfeklerin adları ve teknik değerleri (kalibre, namlu çıkış hızı, ağırlık, şarjör, isabet) herkese açık üretici ve ansiklopedi bilgilerinden derlendi; markalar sahiplerine aittir ve oyunla bir bağları yoktur. Fiyatlar oyuna özgüdür.
