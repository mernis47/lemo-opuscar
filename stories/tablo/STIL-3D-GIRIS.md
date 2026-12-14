# Stil: Tabloya 3D giriş (referans: 5 video, @mikestaniforth, "Made with Morphic")

Referanslardan sadece teknik öğrenildi; görüntüleri ve kurguları kullanılmaz.
İncelenen: Adem'in Yaratılışı (Michelangelo), Astronom (Vermeer), Korkunç İvan ve Oğlu (Repin),
Atina Okulu (Raphael), Son Akşam Yemeği (Leonardo).

## Onlarda ne var
- **Tek kesintisiz plan**, ~20 sn + 4 sn kapanış. Hiç kesme yok (sahne değişim tespiti: 0).
- **Başlangıç = tablonun kendisi.** İlk kare tablonun tam görüntüsü; kamera ilerledikçe tablo
  fotogerçekçi 3D bir odaya dönüşüyor (aynı kostüm, renk, ışık).
- **Kamera bir "iplik" izliyor:** nesne → el → yüz → göz/kadeh/kitap → tekrar tablo.
  Her detayda ~2–3 sn, yavaş ve akışkan, sürekli hareket.
- **Açı değişimi:** omuz üstü / arkadan (Platon'un arkasından salona bakış), bakış açısı (POV: Tanrı'nın
  kolundan Adem'e), aşağıdan, makro (ekmek kırıntısı, halı, usturlap, çizme işlemesi, kumaş).
- **Döngüyle bitiş:** gözbebeğindeki ya da şarap kadehindeki yansımada tablo görünüyor ya da bir figür
  tablonun baskısını tutuyor; kamera geri çekilip ilk kareye dönüyor (loop → tekrar izlenme).
- **Ses:** sadece duygusal müzik (-16.5 LUFS), anlatım yok. Yazı en az: bazen üstte serif bir kanca
  ("The most heartbreaking Painting"), sonda "Read the caption".
- **Kapanış:** tablo kararıyor, ortada logo/hesap adı.
- Dikey 720×1280 (Reels/Shorts).

## Bizim sürümümüz (kullanıcı kuralları)
- **Anlatıcı anlatır** (Professor, Almanca). Müzik altta.
- **Gösterilen = anlatılan.** Anlatıcı hangi detaydan bahsediyorsa kamera o anda tam ona gider:
  kuşbakışı, arkasından, aşağıdan ya da makro yakınlaşma. Bahsedilmeyen bir şey gösterilmez.
- **Tabloya sadakat:** yeni açı resimleri tablonun düzenini bozmaz (ör. Son Akşam Yemeği'nde 13 kişinin
  hepsi masanın arka tarafında oturur; ön taraf boş). Prompt'ta açıkça yazılır.
- Başlangıç ve kapanış tablonun gerçek (kamu malı) taraması; döngü bitişi (yansıma) kullanılabilir.
- Kan ve vahşet tablonun konusuysa gösterilir (ör. Repin'in İvan tablosu). Yaş sınırını kullanıcı YouTube'da kendisi koyar;
  bu konuda karışılmaz, uyarı yazılmaz. (Artlist resim moderasyonu aşırı sahneleri reddederse daha az grafik bir açı denenir.)

## Üretim yolları (ucuzdan pahalıya)
1. **Açı resmi + 2.5D kamera (varsayılan):** her anlatılan detay için tablodan i2i bir açı resmi
   (Nano Banana 2 Lite, 50 kredi; giriş: tablonun taraması), sonra `tools/dive3d.py` ile derinlik haritalı
   kamera hareketi (ücretsiz). Derinlik modeli: Depth Anything V2 small ONNX
   (`huggingface.co/onnx-community/depth-anything-v2-small`, scratchpad/depth/da.onnx).
   Ayar: `s=1/(1-z*(0.82+0.18*d))`, z ≤ 0.65, sway ±30 px (fazlası bozar).
2. **Gerçek 3D geçiş (en çarpıcı an):** iki açı resmi arası başlangıç/bitiş kareli yapay zekâ videosu,
   5 sn ≈ 375–400 kredi. Video başına en fazla 1 (kullanıcı onayıyla).
3. Tam kesintisiz 20 sn yapay zekâ girişi ≈ 1.600 kredi (sadece kullanıcı isterse).

## Deneme (2026-12-14, Son Akşam Yemeği)
- `sonaksam/img/a2-arkadan.png`: Judas'ın omzunun arkasından, elinde kese, karşıda pencerenin önünde İsa. ✔
- `sonaksam/img/a1-kusbakisi.png`: kuşbakışı masa. ✘ Kişiler masanın iki yanına oturmuş (tabloda hepsi
  tek tarafta) → prompt'a "all thirteen seated on the far side only" eklenmeli.

## Ek analiz (6 referans daha, 2026-12-14) — 18 sn'lik milyon izlenen
Hepsi 720×1280, sadece müzik (konuşma yok), ~20 sn plan + 4 sn kapanış kartı. Milyon izlenen (Caravaggio, *Aziz Matta'nın Çağrılışı*) **17,9 sn**, kapanış kartı yok, hiç kesme yok.
Neden tuttu (kare kare):
1. **0–1 sn:** Tablonun tamamı, hemen harekete geçiyor (bekleme yok).
2. **1–6 sn:** Kamera tek bir **hikâye ipine** dalıyor: işaret eden parmak → masadaki **paraya bastıran parmak** → madeni paranın makro çekimi. Tablonun bütün dramı tek bir nesneye indirgeniyor (para = Matta'nın günahı).
3. **6–9 sn:** Geri çekilip sahneye dönüyor (gerilim/rahatlama).
4. **9–12 sn:** **Ters köşe:** tablo bir şövalenin üstünde, ressam fırçayla boyuyor. İzleyici "sahnenin içindeydim" → "bu bir tabloymuş" farkına varıyor.
5. **12–18 sn:** Tablonun kendisine dönüp kararıyor → video başa sarınca kusursuz **döngü**. Kısa + döngü = %100+ izlenme oranı.
Diğerlerinde de aynı kalıp: Gece Devriyesi (göz bebeğinde tablo yansıması), Değişim (İsa'nın arkasından), Çığlık (figürün ağzının içine), Yıldızlı Gece (penceredeki ışığa, sonra şövale), kırmızı soytarı (mühürlü mektup = sır).
**Kural:** Her dalış tek bir nesnede/sırda biter (para, mektup, göz, ağız, pencere); bitişte ya şövale/ressam ya da yansımayla tabloya dönülür.
