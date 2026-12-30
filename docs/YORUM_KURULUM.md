# Misafir yorumları: kurulum

Tur bitince misafire e-postayla değerlendirme daveti gider. Misafir puan verir, yorum yazar, isterse fotoğraf ekler. Olumlu (4–5 puan) ve sitede gösterilmesine izin verilen yorumlar, fotoğraflarıyla birlikte tur sayfasında görünür. Yorumlar sitenin dört diline yapay zekâ ile çevrilir; ziyaretçi isterse orijinalini okur. Google puanı ve yorum sayısı her sabah güncellenir.

Yönetim: **Yönetim paneli → Misafir yorumları** (`/admin/yorumlar`).

## 1. Veritabanı (bir kez)

Supabase → SQL Editor'de `docs/supabase-reviews.sql` dosyasının tamamını çalıştırın. Dosya tekrar çalıştırılabilir. Şunları oluşturur:

- `review_settings`, `review_requests`, `guest_reviews` ve `google_place_stats` tabloları
- Misafir fotoğrafları için herkese açık okunan `review-photos` deposu (Storage bucket)

Son satırdaki kontrol sorgusu dört tabloyu ve depoyu listelemelidir.

## 2. Vercel ortam değişkenleri

| Değişken | Gerekli mi | Ne işe yarar |
|---|---|---|
| `RESEND_API_KEY` | Evet (zaten var) | Davet e-postaları |
| `CRON_SECRET` | Evet | Günlük görevi yalnızca Vercel Cron'un çalıştırabilmesi için |
| `ANTHROPIC_API_KEY` | Çeviri için (zaten var) | Yorumların yapay zekâ çevirisi |
| `REVIEWS_TRANSLATE_MODEL` | Hayır | Çeviri modeli. Varsayılan `claude-opus-5-5`. Daha ucuz seçenek: `claude-haiku-5-5` |
| `GOOGLE_PLACES_API_KEY` | Google puanı için | Google işletme puanı ve yorum sayısı |
| `ADMIN_EMAIL` | Hayır (zaten var) | Yeni yorum gelince yöneticilere bildirim |

Değişkenleri ekledikten sonra yeniden deploy edin.

## 3. Günlük görev

`vercel.json` içinde her sabah 07:00 UTC'de (10:00 Türkiye) çalışan `/api/cron/reviews` görevi var. Görev üç iş yapar:

1. **Davetler.** Son 3 günün (bugün hariç) ödenmiş veya onaylı rezervasyonlarına davet gönderir. Her rezervasyona yalnızca bir kez gider. Akşam turları sürerken e-posta gitmesin diye tur günü gönderilmez. Acente rezervasyonlarına gönderilmez, çünkü e-posta acenteye ait olabilir. Gönderilemeyenler sonraki günlerde en fazla 3 kez yeniden denenir.
2. **Çeviri.** Henüz çevrilmemiş yorumları çevirir. Yorumlar normalde gönderildikleri anda çevrilir; bu adım yalnızca o sırada hata olursa devreye girir.
3. **Google puanı.** Bağlı işletmelerin puanını ve yorum sayısını günceller.

Elle denemek için:

```
curl -H "Authorization: Bearer $CRON_SECRET" https://cesmetekneturu.net/api/cron/reviews
```

Tek bir rezervasyona hemen davet göndermek için panelde **Davetler** bölümünü kullanın. Kendi rezervasyonunuzla deneyebilirsiniz.

## 4. Google puanı

1. Google Cloud Console'da bir proje açın, faturalandırmayı etkinleştirin ve **Places API (New)** servisini açın.
2. **Credentials → Create credentials → API key** ile bir anahtar oluşturun. Anahtarı yalnızca "Places API (New)" ile sınırlayın.
3. Anahtarı Vercel'de `GOOGLE_PLACES_API_KEY` olarak tanımlayıp deploy edin.
4. Panelde **Google puanı → İşletme ekle** alanına Google'daki işletme adını yazın, ardından **Ara** ve **Bağla**'ya basın.
5. Bu puanı göstermesi gereken turları işaretleyin ve **Şimdi güncelle**'ye basın.

İşaretlenen turların sayfasında ve tur kartlarında Sanity'de elle girilen puan yerine Google'dan çekilen güncel değer görünür. İşaretlenmeyen turlar Sanity'deki puanla kalır. Günlük görev bağlı işletme başına günde bir istek atar; bu, Google'ın aylık ücretsiz kullanım payının çok altındadır.

## 5. Yayın kuralları

| Puan | Misafir "sitede gösterilsin" dedi | Sonuç |
|---|---|---|
| 4–5 | Evet | Sitede yayımlanır. Ayarlarda "Olumlu yorumları hemen yayınla" kapalıysa onay bekler |
| 4–5 | Hayır | Yalnızca ekip görür |
| 1–3 | Fark etmez | Yalnızca ekip görür. Misafir izin verdiyse panelden elle yayımlanabilir |

- Yayındaki bir yorum **Siteden kaldır** ile gizlenebilir.
- Tek bir fotoğraf, yorumun kendisi kalarak gizlenebilir.
- Her yeni yorumda `ADMIN_EMAIL` adreslerine bildirim gider.

## 6. Fotoğraflar

- Misafirin seçtiği fotoğraflar önce telefonda küçültülür, sonra sunucuda yeniden kodlanır.
- Konum (GPS/EXIF) bilgisi silinir.
- Her fotoğrafın 1600 px'lik bir büyük, bir de küçük hali saklanır.
- Bir yoruma en fazla 6 fotoğraf eklenebilir.

Fotoğraflar tur sayfasında iki yerde görünür:

- Yorumlar bölümünün başındaki **Misafir fotoğrafları** şeridinde
- İlgili yorumun altında
