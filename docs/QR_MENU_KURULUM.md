# QR menü, online sipariş ve ödeme — kurulum

Yolcu, bulunduğu yerdeki (yatak, loca, masa…) QR kodu okutur. Menüyü görür, sepete ekler ve kartla öder. Banka ödemeyi onayladıktan sonra sipariş bar / mutfak ekranına düşer. Servis, siparişi konuma götürür.

Bu sistem ekip uygulamasındaki (`/ekip`) "Tekne barı" siparişlerinden ve tur bileti satışlarından ayrıdır. Tabloları, raporları ve ekranları ayrı tutulur.

## 1. Veritabanı (bir kez)

Supabase SQL Editor'de `docs/supabase-qr-menu.sql` dosyasını çalıştırın. Dosya şunları yapar:

- `qr_*` tablolarını, sipariş numarası sayacını (1001'den başlar) ve tetikleyicileri oluşturur.
- `staff_users` rol listesine `bar`, `kitchen` ve `service` rollerini ekler.
- Tablolara yalnızca sunucu erişir. RLS açıktır ve anon/authenticated erişimi kapalıdır.

Dosya tekrar çalıştırılabilir; var olan veriyi silmez.

## 2. Ortam değişkenleri

| Değişken | Gerekli mi | Not |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | Evet (zaten var) | QR kodun içindeki adres buradan gelir: `https://<alan adı>/q/<kod>`. QR'ları **canlı alan adıyla** basın. |
| `NESTPAY_CLIENT_ID`, `NESTPAY_STORE_KEY`, `NESTPAY_GATEWAY_URL` | Evet (zaten var) | Rezervasyonda kullanılan İş Bankası ayarlarının aynısı. Ek ayar gerekmez. |
| `QR_OPS_JWT_SECRET` | Hayır | Bar / mutfak / servis ekranı oturumunu imzalar. Boşsa `CHECKIN_JWT_SECRET` kullanılır. Ayrı tutmak isterseniz en az 32 karakterlik rastgele bir değer verin. |

Banka dönüş adresleri (`/api/qr-menu/payment/result` ve `/callback`) siteyle aynı alan adındadır. Eski `/api/payment/result` ve `/callback` adreslerine `qr-` ile başlayan bir sipariş gelirse, o da QR sistemine yönlendirilir.

## 3. Personel hesapları

**Yönetim → Personel** sayfasından **Bar**, **Mutfak** veya **Servis** rolüyle hesap açın. Personel `/siparis` adresinden giriş yapar ve rolüne göre ekranı görür:

- **Bar:** içecek siparişleri ve bar ürünlerinin stok durumu.
- **Mutfak:** yiyecek / tatlı siparişleri ve mutfak ürünlerinin stok durumu.
- **Servis:** teslime hazır siparişler ve "Teslim edildi" düğmesi.
- **Yönetici** (yönetim paneli hesabı): bütün ekranlar.

Tabletler yeni sipariş gelince ses çalar. Ses için ekranda bir kez dokunmak gerekir; bu, tarayıcının kuralıdır.

## 4. Konumlar ve QR kodlar

**Yönetim → QR menü → Konumlar ve QR kodlar**

- **Tek konum:** bölüm (First Class, Premium, Eco, Üçüncü Kat…), kat, tür ve ad girilir.
- **Toplu ekle:** örneğin "Premium / Loca / 1'den 20'ye" girilirse Loca 01…Loca 20 tek seferde oluşur.
- **QR kod kalıcıdır.** Konumun adı, bölümü veya katı değişse de QR aynı kalır; yeniden basmak gerekmez.
- **İndirme seçenekleri:**
  - Her konum için PNG (baskı için 1200 px) veya SVG.
  - Seçilenleri ZIP olarak indirme.
  - **Baskı sayfası:** A4'e 6 kart sığar. Yazdırırken "Arka plan grafikleri" seçeneğini açın.
- **Pasife al:** yerinden kaldırılan yatak gibi konumlar için. QR okutulunca "kullanılamıyor" ekranı çıkar. Kayıt silinmez, eski raporlar bozulmaz.
- **Siparişe kapat:** menü görünür, ama o konumdan sipariş verilemez.

## 5. Menü, fiyat ve stok

- **Ürünler, fiyatlar ve görseller** Sanity Studio'daki menüden gelir. Fiyatı yalnızca Studio'ya erişen yöneticiler değiştirebilir. Değişiklik en geç 1 dakika içinde QR menüye yansır.
- **Fiyat kontrolü sunucuda yapılır.** Ödeme anında fiyat Studio'dan yeniden okunur. Müşterinin tarayıcısından gelen fiyat dikkate alınmaz; fiyat değiştiyse ödeme ekranında uyarı çıkar.
- **Anında "Tükendi":** bar ve mutfak kendi ekranlarındaki **Stok** sekmesinden, yönetici de **Stok ve ayarlar** sayfasından ürünü kapatabilir. Tükenen ürün menüde görünür ama sepete eklenemez.
- **Studio'daki "stokta yok"** işareti de aynı şekilde çalışır.
- **Sipariş alımını kapatma:** **Stok ve ayarlar** sayfasından bütün sipariş alımı tek düğmeyle kapatılabilir; isterseniz müşteriye gösterilecek bir mesaj da yazılabilir. Menü görünmeye devam eder.
- **Kategori → istasyon:** her kategorinin bara mı mutfağa mı gideceği aynı sayfadan seçilir. Varsayılan: tatlılar mutfağa, diğerleri bara. Karışık bir sipariş tek sipariş olarak kalır; her istasyon kendi kalemlerini görür. Hepsi hazır olunca servise "Teslime hazır" olarak düşer.

## 6. Ödeme kuralları

- **Ödemesi onaylanmayan sipariş personele görünmez.** Ödeme başarısız olursa ya da yarıda bırakılırsa sipariş aktif olmaz. Müşterinin sepeti korunur ve tekrar deneyebilir.
- **Bir siparişin "ödendi" sayılması için üç koşul gerekir:**
  - banka "Approved" demeli;
  - bankanın imzası (HASH) doğrulanmalı;
  - tutar sipariş tutarıyla aynı olmalı.
- **Banka "onaylandı" deyip imza doğrulanamazsa** sipariş **Siparişler → Ödeme sorunları** sekmesine düşer. İş Bankası üye işyeri panelinden işlem numarasını (oid) kontrol edin. Para çekildiyse **Ödemeyi onayla**, çekilmediyse **Ödeme yok** deyin.
- **Çift tıklama veya bağlantı kopması** aynı siparişi iki kez oluşturmaz.
- **Aynı sipariş için ikinci kez çekim** olursa (örneğin iki sekmeden ödeme), bu çekim **Mükerrer çekimler** listesinde görünür ve iade edilmesi gerekir.
- **Yarım kalan ödemeler** 45 dakika sonra geçersiz olur.

## 7. Sipariş durumları, iptal ve iade

**Yönetim → QR menü → Siparişler** sayfası canlıdır; sayfayı yenilemeye gerek yoktur. Yeni siparişte ses çalar ve satır vurgulanır.

- **Durumlar:** Yeni → Hazırlanıyor → Teslime hazır → Teslim edildi (veya İptal edildi). Her durum tek dokunuşla değişir.
- **Geçmiş:** kimin neyi ne zaman değiştirdiği her siparişin "Geçmiş" bölümünde görünür.
- **Ödenmiş bir sipariş iptal edilirse para otomatik iade edilmez.** Sipariş **İptal ve iade** sekmesinde "iade bekliyor" olarak görünür. Buradan iki seçenek var:
  - **Bankadan iade et:** aynı gün içindeyse işlem iptal edilir, sonraki günlerde iade yapılır.
  - **Elden iade edildi:** nakit iade yapıldıysa not ile kaydedilir.
- **Yetki:** iptal ve iade yalnızca yönetim paneli hesaplarıyla yapılır.

## 8. Raporlar

**Yönetim → QR menü → Satış raporları** yalnızca QR menü siparişlerini gösterir, tur bileti satışlarını içermez.

- **Tarih seçimi:** Bugün, Bu hafta, Bu ay, Sezon (bu yıl) veya istenen tarih aralığı. Gün, hafta veya ay bazında gruplanabilir.
- **İçerik:**
  - ciro, sipariş sayısı, ortalama sepet;
  - en çok satan ürünler, kategori bazında satış;
  - Eco / Premium / First Class karşılaştırması, kat ve konum türü (loca, yatak…) bazında satış;
  - saatlik yoğunluk;
  - ortalama hazırlama ve teslimat süresi;
  - iptal ve iade tutarları.
- **Excel'e aktar:** her başlık ayrı sayfada, ayrıca sipariş sipariş tam liste.
- **Saat dilimi:** tarih ve saatler ödeme anına göredir (İstanbul saati).

## 9. Müşteri tarafı

- Uygulama indirmek veya üye olmak gerekmez. Konum QR'dan gelir ve değiştirilemez.
- Türkçe / İngilizce: telefonun diline göre açılır; üstteki düğmeyle değiştirilebilir.
- Ödemeden sonra sipariş numarası (ör. #1042) ve canlı takip ekranı açılır. Takip bağlantısı gizli bir anahtar içerir; başkasının siparişi görülemez.
- Aynı QR'dan tekrar sipariş verilebilir. Son siparişler aynı telefonda menünün üstünde listelenir.
- Bağlantı zayıfsa sepet telefonda saklanır. Bağlantı geri gelince ekranlar kendini yeniler.

## 10. Teknik notlar

- **Canlı güncelleme** kısa aralıklı sorguyla yapılır: personel ekranları 3 sn, müşteri takip ekranı 5 sn. Ek bir servis veya WebSocket sunucusu gerekmez. Bağlantı koparsa ekranda "Bağlantı yok" yazar ve otomatik yeniden denenir.
- **İstek sınırı:** müşteri uçları IP başına sınırlıdır. Sınırlar, teknedeki yolcuların aynı Wi-Fi IP'sini paylaşabileceği düşünülerek geniş tutuldu: sipariş için 10 dakikada 600, okuma için 10 dakikada 6000 istek.
- **QR kodları** 9 karakterlik rastgele kodlardır. Sıra numarası olmadığı için tahmin edilemez.
- **Arama motorları:** `/q/` ve `/siparis` adresleri robots.txt ve noindex ile arama motorlarına kapalıdır. Bu sayfalarda çerez bildirimi gösterilmez ve analitik çalışmaz.
