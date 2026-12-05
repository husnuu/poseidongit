# Sanity Studio: site içinde /studio

İçerik paneli sitenin kendi adresinde açılır: **https://cesmetekneturu.net/studio**. Ayrı bir sunucu ya da `sanity deploy` gerekmez. Site her deploy edildiğinde Studio da güncellenir.

Studio ayarı tek yerde durur: `sanity.config.ts`. Site içindeki sayfa `app/studio/[[...tool]]/` altındadır ve aynı ayarı `/studio` adresiyle kullanır. Yerelde `npm run studio` (port 3333) eskisi gibi çalışır.

## Bir kez yapılacak: CORS izni

Studio tarayıcıdan Sanity'ye giriş bilgisiyle bağlanır. Sanity yalnızca izin verilen adreslere yanıt verir. İzin verilmemiş adreste Studio "Before you continue… add the following URL as a CORS origin" ekranını gösterir.

1. https://www.sanity.io/manage adresinde projeyi açın (`7q8277he`).
2. **API → CORS origins → Add CORS origin**.
3. `https://cesmetekneturu.net` yazın ve **Allow credentials** kutusunu işaretleyin. Kaydedin.
4. Yerelde de site içinden açmak isterseniz `http://localhost:3005` için aynısını yapın (Allow credentials işaretli).

Komut satırından da eklenebilir (Sanity hesabıyla giriş yapılmış olmalı):

```bash
npx sanity cors add https://cesmetekneturu.net --credentials
```

## Kimler girebilir

`/studio` adresi herkese açık bir giriş ekranıdır. Düzenleme için Sanity hesabıyla giriş yapmak ve projeye üye olmak gerekir. Kişi eklemek ya da çıkarmak için: sanity.io/manage → proje → **Members**.

Sayfa arama motorlarına kapalıdır (`noindex` ve `robots.txt` içinde `Disallow: /studio`). Çerez bildirimi bu sayfada gösterilmez.
