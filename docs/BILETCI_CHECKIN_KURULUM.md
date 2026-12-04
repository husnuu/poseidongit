# Biletçi, check-in ve gün sonu kurulumu

Gişede bilet kesme (`/biletci`), binişte QR okutma (`/checkin`) ve admin **Gün Sonu** raporu. Biletçi satışında alınan para (nakit, kart, kapora) kaydedilir, bilet müşterinin e-postasına QR kodlu gider. Check-in ekibi o günün biletlerini okutur. Ödemesi eksik bilette kırmızı uyarı çıkar ve kalan tutar binişte tahsil edilebilir.

## Canlıya alma (bir kez)

1. **Veritabanı:** `docs/supabase-biletci-checkin.sql` dosyasını Supabase SQL Editor'da çalıştırın. Bu dosya `staff_users` tablosunu ve `bookings` tablosuna biletçi/ödeme/biniş sütunlarını ekler. Tekrar çalıştırmak zarar vermez.
2. **Vercel ortam değişkenleri:**
   - `AGENT_JWT_SECRET`: biletçi oturumu. Zaten varsa dokunmayın.
   - `CHECKIN_JWT_SECRET`: check-in oturumu, en az 24 karakter, diğer secret'lardan farklı olmalı. Üretmek için `openssl rand -base64 32` kullanın. Tanımlanmazsa `AGENT_JWT_SECRET` kullanılır.
   - `RESEND_API_KEY`: bilet e-postası için. Zaten tanımlı.
3. Deploy edin.

SQL çalıştırılmadan deploy edilirse web rezervasyonları etkilenmez. Yalnızca biletçi satışı ve check-in "kurulum gerekli" uyarısı verir.

## Personel ekleme

Admin → **Personel** → rol seçin (**Biletçi** ya da **Check-in**), ad, e-posta ve şifre (en az 8 karakter) girin. Giriş bilgilerini kişiye iletin:

| Rol | Adres |
| --- | --- |
| Biletçi | `/biletci` |
| Check-in | `/checkin` |

Aynı sayfadan şifre değiştirilir ve hesap pasife alınır. Şifre değişince veya hesap pasife alınınca o kişinin açık oturumu hemen kapanır. Silme yoktur, geçmiş satışlar biletçinin adıyla kalır.

Eski tek hesaplı biletçi girişi (`AGENT_LOGIN_EMAIL` + `AGENT_PASSWORD_HASH`) çalışmaya devam eder. Gün sonunda bu hesabın satışları e-posta adresinden türetilen adla görünür. Herkesin satışı ayrı görünsün diye her biletçiye Personel'den ayrı hesap açın.

## Check-in girişi

`/checkin` ekranına yönetim paneline girdiğiniz admin e-posta ve şifresiyle girilir. Ayrı bir hesap açmak gerekmez. Panel anahtarı (`ADMIN_LOGIN_TOKEN`) burada sorulmaz; bu oturum yalnızca check-in ekranını açar, admin paneline girmez. Admin hesabı silinirse açık check-in oturumu da kapanır.

Aynı tarayıcıda admin oturumu açıksa `/checkin` ayrıca giriş istemez. Personel'den açılan **Check-in** hesapları da girebilir.

## Biletçi: bilet kesme

1. **Yeni bilet** sekmesinde tur, tarih (Bugün / Yarın / Başka gün) ve sınıf seçilir.
2. Kişi sayıları girilir. Kalan kontenjan gösterilir; aşılırsa onay kutusu çıkar.
3. Menülü turlarda balık / tavuk / vejetaryen adetleri girilir. Toplam, yetişkin + çocuk sayısına eşit olmalıdır (bebekler hariç).
4. Müşteri adı, telefonu ve **e-postası** girilir. Bilet bu adrese gider.
5. Ödeme bölümünde tutar sitedeki fiyattan otomatik gelir; indirim yapılacaksa değiştirilir. Ardından seçilir:
   - **Tamamı ödendi** veya **Kapora alındı**.
   - **Nakit**, **Kart** veya **Nakit + kart**.

   Kaporada kalan tutar "binişte alınacak" olarak kaydedilir.
6. **Bileti kes ve gönder**: rezervasyon kodu ve QR ekranda çıkar, e-posta müşteriye gider. E-posta gitmezse ekranda uyarı çıkar; QR'ı gösterin veya PDF bileti paylaşın.

**Satışlarım** sekmesinde biletçinin o günkü cirosu, nakit, kart, kalan alacak, menü sayıları ve kestiği biletler görünür.

Biletçi satışında admin'e bildirim e-postası gitmez. Satış gün sonu raporunda görünür.

## Check-in: binişte okutma

- **Bilet okut:** kamera açılır, bilet QR'ı okutulur. Kamera yoksa rezervasyon kodu (`MB-…`) veya e-postadaki 8 haneli kod elle girilir. Kamera yalnızca HTTPS'te açılır.
  - Bilet bugüne aitse ve tamamı ödenmişse yolcu **otomatik bindirilir** (yeşil ekran, kişi sayısı, menü).
  - **Ödeme eksikse** kırmızı uyarı çıkar. Kalan tutar girilip **Nakit alındı** veya **Kartla alındı** ile tahsil edilir ve yolcu bindirilir. Gerekirse "Ödemeden bindir" kullanılır.
  - **Başka güne ait** bilette sarı uyarı çıkar. **İptal edilmiş** bilette kırmızı uyarı çıkar ve bindirme yapılamaz. Aynı bilet ikinci kez okutulursa "Daha önce okutuldu" ve saat görünür.
- **Yolcular:** günün listesi, sefer filtresi, arama, Bekleyen / Bindi / Ödeme eksik filtreleri. Yanlış bindirme "Bindirmeyi geri al" ile düzeltilir.
- **Gün sonu:** aşağıdaki rapor.

## Gün sonu raporu

Admin → **Gün Sonu** ve check-in panelindeki **Gün sonu** sekmesi aynı raporu gösterir. **Yazdır** düğmesi de vardır.

| Konu | Kural |
| --- | --- |
| Gün | **Sefer tarihine göre** (o gün tura çıkanlar) veya **Satış tarihine göre** (o gün kesilen/alınan rezervasyonlar, İstanbul saati). |
| Kanallar | **Biletçi**: biletçi panelinden kesilenler. **Web sitesi**: online rezervasyonlar. **Ofis / Admin**: admin panelinden girilen manuel kayıtlar. Her kanalın cirosu ayrı görünür. |
| Ciro | Rezervasyon toplam tutarı. İptal, başarısız, iade ve overbooking kayıtları sayılmaz. Ödemesi alınmamış (beklemede) web kayıtları ciroya girmez; listede görünür ve binişte tahsil edilirse tahsil edilen tutar sayılır. |
| Tahsil edilen | Biletçide alınan nakit/kart, web'de online ödenen kapora/tutar, binişte tahsil edilen nakit/kart. |
| Kapora | Satışta alınan tutarın toplamdan az olduğu rezervasyonlar. Kalanı "açık bakiye" olarak görünür, binişte tahsil edilince düşer. |
| Menü | Toplam, kanal, biletçi ve sefer bazında balık / tavuk / vejetaryen sayıları. |

## Web sitesinde menü seçimi

Sanity'de turun **Yemek menüsü** açıksa (şu an öğle yemekli iki turda açık), rezervasyon formunda her yolcu için yemek tercihi zorunlu olarak sorulur. Seçenekler Sanity'deki menüden gelir. Seçimler rezervasyona, admin rezervasyon detayına, check-in kartına ve gün sonu menü sayılarına yansır.

## Check-in için yedek hesap (isteğe bağlı)

`staff_users` tablosu kurulmadan önce de check-in kullanılabilsin diye ortam değişkenleriyle tek bir check-in hesabı tanımlanabilir:

- `CHECKIN_LOGIN_EMAIL`
- `CHECKIN_PASSWORD_HASH` (bcrypt) veya `CHECKIN_LOGIN_PASSWORD`

Admin hesaplarıyla giriş yapıldığı için bunlara normalde gerek yoktur.
