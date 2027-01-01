// The rifles of the shop: real weapons of forty countries with their published figures.
// Ballistic coefficients (G7) and accuracy are typical values for the calibre and class.

export const CAL = {
  // g: bullet weight in grams, bc: G7 coefficient, d: diameter mm, kick 0..1, loud: how far the shot carries (m), cost per round
  '5.56×45 mm':   { g: 5.0,  bc: 0.190, d: 5.7,  kick: 0.14, loud: 1500, cost: 8 },
  '5.8×42 mm':    { g: 5.0,  bc: 0.200, d: 6.0,  kick: 0.15, loud: 1500, cost: 9 },
  '6.5×55 mm':    { g: 9.1,  bc: 0.300, d: 6.7,  kick: 0.28, loud: 1700, cost: 14 },
  '7.62×39 mm':   { g: 8.0,  bc: 0.150, d: 7.9,  kick: 0.22, loud: 1600, cost: 8 },
  '7.62×51 mm':   { g: 11.3, bc: 0.243, d: 7.8,  kick: 0.36, loud: 1900, cost: 15 },
  '7.62×54 mm R': { g: 11.7, bc: 0.235, d: 7.9,  kick: 0.38, loud: 1900, cost: 10 },
  '7.62×53 mm R': { g: 12.0, bc: 0.250, d: 7.8,  kick: 0.36, loud: 1900, cost: 15 },
  '.303 British': { g: 11.3, bc: 0.227, d: 7.9,  kick: 0.36, loud: 1850, cost: 12 },
  '7.7×58 mm':    { g: 11.3, bc: 0.227, d: 7.9,  kick: 0.36, loud: 1850, cost: 12 },
  '7.92×57 mm':   { g: 12.8, bc: 0.262, d: 8.2,  kick: 0.42, loud: 1950, cost: 14 },
  '.300 Win Mag': { g: 12.3, bc: 0.270, d: 7.8,  kick: 0.50, loud: 2100, cost: 30 },
  '.338 Lapua':   { g: 16.2, bc: 0.322, d: 8.6,  kick: 0.62, loud: 2300, cost: 60 },
  '.375 CheyTac': { g: 22.7, bc: 0.460, d: 9.5,  kick: 0.74, loud: 2500, cost: 110 },
  '.408 CheyTac': { g: 27.2, bc: 0.467, d: 10.4, kick: 0.78, loud: 2600, cost: 120 },
  '.50 BMG':      { g: 45.0, bc: 0.480, d: 13.0, kick: 0.92, loud: 3000, cost: 130 },
  '12.7×108 mm':  { g: 48.0, bc: 0.470, d: 13.0, kick: 0.94, loud: 3000, cost: 130 },
  '14.5×114 mm':  { g: 64.0, bc: 0.560, d: 14.9, kick: 1.00, loud: 3400, cost: 260 },
  '20×82 mm':     { g: 110,  bc: 0.420, d: 20.0, kick: 1.00, loud: 3400, cost: 380 },
  '20×110 mm':    { g: 130,  bc: 0.440, d: 20.0, kick: 1.00, loud: 3600, cost: 420 }
};

// id, name, country, code, year, calibre, action (B bolt, S self-loading), kg, length mm, barrel mm, m/s, range m, magazine, accuracy (moa), price, shape
const R = [
  ['mosin', 'Mosin-Nagant 91/30 PU', 'Rusya', 'RU', 1891, '7.62×54 mm R', 'B', 4.0, 1232, 730, 865, 850, 5, 2.0, 0, 'ahsap:mosin', 'Dedelerin tüfeği. Sağlam, ucuz ve her şeye rağmen isabetli.'],
  ['lee', 'Lee-Enfield No. 4 (T)', 'Birleşik Krallık', 'GB', 1942, '.303 British', 'B', 4.1, 1129, 640, 744, 700, 10, 1.8, 7500, 'ahsap:lee', 'On mermilik şarjörü ve en hızlı sürgüsüyle ünlü.'],
  ['kar98', 'Karabiner 98k', 'Almanya', 'DE', 1935, '7.92×57 mm', 'B', 3.9, 1110, 600, 760, 800, 5, 1.7, 9000, 'ahsap:kar', 'Neredeyse bütün sürgülü tüfeklerin atası olan Mauser.'],
  ['type99', 'Arisaka Type 99', 'Japonya', 'JP', 1939, '7.7×58 mm', 'B', 3.8, 1118, 657, 755, 800, 5, 1.8, 9800, 'ahsap:arisaka', 'Savaş yıllarının en sağlam gövdelerinden biri.'],
  ['m41b', 'Mauser m/41B', 'İsveç', 'SE', 1941, '6.5×55 mm', 'B', 4.4, 1260, 739, 725, 800, 5, 1.3, 14000, 'ahsap:isvec', 'Yumuşak tepmeli 6,5 mm: geyik avcılarının gözdesi.'],
  ['tabuk', 'Tabuk', 'Irak', 'IQ', 1978, '7.62×39 mm', 'S', 4.5, 1110, 600, 740, 500, 10, 2.4, 11000, 'yari:tabuk', 'Kısa menzilde hızlı atış için hafif bir yarı otomatik.'],
  ['mssr', 'MSSR', 'Filipinler', 'PH', 1996, '5.56×45 mm', 'S', 4.6, 1073, 610, 900, 700, 20, 1.2, 15500, 'yari:ar', 'Küçük av için çok düz giden 5,56 mm mermi.'],
  ['psl', 'PSL', 'Romanya', 'RO', 1974, '7.62×54 mm R', 'S', 4.3, 1150, 620, 830, 800, 10, 1.7, 17000, 'yari:psl', 'Yarı otomatik; ikinci atış için sürgü çekmezsin.'],
  ['svd', 'Dragunov SVD', 'Rusya', 'RU', 1963, '7.62×54 mm R', 'S', 4.3, 1225, 620, 830, 800, 10, 1.4, 24000, 'yari:svd', 'İskelet dipçikli efsane yarı otomatik.'],
  ['m76', 'Zastava M76', 'Sırbistan', 'RS', 1975, '7.92×57 mm', 'S', 4.6, 1135, 550, 730, 800, 10, 1.6, 21000, 'yari:m76', 'Ağır 7,92 mm mermiyi yarı otomatik atar.'],
  ['k11', 'K-11', 'Ermenistan', 'AM', 1996, '7.62×54 mm R', 'B', 6.0, 1120, 610, 820, 1000, 10, 1.4, 23000, 'sasi:k11', 'Dağ koşulları için yapılmış yalın bir tüfek.'],
  ['alejandro', 'Alejandro', 'Küba', 'CU', 2002, '7.62×54 mm R', 'B', 5.4, 1190, 660, 830, 1000, 8, 1.5, 22000, 'avci:alejandro', 'Mosin mekanizmasından doğan ada yapımı keskin nişancı.'],
  ['ssg69', 'Steyr SSG 69', 'Avusturya', 'AT', 1969, '7.62×51 mm', 'B', 4.0, 1140, 650, 860, 800, 5, 0.9, 29000, 'avci:ssg69', 'Yarım asırlık olmasına rağmen hâlâ çok isabetli ve hafif.'],
  ['kefefs', 'Kefefs', 'Yunanistan', 'GR', 1995, '7.62×51 mm', 'B', 4.4, 1200, 675, 840, 800, 5, 1.0, 27000, 'avci:kefefs', 'Dağ avına uygun, hafif ve uzun namlulu.'],
  ['t93', 'T93', 'Tayvan', 'TW', 2003, '7.62×51 mm', 'B', 5.4, 1100, 610, 800, 850, 5, 0.9, 31000, 'avci:m24', 'M24 düzeninde, bakımı kolay bir tüfek.'],
  ['m24', 'M24', 'ABD', 'US', 1988, '7.62×51 mm', 'B', 5.4, 1092, 610, 786, 800, 5, 0.8, 34000, 'avci:m24', 'Remington 700 gövdeli, güvenilir bir klasik.'],
  ['k14', 'S&T Motiv K14', 'Güney Kore', 'KR', 2012, '7.62×51 mm', 'B', 5.5, 1150, 610, 800, 800, 5, 0.8, 36000, 'avci:k14', 'Ayarlı dipçik ve yarım MOA’ya yakın isabet.'],
  ['nm149', 'NM149', 'Norveç', 'NO', 1985, '7.62×51 mm', 'B', 5.6, 1120, 600, 870, 800, 5, 0.9, 33000, 'avci:nm149', 'Kuzeyin soğuğuna göre yapılmış Mauser soyu.'],
  ['tkiv', '7.62 TKIV 85', 'Finlandiya', 'FI', 1984, '7.62×53 mm R', 'B', 7.0, 1300, 700, 820, 800, 5, 0.9, 32000, 'avci:tkiv', 'Fin ustalarının baştan yarattığı bir Mosin.'],
  ['frf2', 'FR F2', 'Fransa', 'FR', 1984, '7.62×51 mm', 'B', 5.1, 1138, 600, 820, 800, 10, 0.8, 39000, 'avci:frf2', 'Kılıflı namlusu ısınınca da aynı yere vurur.'],
  ['beretta', 'Beretta Sniper', 'İtalya', 'IT', 1985, '7.62×51 mm', 'B', 5.6, 1165, 586, 845, 800, 5, 0.9, 38000, 'avci:beretta', 'Ceviz dipçikli, zarif ve dengeli.'],
  ['m07', 'Zastava M07', 'Sırbistan', 'RS', 2006, '7.62×51 mm', 'B', 5.4, 1191, 650, 840, 1000, 5, 0.8, 37000, 'avci:m07', 'M93 gövdesinden gelen uzun menzilli bir klasik.'],
  ['ssg3000', 'SIG SSG 3000', 'İsviçre', 'CH', 1992, '7.62×51 mm', 'B', 5.4, 1180, 600, 820, 900, 5, 0.6, 48000, 'avci:ssg3000', 'İsviçre saati gibi çalışan mekanizma.'],
  ['knt', 'Kalekalıp KNT-308', 'Türkiye', 'TR', 2008, '7.62×51 mm', 'B', 5.9, 1150, 660, 850, 1000, 10, 0.8, 42000, 'sasi:knt', 'Yerli tasarım, kolay taşınan 7,62 mm.'],
  ['siyavash', 'Siyavaş', 'İran', 'IR', 2013, '7.62×51 mm', 'B', 6.5, 1180, 660, 830, 1000, 5, 1.0, 35000, 'sasi:siyavas', 'Ayarlanabilir şasili sürgülü tüfek.'],
  ['spr3', 'Pindad SPR-3', 'Endonezya', 'ID', 2010, '7.62×51 mm', 'B', 6.9, 1250, 660, 810, 900, 10, 0.9, 36500, 'avci:spr3', 'Yağmur ormanları için ağır namlulu.'],
  ['cz700', 'CZ 700', 'Çekya', 'CZ', 1996, '7.62×51 mm', 'B', 6.2, 1215, 610, 830, 1000, 10, 0.7, 45000, 'avci:cz700', 'Lamine ahşap dipçik, çok temiz tetik.'],
  ['azb', 'POF Azb DMR', 'Pakistan', 'PK', 2014, '7.62×51 mm', 'S', 4.9, 1055, 508, 790, 700, 20, 1.2, 41000, 'yari:g3', 'Yirmi mermilik yarı otomatik.'],
  ['qbu88', 'QBU-88', 'Çin', 'CN', 1997, '5.8×42 mm', 'S', 4.1, 920, 640, 895, 800, 10, 1.4, 30000, 'bullpup:qbu', 'Çok kısa boylu, küçük ve orta av için.'],
  ['bor', 'Bor (Alex)', 'Polonya', 'PL', 2005, '7.62×51 mm', 'B', 6.1, 1038, 680, 870, 1000, 10, 0.7, 52000, 'bullpup:bor', 'Uzun namluyu kısa gövdeye sığdırır.'],
  ['cslr4', 'CS/LR4', 'Çin', 'CN', 2008, '7.62×51 mm', 'B', 6.5, 1100, 610, 850, 1000, 5, 0.6, 54000, 'sasi:cslr4', 'Uluslararası yarışmalarda derece almış şasi.'],
  ['yalguzag', 'Yalquzaq', 'Azerbaycan', 'AZ', 2011, '7.62×51 mm', 'B', 7.1, 1080, 660, 860, 1000, 10, 0.7, 56000, 'sasi:yalguzaq', 'Adı “yalnız kurt”: dağda tek atış için.'],
  ['bora', 'MKE JNG-90 Bora-12', 'Türkiye', 'TR', 2008, '7.62×51 mm', 'B', 6.4, 1240, 660, 860, 1000, 10, 0.5, 62000, 'sasi:bora', 'Yerli gurur: 1000 metrede yarım MOA.'],
  ['sr25', 'Knight’s SR-25', 'ABD', 'US', 1990, '7.62×51 mm', 'S', 4.9, 1118, 610, 785, 900, 20, 0.7, 68000, 'yari:ar', 'Sürgülü kadar isabetli yarı otomatik.'],
  ['psg1', 'H&K PSG1', 'Almanya', 'DE', 1972, '7.62×51 mm', 'S', 7.2, 1230, 650, 868, 1000, 10, 0.6, 79000, 'yari:psg1', 'Dünyanın en pahalı ve en yumuşak yarı otomatiklerinden.'],
  ['satevari', 'Satevari MSWP', 'Gürcistan', 'GE', 2015, '.338 Lapua', 'B', 7.0, 1250, 690, 890, 1200, 5, 0.6, 88000, 'sasi:satevari', '.338 dünyasına giriş: büyük av artık menzilde.'],
  ['c14', 'C14 Timberwolf', 'Kanada', 'CA', 2001, '.338 Lapua', 'B', 7.1, 1200, 660, 823, 1500, 5, 0.5, 98000, 'avci:c14', 'Kanada ormanlarının büyük av tüfeği.'],
  ['trg42', 'Sako TRG-42', 'Finlandiya', 'FI', 1999, '.338 Lapua', 'B', 5.1, 1200, 690, 890, 1500, 5, 0.4, 118000, 'sasi:trg', 'Hafif, kusursuz tetikli, soğukta bile şaşmaz.'],
  ['dan', 'IWI DAN .338', 'İsrail', 'IL', 2010, '.338 Lapua', 'B', 5.9, 1280, 737, 881, 1200, 10, 0.5, 109000, 'sasi:dan', 'Uzun namlulu, sağlam alüminyum şasi.'],
  ['apr338', 'B&T APR338', 'İsviçre', 'CH', 2007, '.338 Lapua', 'B', 8.2, 1236, 690, 900, 1300, 10, 0.4, 126000, 'sasi:apr', 'İsviçre işçiliğiyle .338 gücü.'],
  ['ballista', 'FN Ballista', 'Belçika', 'BE', 2013, '.338 Lapua', 'B', 7.5, 1270, 660, 900, 1500, 8, 0.4, 134000, 'sasi:ballista', 'İki dakikada namlu değiştiren modüler tüfek.'],
  ['kn12', 'MKE KN-12', 'Türkiye', 'TR', 2015, '.338 Lapua', 'B', 7.2, 1290, 700, 885, 1500, 5, 0.5, 128000, 'sasi:kn12', 'Bora’nın büyük kardeşi: .338 Lapua gücü.'],
  ['t5000', 'ORSIS T-5000', 'Rusya', 'RU', 2011, '.338 Lapua', 'B', 6.5, 1270, 698, 900, 1500, 5, 0.4, 142000, 'sasi:orsis', 'Yarışma kazanmış, çok ince işlenmiş namlu.'],
  ['dsr1', 'DSR-1', 'Almanya', 'DE', 2000, '.338 Lapua', 'B', 5.9, 990, 650, 890, 1500, 5, 0.3, 158000, 'bullpup:dsr', 'Bullpup düzende laboratuvar hassasiyeti.'],
  ['awm', 'Accuracy Int. AWM', 'Birleşik Krallık', 'GB', 1996, '.338 Lapua', 'B', 6.9, 1270, 686, 936, 1500, 5, 0.35, 175000, 'sasi:awm', 'Rekorların tüfeği. Yeşil şasisi her yerde tanınır.'],
  ['srs', 'Desert Tech SRS', 'ABD', 'US', 2008, '.338 Lapua', 'B', 5.6, 953, 660, 900, 1700, 5, 0.35, 169000, 'bullpup:srs', 'En kısa .338: çalılıkta bile rahat.'],
  ['rs9', 'Haenel RS9', 'Almanya', 'DE', 2016, '.338 Lapua', 'B', 7.5, 1275, 690, 930, 1500, 10, 0.3, 186000, 'sasi:rs9', 'Alman ordusunun G29’u; geceleri de rakipsiz.'],
  ['m200', 'CheyTac M200', 'ABD', 'US', 2001, '.408 CheyTac', 'B', 14.0, 1346, 737, 914, 2300, 7, 0.35, 255000, 'amr:m200', 'Mermisi 2 km boyunca sesten hızlı uçar.'],
  ['fh50', 'Hagelberg FH-50', 'Danimarka', 'DK', 1993, '.50 BMG', 'B', 12.3, 1285, 910, 850, 1500, 1, 0.8, 148000, 'amr:fh50', 'Tek atımlık, uzun namlulu Danimarka işi.'],
  ['csr50', 'Caracal CSR 50', 'BAE', 'AE', 2013, '.50 BMG', 'B', 9.5, 1470, 737, 840, 1800, 5, 0.6, 196000, 'amr:csr', 'Sınıfının en hafiflerinden .50 kalibre.'],
  ['falcon', 'ZVI Falcon', 'Çekya', 'CZ', 1998, '.50 BMG', 'B', 12.9, 1260, 839, 875, 1600, 2, 0.8, 172000, 'amr:falcon', 'Kısa gövde, uzun namlu, iki mermi.'],
  ['hs50', 'Steyr HS .50', 'Avusturya', 'AT', 2004, '.50 BMG', 'B', 12.4, 1370, 833, 870, 1500, 1, 0.6, 189000, 'amr:hs50', 'Tek atım, tek şans; ama tam isabet.'],
  ['tor', 'WKW Tor', 'Polonya', 'PL', 2005, '.50 BMG', 'B', 16.1, 1350, 880, 882, 2000, 7, 0.6, 208000, 'amr:tor', 'Yük altında bile sakin kalan ağır bullpup.'],
  ['hecate', 'PGM Hécate II', 'Fransa', 'FR', 1993, '.50 BMG', 'B', 13.8, 1380, 700, 825, 1800, 7, 0.5, 224000, 'amr:hecate', 'Büyük frenli namlusuyla tepmesi şaşırtıcı derecede az.'],
  ['m93', 'Zastava M93 Black Arrow', 'Sırbistan', 'RS', 1993, '12.7×108 mm', 'B', 16.0, 1670, 1000, 830, 1800, 5, 0.8, 181000, 'amr:m93', 'Bir metrelik namlu ve ağır bir yumruk.'],
  ['tac50', 'McMillan TAC-50', 'ABD', 'US', 1980, '.50 BMG', 'B', 11.8, 1448, 737, 823, 2000, 5, 0.4, 268000, 'amr:tac50', 'Tarihin en uzun isabetlerinden birinin sahibi (3540 m).'],
  ['m82', 'Barrett M82A1', 'ABD', 'US', 1982, '.50 BMG', 'S', 14.0, 1450, 737, 853, 1800, 10, 1.0, 295000, 'amr:m82', 'On mermilik yarı otomatik .50. Kükrer.'],
  ['ax50', 'AI AX50', 'Birleşik Krallık', 'GB', 2010, '.50 BMG', 'B', 12.5, 1370, 686, 900, 2000, 5, 0.35, 312000, 'amr:ax50', 'AWM’nin .50 kalibre devamı.'],
  ['spr2', 'Pindad SPR-2', 'Endonezya', 'ID', 2007, '.50 BMG', 'B', 19.5, 1755, 1055, 900, 2000, 5, 0.7, 236000, 'amr:spr2', 'Dev boyutlu, dev menzilli.'],
  ['gepard', 'Gepárd GM6 Lynx', 'Macaristan', 'HU', 2012, '.50 BMG', 'S', 11.5, 1126, 730, 860, 2000, 5, 0.9, 328000, 'amr:lynx', 'Omuzdan atılabilen yarı otomatik .50.'],
  ['vidh', 'OFT Vidhwansak', 'Hindistan', 'IN', 2005, '14.5×114 mm', 'B', 29.0, 2015, 1220, 1000, 2000, 3, 1.0, 345000, 'amr:ntw', 'Üç kalibreye çevrilebilen Hint devi.'],
  ['rt20', 'RT-20', 'Hırvatistan', 'HR', 1994, '20×110 mm', 'B', 19.8, 1330, 920, 850, 1800, 1, 1.1, 358000, 'amr:rt20', '20 mm. Yalnızca en büyük hayvanlar için.'],
  ['ntw', 'Denel NTW-20', 'Güney Afrika', 'ZA', 1995, '20×82 mm', 'B', 31.0, 1795, 1000, 720, 1500, 3, 1.0, 372000, 'amr:ntw', 'Afrika’nın 20 milimetrelik canavarı.'],
  ['trex', 'Snipex Alligator', 'Ukrayna', 'UA', 2020, '14.5×114 mm', 'B', 25.0, 2000, 1200, 980, 2400, 5, 0.6, 428000, 'amr:snipex', 'İki metre boy, iki kilometre menzil.'],
  ['ist', 'İstiqlal IST-14.5', 'Azerbaycan', 'AZ', 2008, '14.5×114 mm', 'S', 33.8, 2256, 1300, 1132, 3000, 5, 0.7, 495000, 'amr:ist', 'Listenin zirvesi: 3 km menzilli yarı otomatik dev.']
];
export const GUNS = R.map(([id, name, country, cc, year, cal, act, kg, len, brl, v0, range, mag, moa, price, shape, note]) =>
  ({ id, name, country, cc, year, cal, act, kg, len, brl, v0, range, mag, moa, price, shape, note, ...CAL[cal], energy: Math.round(0.5 * CAL[cal].g / 1000 * v0 * v0) }))
  .sort((a, b) => a.price - b.price);
export const GUN = Object.fromEntries(GUNS.map((g) => [g.id, g]));
export const COUNTRIES = [...new Set(GUNS.map((g) => g.country))];

// Scopes fit every rifle. zoom: [least, most]
export const SCOPES = [
  { id: 'pu', name: 'PU 2–6×22', zoom: [2, 6], price: 0, clear: 0.55, ret: 'post', note: 'Tüfekle gelen basit dürbün.' },
  { id: 's6', name: 'Avcı 2–8×42', zoom: [2, 8], price: 6000, clear: 0.75, ret: 'german', note: 'Alacakaranlıkta parlak görüntü.' },
  { id: 's39', name: 'Dağ 3–12×44', zoom: [3, 12], price: 13000, clear: 0.8, ret: 'duplex', note: 'Yakın ve uzak için tek dürbün.' },
  { id: 's412', name: 'Ova 4–16×50', zoom: [4, 16], price: 28000, clear: 0.9, ret: 'mil', note: 'Mil çizgili; düşüş ve rüzgâr için pay verir.' },
  { id: 's525', name: 'Uzman 5–25×56', zoom: [5, 25], price: 65000, clear: 1, ret: 'mil', lit: true, note: 'Işıklı mil çizgisi, çok keskin cam.' },
  { id: 's636', name: 'Ufuk 6–36×56', zoom: [6, 36], price: 135000, clear: 1, ret: 'mil', lit: true, note: '1,5 km ötedeki boynuzu saydırır.' },
  { id: 'ter', name: 'Termal 3–12×', zoom: [3, 12], price: 160000, clear: 0.8, ret: 'mil', lit: true, thermal: true, note: 'Gece ve siste vücut ısısını gösterir.' }
];
export const SCOPE = Object.fromEntries(SCOPES.map((s) => [s.id, s]));

// Everything else in the shop. kind: once (kept for ever) or use (used up)
export const GEAR = [
  { id: 'bino', name: 'Dürbün 10×42', price: 2500, kind: 'once', note: 'Ufku tarar, gördüğün hayvanları işaretler.' },
  { id: 'range', name: 'Lazer mesafe ölçer', price: 5500, kind: 'once', note: 'Nişan aldığın yerin uzaklığını yazar.' },
  { id: 'bipod', name: 'Çatal ayak', price: 7000, kind: 'once', note: 'Yatarken ve çömelirken namluyu sabitler.' },
  { id: 'supp', name: 'Susturucu', price: 24000, kind: 'once', note: 'Sesi yarıdan fazla azaltır; sürü daha geç kaçar.' },
  { id: 'calc', name: 'Balistik bilgisayar', price: 38000, kind: 'once', note: 'Düşüş ve rüzgâr payını dürbünde işaretler.' },
  { id: 'camoG', name: 'Orman kamuflajı', price: 4500, kind: 'once', camo: ['spring', 'summer'], note: 'İlkbahar ve yazda görünürlüğü azaltır.' },
  { id: 'camoA', name: 'Sonbahar kamuflajı', price: 4500, kind: 'once', camo: ['autumn'], note: 'Kuru yapraklar arasında kaybolursun.' },
  { id: 'camoW', name: 'Kar kamuflajı', price: 5500, kind: 'once', camo: ['winter'], note: 'Karda beyaz üstüne beyaz.' },
  { id: 'boots', name: 'Sessiz bot', price: 6500, kind: 'once', note: 'Adım seslerini belirgin biçimde azaltır.' },
  { id: 'scent', name: 'Koku giderici', price: 350, kind: 'use', note: 'Bir av boyunca kokunu üçte bire indirir.' },
  { id: 'med', name: 'İlk yardım kiti', price: 500, kind: 'use', note: 'Canını doldurur.' },
  { id: 'callD', name: 'Geyik çağrısı', price: 3500, kind: 'once', call: ['karaca', 'alageyik', 'geyik', 'sigin', 'ren'], note: 'Karaca, geyik ve sığını meraklandırır.' },
  { id: 'callP', name: 'Yırtıcı çağrısı', price: 4200, kind: 'once', call: ['tilki', 'cakal', 'kurt', 'ayi'], note: 'Yaralı tavşan sesi: tilki, çakal, kurt.' },
  { id: 'callB', name: 'Domuz ve kuş çağrısı', price: 2800, kind: 'once', call: ['domuz', 'ordek', 'kaz', 'sulun'], note: 'Domuzları ve kuşları yaklaştırır.' }
];

// what a kill was made with, also in the game of staying alive
export const weapon = (id) => (id === 'bow' ? 'Yay' : id === 'axe' ? 'Balta' : GUN[id]?.name || '');
