# Poseidon Onboard — dijital yolcu portalı — kurulum

Yolcu teknede QR kodu okutunca telefonunda Poseidon Onboard açılır (`/onboard`). Portalda şunlar vardır:

- Günün tur programı ve şu anki durak
- Denizde Neredeyiz? (Poseidon 2'nin VesselFinder haritası)
- Menü ve sipariş
- Concierge talepleri
- Siparişlerim
- Koylar
- Tekne rehberi
- Wi-Fi
- Yardım
- Değerlendirme

Portal, mevcut QR menü ve ödeme sistemini kullanır. Siparişler, ödeme ve bar / mutfak / servis ekranları aynı kalır. Önce `docs/QR_MENU_KURULUM.md` adımlarının tamamlanmış olması gerekir.

## 1. Veritabanı (bir kez)

Supabase SQL Editor'de dosyaları **bu sırayla** çalıştırın:

1. `docs/supabase-qr-menu.sql` (QR menü tabloları; daha önce çalıştırıldıysa tekrar gerekmez)
2. `docs/supabase-onboard.sql`

`supabase-onboard.sql` şunları oluşturur:

- Ayarlar
- Güne özel program değişiklikleri
- Duyurular
- Concierge talepleri
- Değerlendirmeler
- Günlük kullanım sayaçları

Tablolara yalnızca sunucu erişir: RLS açıktır ve politika yoktur. Dosya tekrar çalıştırılabilir ve var olan veriyi silmez.

Dosya güncellendiğinde (örneğin canlı tekne haritası ayarı eklendiğinde) yeniden çalıştırın: eksik sütunları ekler, veriye dokunmaz. Çalıştırılmazsa ilgili ayar kaydedilirken "Onboard tabloları bulunamadı" uyarısı çıkar.

**Doğru projede çalıştırdığınızdan emin olun.** Sitenin bağlandığı proje, Vercel'deki `NEXT_PUBLIC_SUPABASE_URL` değerindeki `https://<proje-kodu>.supabase.co` adresidir. SQL Editor'ün adres çubuğundaki proje kodu bununla aynı olmalıdır. Farklı bir projede çalıştırılırsa yönetim panelinde "Onboard tabloları bulunamadı" uyarısı görünmeye devam eder.

Tablolar kurulmadan da portal açılır ve sitedeki standart programı gösterir. Ancak şunlar çalışmaz:

- Concierge talepleri
- Değerlendirmeler
- Duyurular
- Güne özel değişiklikler

Bu işlemler misafire hiçbir zaman "başarılı" olarak gösterilmez.

Yeni ortam değişkeni gerekmez.

## 2. QR kodlar

| QR | Adres | Misafir ne görür |
|---|---|---|
| **Genel QR** | `https://<alan adı>/onboard` | Tur programı, koylar, tekne rehberi, Wi-Fi, yardım ve değerlendirme. Menüye bakabilir, ama sipariş veremez ve concierge kullanamaz. |
| **Konum QR'ı** (yatak, loca, masa) | `https://<alan adı>/q/<kod>` → `/onboard/<kod>` | Portalın tamamı. Sipariş ve concierge talepleri bu konuma bağlanır. |

- Genel QR, **Yönetim → Poseidon Onboard → Genel bakış** sayfasından PNG veya SVG olarak indirilir. Biniş noktası, bilet veya broşür için uygundur.
- Konum QR'ları, **QR menü → Konumlar ve QR kodlar** sayfasındaki QR'ların aynısıdır. **Basılı QR'ları yeniden basmak gerekmez:** eski `/q/<kod>` adresi otomatik olarak portala yönlendirilir. Eski sipariş takip bağlantıları da yönlendirilir.
- Misafirin bilet sınıfı (Eco / Premium / First) konumun **bölüm** adından okunur. Bölüm adı "Eco", "Premium" ya da "First…" ile başlamalıdır.

## 3. Yönetim paneli: Poseidon Onboard

### Genel bakış

- Bugünkü turun durumu.
- Portal açılışları, concierge talepleri, ortanca yanıt süresi ve değerlendirme ortalaması (bugün, 7 gün veya 30 gün).
- Hangi bölümlerin kullanıldığı.
- Genel QR'ı indirme.

Sayaçlar kişisel veri içermez.

### Tur programı ve duyurular

**Standart program:**

- Varsayılan olarak sitedeki "Çeşme Adalar & Koylar Turu" programı kullanılır.
- Studio'da değişen saat ve duraklar portala da yansır (en geç 5 dakika içinde).
- Panelden ayrı bir standart program da kaydedilebilir. "Sitedeki programa dön" düğmesi yeniden Studio'yu kaynak yapar.
- Ayrılış saati yazılmazsa, sonraki durağa varıştan 15 dakika önce ayrılış varsayılır.
- Öğle yemeği saat aralığı sitedeki programdan tahmin edilir (12:30–13:15). Gerçek saate göre düzeltin.

**Günlük program** yalnızca seçilen günü etkiler ve standart programın önüne geçer. Ayarlanabilenler:

- **Gecikme:** bütün saatleri kaydırır, örneğin +30 dk.
- **Misafire not:** alternatif rota veya hava durumu, Türkçe ve İngilizce.
- **Öğle yemeği:** standart, bugüne özel saat ya da bugün yok.
- **Durakları bugüne özel düzenleme:** durak ekleme, çıkarma, sıralama ve saat değiştirme. Koy seçilirse görseli ve "Koyu keşfet" bağlantısı gelir.
- **Bugün tur yapılmıyor:** portal program yerine notu gösterir.

Geçmiş günler değiştirilemez. "Standart programa döndür" düğmesi o günün değişikliğini siler.

**Canlı duyurular:**

- Türkçe ve İngilizce metin girilir. Görünüm "Bilgi" ya da "Uyarı" olabilir.
- Yayın süresi 15 dakika ile 12 saat arasıdır.
- Duyurular ana ekranda ve programda görünür ve en geç 30 saniye içinde telefonlara düşer.
- "Yayından kaldır" düğmesi duyuruyu hemen kaldırır.

### Concierge

- Günün talepleri, durumları ve kimin ilgilendiği. Yönetici talepleri buradan da kabul edebilir, tamamlayabilir ya da iptal edebilir.
- **Bölümlere göre hizmetler:** her bölüm (Eco, Premium, First Class…) için hizmetler ayrı ayrı açılıp kapatılır. Örneğin Eco'da "Masamı temizlet" kapatılabilir. Kapalı hizmet o bölümdeki misafire gösterilmez ve sunucu da kabul etmez.
- **Bekleme süresi:** tamamlanan bir talepten sonra aynı konumdan aynı hizmet için beklenecek süredir (varsayılan 120 saniye). Açık bir talep varken aynı konumdan aynı hizmet zaten ikinci kez gönderilemez.

### Portal içeriği

| Bölüm | Varsayılan | Not |
|---|---|---|
| Wi-Fi | **Boş** | Ağ adı ve şifre girilene kadar portal "Wi-Fi bilgisi için ekibimize danışabilirsiniz" der. |
| Canlı tekne haritası | **Kapalı** (yalnızca bağlantı) | Ayrıntılar aşağıda. |
| Değerlendirme bağlantıları | Google: sitedeki tur yorum bağlantısı; Tripadvisor: boş | Tripadvisor bağlantısını girin. Bağlantılar her misafire, verdiği puandan bağımsız olarak aynı şekilde gösterilir. |
| Saate göre içerik | Biniş, ilk yüzme molası, öğle yemeği, öğleden sonra, dönüş ve tur sonrası | Her evrenin başlığı, metni, düğmeleri ve öne çıkan menü kategorileri düzenlenebilir. Öğle yemeğinde içecek kategorileri öne çıkar. |
| Tanıtım kartları | Yat kiralama, gün batımı turu ve sınıf yükseltme açık; kampanya kapalı | Kartlar ana ekranın altında kaydırılarak görünür; açılır pencere yoktur. Yükseltme kartı misafiri concierge'den ekibe sormaya yönlendirir. |
| Tekne rehberi | Sitede yazan bilgiler (tekne özellikleri, SSS, bilet sınıfları) | Şarj noktası ve yüzme platformu sitede yazmadığı için kapalı gelir: teknedeki gerçek durumu yazıp açın. Açıklaması boş madde gösterilmez. |
| Acil durum metni | Hazır metin | Acil durumlar dijital talep olarak alınmaz; misafir doğrudan mürettebata yönlendirilir. |

Koylar, tur programı, tekne bilgileri, SSS ve iletişim bilgileri Sanity Studio'dan gelir. Portal, sitede olmayan bir hizmet ya da bilgi üretmez.

### Canlı tekne haritası (VesselFinder)

Ana ekrandaki **"Denizde Neredeyiz?"** (EN: "Where Are We Now?") bölümüdür. Poseidon 2 şu bilgilerle gösterilir:

- MMSI: 271040005
- Çağrı işareti: TCA2326

Harita VesselFinder'ın resmî `aismap.js` betiğiyle çalışır. Ayarlar:

- Genişlik %100, yükseklik 450
- Yakınlık 11
- Gemi adları görünür
- Rota izi açık
- Son bakılan konum hatırlanmaz, harita her açılışta tekneye odaklanır

Konum, hız ve rota yalnızca VesselFinder'dan gelir; portal bunları üretmez. Program da teknenin konumuna göre değil, plana göre ilerler.

- **Varsayılan: kapalı.** VesselFinder'ın kullanım koşullarına göre ücretsiz erişim ticari kullanım ve üçüncü kişilere sunma hakkı vermez; yazılı izin gerekir. İzin için iletişim: https://www.vesselfinder.com/contact
- **Kapalıyken:** misafir bir kart ve **"VesselFinder'da görüntüle"** düğmesi görür. Düğme `https://www.vesselfinder.com/?mmsi=271040005` adresini açar. Portal bu durumda VesselFinder'a hiçbir istek göndermez.
- **Açınca** (Portal içeriği → Canlı tekne haritası → "Haritayı portalın içinde göster"):
  - Harita, bölüm ekrana yaklaşınca yüklenir. Yüklenirken iskelet görünüm gösterilir.
  - Sayfa kaydırılırken harita kaydırmayı yakalamaz; misafir bir kez dokununca harita kullanılabilir.
  - **Tam ekran** düğmesi vardır. iPhone'da tam ekran, ekranı kaplayan bir katmanla açılır. Harita yeniden yüklenmez.
  - Harita 20 saniye içinde yüklenemezse ya da internet yoksa anlaşılır bir uyarı, VesselFinder bağlantısı ve "Yeniden dene" düğmesi çıkar. Bağlantı gelince harita kendiliğinden yeniden denenir.
- VesselFinder markası ve kaynak bağlantısı korunur. Bölümün altında AIS uyarısı yazar: konum gecikmeli, eksik ya da hatalı olabilir ve seyir amaçlı değildir.
- **Açmadan önce erişimi deneyin:** bir tarayıcıda `https://www.vesselfinder.com/aismap.js` adresini açın. JavaScript kodu görünmeli. "Forbidden" görünüyorsa VesselFinder o ağdan erişimi engelliyor demektir; bu durumda misafirler uyarıyı ve bağlantıyı görür.

### Değerlendirmeler

Misafirlerin verdiği puanlar ve yorumlar, konumla birlikte listelenir. Ekranda ortalama, puan dağılımı ve puana göre filtre bulunur.

## 4. Servis ekibi: concierge sekmesi

**Servis** rolündeki personel ve yönetici, `/siparis` ekranında **Concierge** sekmesini görür.

**Talep geldiğinde:**

- Ekran yanıp söner ve ses çalar.
- Sekmede açık talep sayısı kırmızı rozetle görünür.

**Her talepte şunlar görünür:**

- Hizmet
- Konum (bölüm, ad, kat)
- Misafirin notu
- Bekleme süresi

**Talep akışı:**

1. **Kabul et:** talebi üstlenin. Misafirin ekranında "Ekibimiz talebinizi aldı" yazar.
2. **Yoldayım**
3. **Tamamlandı**

Gerekirse **İptal et** kullanılır.

Aynı talebi iki kişi aynı anda kabul etmeye çalışırsa yalnızca biri kabul eder. Diğerine "Bu talep zaten kabul edildi (ad)" uyarısı çıkar. Misafir talebini yalnızca henüz kabul edilmemişken geri alabilir.

## 5. Saat, bağlantı ve güvenlik

- **İstanbul saati:** program, telefonun saat diliminden bağımsız olarak İstanbul saatine göre ilerler. Portal saati sunucudan alır.
- **GPS yok:** saatler planlanan programa göre tahminidir. Bu, portalda da yazar.
- **Bağlantı koparsa:**
  - Son alınan program saate göre işlemeye devam eder.
  - Ekranda "Bağlantı yok" ya da "Güncel rota bilgisi alınamadı. Son güncelleme 14:05." uyarısı görünür.
  - Sipariş ve concierge talepleri, sunucu onaylamadan asla "iletildi" olarak gösterilmez.
  - Yeniden denemede aynı talep iki kez oluşmaz.
- **Zayıf bağlantı:** portal ilk açılıştan sonra sayfaları ve görselleri telefonda saklar, böylece bağlantı zayıfken de açılır. Ödeme ve sipariş takip sayfaları saklanmaz.
- **Gizlilik:**
  - Concierge talepleri, siparişler ve değerlendirmeler misafirden ad, telefon veya e-posta istemez.
  - Herkese açık yanıtlarda personel ya da yönetici bilgisi bulunmaz.
  - Portal arama motorlarına kapalıdır (`noindex`, `robots.txt`).

## 6. Canlıya almadan önce kontrol

1. Yönetim → Poseidon Onboard → Genel bakış sayfasında "Onboard tabloları bulunamadı" uyarısı **olmamalı**.
2. Portal içeriği sayfasında Wi-Fi ve Tripadvisor bağlantısını girin. Rehberdeki kapalı maddeleri gözden geçirin. Canlı tekne haritasını yalnızca VesselFinder'ın yazılı izni varsa açın.
3. Concierge sayfasında bölüm–hizmet izinlerini ayarlayın.
4. Bir konum QR'ını okutun. Ana ekranda konum ve bilet sınıfı görünmeli.
5. Concierge'den bir talep gönderin. Servis tabletinde sesle görünmeli. Kabul edin, misafir ekranında durum değişmeli.
6. Genel QR'ı okutun. Program görünmeli. Concierge, bulunduğunuz yerdeki QR kodun okutulması gerektiğini söylemeli.
7. Program sayfasından bugüne +15 dk gecikme verin. Portalda saatler kaymalı ve "Bugünkü program güncellendi" notu çıkmalı. Ardından "Standart programa döndür" ile geri alın.
