/**
 * Haftalık otomatik yazının konu sırası. Her konu bir kez yazılır
 * (blog_posts.topic_key); sıra, `months` o ayı içeren ilk kullanılmamış
 * konudadır, yoksa ilk kullanılmamış konudadır. Liste bitince konuyu model önerir.
 * Anahtarlar yayından sonra değiştirilmemeli, yoksa konu yeniden yazılır.
 */
export type BlogTopic = {
  key: string
  /** Yazının sorusu ve sınırı */
  brief: string
  /** Hedef arama ifadesi */
  query: string
  /** Bu aylarda öncelikli (1–12) */
  months?: number[]
}

export const BLOG_TOPICS: BlogTopic[] = [
  { key: 'kis-tatili', query: 'Çeşme kışın gezilir mi', brief: 'Kış aylarında Çeşme: termal, sahil yürüyüşü, tarihi yerler, hava durumu ve nelerin kapalı olabileceği.', months: [12, 1, 2] },
  { key: 'ilica-termal', query: 'Ilıca termal kaplıca Çeşme', brief: 'Ilıca ve Şifne’nin termal suları: nerede, tarihi, ne beklemeli. Sağlık iddiası içermez.', months: [1, 2, 3, 11, 12] },
  { key: 'izmirden-cesmeye', query: 'İzmir’den Çeşme’ye nasıl gidilir', brief: 'İzmir merkez ve Adnan Menderes Havalimanı’ndan Çeşme’ye araç, otobüs ve servis seçenekleri.' },
  { key: 'sakiz-adasi-gunubirlik', query: 'Çeşme’den Sakız Adası günübirlik', brief: 'Çeşme’den Sakız Adası’na bir gün: feribot, Mesta ve Pirgi köyleri, belgeler. Vize kuralları için resmi kaynağa yönlendirir.' },
  { key: 'damla-sakizi', query: 'Çeşme damla sakızı', brief: 'Damla sakızının hikâyesi: ağaç, hasat, coğrafi işaret ve mutfakta kullanımı.' },
  { key: 'alacati-ot-festivali', query: 'Alaçatı Ot Festivali', brief: 'Festivalin ne olduğu, tarihçesi ve katılmak isteyenlere öneriler. Yılın tarihi yalnızca resmi kaynakta varsa yazılır.', months: [3, 4] },
  { key: 'bahar-rotasi', query: 'Çeşme bahar gezisi', brief: 'Mart, nisan ve mayısta yarımadada yürüyüş, köyler, otlar ve fotoğraf noktaları.', months: [3, 4, 5] },
  { key: 'cocukla-cesme', query: 'çocukla Çeşme tatili', brief: 'Çocuklu aileler için sığ plajlar, günlük plan ve tekne turunda dikkat edilecekler.', months: [5, 6, 7, 8] },
  { key: 'ilk-kez-tekne', query: 'ilk kez tekne turuna çıkacaklar', brief: 'Tekne turuna ilk kez katılacakların soruları: gün nasıl geçer, yüzme bilmeyenler, mola düzeni.', months: [4, 5, 6] },
  { key: 'deniz-tutmasi', query: 'deniz tutması nasıl önlenir', brief: 'Deniz tutmasına karşı genel öneriler: oturma yeri, yemek, ufka bakmak. İlaç için hekime ya da eczacıya yönlendirir.', months: [5, 6, 7, 8, 9] },
  { key: 'snorkel', query: 'Çeşme şnorkel yapılacak yerler', brief: 'Çeşme koylarında şnorkel: ekipman, güvenlik ve deniz canlılarına saygı.', months: [5, 6, 7, 8, 9] },
  { key: 'esek-adasi', query: 'Eşek Adası Çeşme', brief: 'Eşek Adası: adı, eşekler, nasıl gidilir, adada nelere dikkat edilmeli.', months: [5, 6, 7, 8, 9] },
  { key: 'gun-batimi', query: 'Çeşme gün batımı nerede izlenir', brief: 'Karada ve denizde gün batımı için en iyi noktalar ve aylara göre yaklaşık gün batımı saatleri.' },
  { key: 'ildiri-erythrai', query: 'Ildırı Erythrai antik kenti', brief: 'Erythrai’nin tarihi, görülecek kalıntılar ve Ildırı köyünde yarım gün.', months: [3, 4, 5, 9, 10, 11] },
  { key: 'plaj-rehberi', query: 'Çeşme plajları', brief: 'Ilıca, Altınkum, Pırlanta, Boyalık, Ayayorgi gibi plajların karşılaştırması: kum, derinlik, rüzgâr, kime uygun.', months: [5, 6, 7, 8] },
  { key: 'alacati-sorf', query: 'Alaçatı rüzgar sörfü başlangıç', brief: 'Alaçatı’da rüzgâr sörfüne başlamak: sezon, rüzgâr, ilk dersten ne beklenir.', months: [4, 5, 6, 7, 8, 9] },
  { key: 'dalis', query: 'Çeşme tüplü dalış', brief: 'Çeşme’de ilk tüplü dalış deneyimi: nasıl ilerler, sağlık koşulları ve güvenlik kuralları.', months: [5, 6, 7, 8, 9, 10] },
  { key: 'ozel-yat-mi-grup-mu', query: 'özel tekne turu mu grup turu mu', brief: 'Özel yat kiralama ile paylaşımlı tekne turunun farkları ve hangisinin kime uygun olduğu. Fiyat vermez.', months: [4, 5, 6, 7, 8] },
  { key: 'evlilik-teklifi', query: 'teknede evlilik teklifi Çeşme', brief: 'Denizde evlilik teklifi ya da yıl dönümü planlamak: zamanlama, hazırlık ve hava payı.' },
  { key: 'bekarliga-veda', query: 'teknede bekarlığa veda Çeşme', brief: 'Arkadaş grubuyla teknede kutlama planlamak: kişi sayısı, müzik, güvenlik.', months: [4, 5, 6, 7, 8, 9] },
  { key: 'fotograf-noktalari', query: 'Çeşme fotoğraf çekilecek yerler', brief: 'Çeşme ve Alaçatı’da fotoğraf noktaları, doğru ışık saatleri ve drone kullanımında resmi kurallara yönlendirme.' },
  { key: 'cesme-tarihi', query: 'Çeşme tarihi', brief: 'Antik çağdan Osmanlı’ya ve 1770 Çeşme Deniz Savaşı’na kısa bir tarih, bugün görülebilen izleriyle.', months: [10, 11, 12, 1, 2, 3] },
  { key: 'cesme-adi', query: 'Çeşme adı nereden geliyor', brief: 'İlçenin adının kökeni ve kentteki tarihi çeşmeler.', months: [10, 11, 12, 1, 2, 3] },
  { key: 'hafta-sonu-kacamagi', query: 'İzmir yakını hafta sonu kaçamağı Çeşme', brief: 'İki günlük hafta sonu planı, araçlı ve araçsız seçenekleriyle.' },
  { key: 'eylul-cesme', query: 'eylülde Çeşme', brief: 'Eylül ayında Çeşme: deniz, kalabalık, hava ve tekne turu.', months: [8, 9] },
  { key: 'ekim-cesme', query: 'ekimde Çeşme', brief: 'Ekim ayında Çeşme: hava, deniz ve yapılabilecekler.', months: [9, 10] },
  { key: 'haziran-cesme', query: 'haziranda Çeşme', brief: 'Haziran ayında Çeşme: deniz suyu, kalabalık ve günlük plan.', months: [5, 6] },
  { key: 'gunes-korunma', query: 'teknede güneşten korunma', brief: 'Denizde güneşten korunmanın temel kuralları ve deniz canlılarına daha az zarar veren seçimler.', months: [5, 6, 7, 8] },
  { key: 'deniz-canlilari', query: 'Çeşme deniz canlıları', brief: 'Ege kıyısında görülebilen deniz canlıları ve onları rahatsız etmeden izlemek.' },
  { key: 'posidonia', query: 'deniz çayırı posidonia nedir', brief: 'Posidonia çayırları neden önemli, tekneler ve yüzücüler nasıl korur.' },
  { key: 'cesme-kavunu', query: 'Çeşme kavunu', brief: 'Tescilli Çeşme kavunu: özellikleri, mevsimi, nasıl seçilir.', months: [6, 7, 8] },
  { key: 'ege-otlari', query: 'Ege otları nelerdir', brief: 'Çeşme ve Alaçatı sofralarındaki otlar: isimleri, mevsimleri, nasıl pişer.', months: [2, 3, 4, 5] },
  { key: 'karaburun', query: 'Çeşme’den Karaburun günübirlik', brief: 'Çeşme’den arabayla Karaburun yarımadası: rota, köyler ve kıyılar.', months: [3, 4, 5, 9, 10, 11] },
  { key: 'urla', query: 'Çeşme Urla rotası', brief: 'Çeşme yolunda Urla molası: çarşı, sanat sokağı, köyler.' },
  { key: 'sigacik', query: 'Çeşme’den Sığacık ve Teos', brief: 'Sığacık kalesi, pazar ve Teos antik kenti ile bir günlük gezi.' },
  { key: 'bayram-tatili', query: 'bayramda Çeşme tatili', brief: 'Bayram ve uzun hafta sonlarında Çeşme: trafik, erken plan, kalabalıktan kaçınma.' },
  { key: 'arabasiz-cesme', query: 'arabasız Çeşme tatili', brief: 'Toplu taşıma ve yürüyüşle Çeşme, Ilıca ve Alaçatı.' },
  { key: 'alacati-pazari', query: 'Alaçatı pazarı', brief: 'Cumartesi pazarında ne bulunur, ne zaman gidilir, neler denenir.' },
  { key: 'tekne-gorgu', query: 'tekne turunda nelere dikkat edilir', brief: 'Tekne turunda güvenlik ve nezaket kuralları: merdiven, atlama, müzik, çöp.', months: [5, 6, 7, 8, 9] },
  { key: 'cesme-hediyelik', query: 'Çeşme’den ne alınır', brief: 'Yöresel hediyelikler: sakız ürünleri, zeytinyağı, otlar, el işleri.' },
]
