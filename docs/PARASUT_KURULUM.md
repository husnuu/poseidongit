# Paraşüt Faturaları — Kurulum

Anahtarlar girilene kadar sistem kapalıdır: ödeme akışı değişmez, müşteriye T.C. kimlik alanı gösterilmez.

## Sistem ne yapıyor?

- Müşteri kartla ödeyip banka onay verince, **karttan çekilen tutar kadar** (kapora) fatura oluşturur. Kapıda ödenecek tutar faturaya girmez.
- Müşteri isterse ödeme öncesinde T.C. kimlik numarasını yazar. Alan isteğe bağlıdır; boş bırakanların faturası `11111111111` ile kesilir.
- Faturalar Paraşüt'te önce **taslak** olarak oluşur.
- Panelden **Resmileştir** dediğinizde (veya "Otomatiğe geç" açıksa kendiliğinden) e-Arşiv kesilir ve PDF'i müşteriye **ayrı bir e-posta** ile gönderilir. Bilet ve onay e-postası faturayı beklemez.
- Otomatik açıksa onay e-postasında "Faturanız hazır olduğunda size ayrı bir e-posta ile gönderilecek." yazar.
- Aynı ödemeye ikinci fatura açılmaz.
- Panel: **/admin/faturalar** — bağlantı, KDV oranları, fatura listesi, "Tekrar dene".

## Kurulum

1. **Paraşüt API başvurusu:** https://devhub.parasut.com/api-basvuru → "Paraşüt Kullanıcısıyım".
   Dönüş adresi (sonradan değiştirilemez): `https://cesmetekneturu.net/api/parasut/callback`
2. **Supabase:** SQL Editor'de `docs/supabase-parasut.sql` dosyasını çalıştırın.
3. **Vercel → Settings → Environment Variables:** `PARASUT_CLIENT_ID` ve `PARASUT_CLIENT_SECRET` ekleyip yeniden yayınlayın. Secret'ı kimseyle paylaşmayın, koda yazmayın.
4. **Panel → Faturalar:** "Paraşüt hesabını bağla" ile giriş yapın. Birden fazla firma varsa doğru olanı seçin.
5. **KDV oranlarını** seçin. Oran seçilmeden fatura oluşturulmaz; ödemeler sırada bekler.

6. **Önce elle deneyin:** İlk birkaç taslağı Paraşüt'te kontrol edin, KDV oranını mali müşavirinize onaylatın, bir tanesini panelden "Resmileştir" ile kesin. Sorun yoksa "Otomatiğe geç" deyin. Otomatik ayarı yalnızca sonraki ödemeleri etkiler, eski taslaklara dokunmaz.

`CRON_SECRET` tanımlı olmalıdır. Günlük görev (`/api/cron/invoices`) bekleyen faturaları yeniden dener ve kışın da Paraşüt bağlantısını canlı tutar (30 gün kullanılmayan erişim sona erer). Resmi fatura genelde birkaç dakika içinde oluşur; Paraşüt gecikirse kayıt bir sonraki ödemede, panel açıldığında veya günlük görevde tamamlanır. Daha sık denensin isterseniz aynı adresi harici bir zamanlayıcıyla 15 dakikada bir çağırabilirsiniz.

## Panelde görülen durumlar

| Durum | Anlamı | Ne yapılır |
|---|---|---|
| Sırada | Bağlantı veya KDV oranı bekleniyor ya da birazdan işlenecek | Beklenir |
| Taslak hazır | Fatura Paraşüt'te, henüz resmi değil | Kontrol edip "Resmileştir" |
| Resmileşiyor | Paraşüt e-Arşiv'i hazırlıyor | Beklenir |
| Kesildi | Resmi fatura oluştu; altında e-postanın durumu yazar | PDF açılabilir, e-posta yeniden gönderilebilir |
| Onay bekliyor | Bankanın imzası veya tutar doğrulanamadı, ya da rezervasyon iptal edildi | Banka panelinden ödeme kontrol edilir, "Fatura oluştur" veya "Kesilmesin" |
| Hata | Paraşüt isteği reddetti veya yanıt vermedi | Geçici hatalar kendiliğinden denenir; diğerleri için mesaja bakıp "Tekrar dene" |
| Kesilmeyecek | Ödeme iade edildi veya yönetici istemedi | — |

İade veya iptal edilen bir rezervasyonun taslağı varsa satırda uyarı çıkar; taslağı Paraşüt'ten elle silin. Kesilmiş faturada yapılacak işlemi mali müşavirinize sorun.

e-Fatura mükellefi olan müşteriye e-Arşiv kesilemez: panelde uyarı çıkar, faturayı Paraşüt'te e-Fatura olarak kesip "Tekrar dene" deyin; PDF müşteriye gönderilir.

## Kişisel veri

T.C. kimlik numarası şifreli saklanır, fatura Paraşüt'te oluşunca silinir; panelde yalnızca son iki hanesi görünür. Ödemesi tamamlanmayan rezervasyonlardan kalan numaralar 30 gün sonra silinir.
`PARASUT_CLIENT_SECRET` yenilenirse hesabı panelden yeniden bağlayın.

## Mali müşavire sorulacaklar

- Tur ve özel tekne kaporası için KDV oranı
- Kapıda alınan nakit için kesilecek belge
- Yabancı müşterinin faturasına yazılacak numara
- İptal ve iade edilen faturada izlenecek yol
- POS ve Paraşüt hesabının aynı firmaya ait olup olmadığı
