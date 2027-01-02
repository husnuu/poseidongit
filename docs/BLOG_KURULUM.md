# Blog yazıları

Blog yazıları yönetim panelinden eklenir ve düzenlenir: **/admin/blog**. Sanity gerekmez.
Haftada bir yazıyı da site kendisi hazırlayıp **Hayati Hantal** adıyla aynı listeye ekler.

## Kurulum (bir kez)

1. Supabase → **SQL Editor** → **New query**. `docs/supabase-blog.sql` dosyasının tamamını yapıştırıp **Run** deyin.
   Yazı ve fotoğraf tablolarını, bir de fotoğraf deposunu oluşturur. Mevcut verilere dokunmaz.
2. Haftalık otomatik yazı için Vercel → **Settings** → **Environment Variables** (Production):
   - `ANTHROPIC_API_KEY`: Claude API anahtarı (sohbet asistanı için eklendiyse hazırdır)
   - `CRON_SECRET`: rastgele uzun bir metin (yorum ve fatura görevleri için eklendiyse hazırdır)
3. Ortam değişkeni eklediyseniz siteyi yeniden yayınlayın (Redeploy).

SQL çalıştırılmadan da hazır dokuz yazı sitede görünür; yalnızca panelden kayıt yapılamaz ve otomatik yazı başlamaz.

## Yazı eklemek

1. **/admin/blog** → **Yeni yazı**.
2. Başlık, kısa özet ve kapak fotoğrafını girin. Fotoğrafı arşivden seçin ya da kendiniz yükleyin.
3. Yazıyı yazın. Başlık, liste, bağlantı ve fotoğraf için üstteki düğmeleri kullanın, **Önizleme** ile bakın.
4. **Yayınla**. Yazı blog sayfasına, ana sayfaya ve site haritasına kendiliğinden eklenir.

Yayınlanan yazının adresi sonradan değişmez, böylece Google'daki ve paylaşılan bağlantılar kırılmaz.
İngilizce, Almanca ve Rusça sayfalar otomatik çevrilir; o dillerdeki özel adres bir sonraki site yayınında oluşur.

## Haftalık otomatik yazı

- Görev her sabah 09.00'da (Türkiye) çalışır, **son otomatik yazının üzerinden bir hafta geçmediyse hiçbir şey yapmaz.**
  Hata olursa ertesi sabah yeniden dener.
- Sıradaki konu `lib/blog/topics.ts` listesinden seçilir (40 konu, mevsime göre). Liste bitince konuyu Claude önerir.
- Claude önce web'de araştırır, sonra yalnızca bulduğu bilgilerle yazar. Kaynaklar yazının sonunda listelenir.
- Yayından önce uzunluk, başlık, bağlantı ve fotoğraflar denetlenir; fiyat ve telefon yazılmasına izin verilmez.
  Denetimi geçemeyen yazı yayınlanmaz.
- Yapay görsel kullanılmaz, fotoğraflar arşivden gelir.
- Her yayında ve her hatada yöneticiye e-posta gider (`ADMIN_EMAIL`).

Denetim, **bilginin doğruluğunu garanti etmez.** Bildirim gelince yazıyı okuyun.

## Sık işler

| İstek | Yapılacak |
| --- | --- |
| Yazıyı düzeltmek | Panelde açıp değiştirin, **Güncelle** |
| Yazıyı geçici kaldırmak | **Yayından kaldır** (taslak olarak kalır) |
| Yazıyı silmek | **Yazıyı sil** (otomatik yazı aynı konuyu tekrar yazmaz) |
| Otomatik yazıyı durdurmak | Vercel'de `BLOG_AUTO_DISABLED=1`, Redeploy |
| Modeli değiştirmek | `BLOG_MODEL` (varsayılan `claude-opus-5-6`) |
| Yayınlamadan denemek | `GET /api/cron/blog?dry=1`, başlık: `Authorization: Bearer CRON_SECRET` |
| Haftayı beklemeden yayınlamak | `GET /api/cron/blog?force=1`, aynı başlıkla |

Denemeler de Claude API ücreti oluşturur.

Claude Opus 5.6, Anthropic tarafında 30 günlük veri saklama gerektirir. Hesabınızda "zero data retention" varsa
`BLOG_MODEL=claude-opus-5-5` kullanın.
