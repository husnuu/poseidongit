/**
 * Blog yazılarında kullanılan fotoğraf havuzu: işletmenin Sanity'deki kendi
 * çekimleri (`asset`) ve Wikimedia Commons'tan serbest lisanslı Çeşme
 * fotoğrafları (`src`, public/images/blog). Haftalık otomatik yazı da yalnızca
 * bu listeden seçer: her açıklama fotoğrafa bakılarak yazıldı, yapay görsel yok.
 * Commons fotoğraflarında fotoğrafçı ve lisans, yazıda görselin altında gösterilir.
 */

export type BlogPhotoCredit = { author: string; license: string; licenseUrl: string | null; sourceUrl: string }

export type BlogPhoto = {
  /** Sanity görsel belgesi */
  asset?: string
  /** public/ altındaki dosya */
  src?: string
  width: number
  height: number
  alt: string
  caption: string
  credit?: BlogPhotoCredit
}

const BY = (version: '2.0' | '3.0' | '4.0') => ({ license: `CC BY ${version}`, licenseUrl: `https://creativecommons.org/licenses/by/${version}/` })
const BY_SA = (version: '2.0' | '3.0' | '4.0') => ({
  license: `CC BY-SA ${version}`,
  licenseUrl: `https://creativecommons.org/licenses/by-sa/${version}/`,
})
const CC0 = { license: 'CC0', licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/' }
const commons = (file: string) => `https://commons.wikimedia.org/wiki/File:${file}`

export const BLOG_PHOTOS = {
  // ── Serbest lisanslı Çeşme fotoğrafları ──
  'cesme-kalesi-gun-batimi': {
    src: '/images/blog/cesme-kalesi-gun-batimi.jpg', width: 1600, height: 1062,
    alt: 'Gün batımında denizden görünen Çeşme Kalesi', caption: 'Gün batımında Çeşme Kalesi',
    credit: { author: 'David Broad', ...BY('3.0'), sourceUrl: commons('Cesme_Castle,_Turkey_-_panoramio.jpg') },
  },
  'cesme-kalesi-surlar': {
    src: '/images/blog/cesme-kalesi-surlar.jpg', width: 1600, height: 1066,
    alt: 'Çeşme Kalesi’nin surları ve önündeki cadde', caption: 'Çeşme Kalesi’nin surları',
    credit: { author: 'Canercangul', ...BY_SA('4.0'), sourceUrl: commons('%C3%87e%C5%9Fme_Kalesi_2024-09-04_13.54.41_1793279035.JPG') },
  },
  'cesme-kalesi-ici': {
    src: '/images/blog/cesme-kalesi-ici.jpg', width: 1600, height: 1200,
    alt: 'Çeşme Kalesi’nin içindeki bahçe ve minare', caption: 'Kalenin içindeki bahçe',
    credit: { author: 'Justinianus', ...BY_SA('4.0'), sourceUrl: commons('%C3%87e%C5%9Fme_Kalesi_i%C3%A7i_01.jpg') },
  },
  'cesme-marina': {
    src: '/images/blog/cesme-marina.jpg', width: 1600, height: 627,
    alt: 'Kaleden Çeşme Marina ve çarşı manzarası', caption: 'Kaleden Çeşme Marina',
    credit: { author: 'Justinianus', ...BY_SA('4.0'), sourceUrl: commons('%C3%87e%C5%9Fme_genel_g%C3%B6r%C3%BCn%C3%BCm_(cropped).jpg') },
  },
  'cesme-sahil-yuruyus': {
    src: '/images/blog/cesme-sahil-yuruyus.jpg', width: 1600, height: 1200,
    alt: 'Çeşme merkezde deniz kenarındaki yürüyüş yolu', caption: 'Çeşme sahil yürüyüş yolu',
    credit: { author: 'DJLeamen', ...CC0, sourceUrl: commons('%C3%87e%C5%9Fme_Waterfront_(07-30-24).jpg') },
  },
  'dalyan-balikci-tekneleri': {
    src: '/images/blog/dalyan-balikci-tekneleri.jpg', width: 1600, height: 1071,
    alt: 'Dalyan’da kıyıya bağlı balıkçı tekneleri', caption: 'Dalyan’da balıkçı tekneleri',
    credit: { author: 'David Broad', ...BY('3.0'), sourceUrl: commons('Dalyan,_Turkey_-_panoramio.jpg') },
  },
  'ildir-kiyisi': {
    src: '/images/blog/ildir-kiyisi.jpg', width: 1600, height: 1200,
    alt: 'Ildırı kıyısında turkuaz deniz', caption: 'Ildırı kıyıları',
    credit: { author: 'Kadı Kadı', ...BY('2.0'), sourceUrl: commons('Ild%C4%B1r,_%C4%B0zmir.jpg') },
  },
  'erythrai-athena-tapinagi': {
    src: '/images/blog/erythrai-athena-tapinagi.jpg', width: 1600, height: 1068,
    alt: 'Erythrai’de Athena Tapınağı kalıntıları ve deniz manzarası', caption: 'Erythrai’de Athena Tapınağı kalıntıları',
    credit: { author: 'Following Hadrian', ...BY_SA('2.0'), sourceUrl: commons('The_ruins_of_the_Archaic_Temple_of_Athena_Polias,_Erythrae,_Ionia,_Turkey_-_53785370073.jpg') },
  },
  'ilica-denizi': {
    src: '/images/blog/ilica-denizi.jpg', width: 1600, height: 1200,
    alt: 'Ilıca’da berrak ve sığ deniz', caption: 'Ilıca’nın berrak denizi',
    credit: { author: 'Robot8A', ...BY_SA('4.0'), sourceUrl: commons('Izmir_Aug_2023_11_57_43_618000.jpeg') },
  },
  'ilica-manzarasi': {
    src: '/images/blog/ilica-manzarasi.jpg', width: 1600, height: 1062,
    alt: 'Ilıca kıyısı ve kırmızı çatılı evler', caption: 'Ilıca kıyısına yukarıdan bakış',
    credit: { author: 'David Broad', ...BY('3.0'), sourceUrl: commons('Cesme_Turkey_from_Sheraton_-_panoramio.jpg') },
  },
  'alacati-tas-evler': {
    src: '/images/blog/alacati-tas-evler.jpg', width: 1600, height: 1179,
    alt: 'Alaçatı’da mavi panjurlu ve cumbalı taş evler', caption: 'Alaçatı’nın cumbalı taş evleri',
    credit: { author: 'OscarKosy', license: 'Kamu malı', licenseUrl: null, sourceUrl: commons('Cesme-streets.JPG') },
  },
  'alacati-aksam': {
    src: '/images/blog/alacati-aksam.jpg', width: 1600, height: 720,
    alt: 'Akşam saatlerinde Alaçatı’da taş döşeli bir sokak', caption: 'Alaçatı’da akşamüstü',
    credit: { author: 'Satirdan kahraman', ...BY_SA('4.0'), sourceUrl: commons('Ala%C3%A7at%C4%B1_2024_Eyl%C3%BCl_8.jpg') },
  },
  'alacati-degirmenler': {
    src: '/images/blog/alacati-degirmenler.jpg', width: 1600, height: 720,
    alt: 'Alaçatı yel değirmenlerine çıkan merdivenler', caption: 'Alaçatı yel değirmenlerine çıkan yol',
    credit: { author: 'Satirdan kahraman', ...BY_SA('4.0'), sourceUrl: commons('Ala%C3%A7at%C4%B1_2024_Eyl%C3%BCl_7.jpg') },
  },
  'port-alacati': {
    src: '/images/blog/port-alacati.jpg', width: 1600, height: 1066,
    alt: 'Port Alaçatı’nın kanalları ve evleri, havadan', caption: 'Havadan Port Alaçatı',
    credit: { author: 'Gorkemssc', ...CC0, sourceUrl: commons('Aerial_view_of_Port_Ala%C3%A7at%C4%B1,_%C3%87e%C5%9Fme.jpg') },
  },
  'alacati-sorf': {
    src: '/images/blog/alacati-sorf.jpg', width: 1600, height: 1200,
    alt: 'Alaçatı plajında rüzgâr sörfü tahtaları ve sörfçüler', caption: 'Alaçatı’da rüzgâr sörfü',
    credit: { author: 'Orçun Dalarslan', ...BY('3.0'), sourceUrl: commons('Alacati.JPG') },
  },
  'cesme-kumrusu': {
    src: '/images/blog/cesme-kumrusu.jpg', width: 1600, height: 1200,
    alt: 'Domatesli ve kaşarlı Çeşme kumrusu', caption: 'Domatesli ve kaşarlı Çeşme kumrusu',
    credit: { author: 'BSRF', ...BY_SA('4.0'), sourceUrl: commons('Kumru_in_%C3%87e%C5%9Fme.jpg') },
  },
  'sakizli-dondurma': {
    src: '/images/blog/sakizli-dondurma.jpg', width: 1600, height: 942,
    alt: 'Lor tatlısının yanında sakızlı dondurma', caption: 'Lor tatlısı ve sakızlı dondurma',
    credit: { author: 'SutKartonu', ...CC0, sourceUrl: commons('Lor_Tatl%C4%B1s%C4%B1_and_Mastic_Ice_Cream.jpg') },
  },
  'dondurma-tezgahi': {
    src: '/images/blog/dondurma-tezgahi.jpg', width: 1600, height: 720,
    alt: 'Alaçatı’da bir dondurma tezgâhı', caption: 'Alaçatı’da dondurma tezgâhı',
    credit: { author: 'Satirdan kahraman', ...BY_SA('4.0'), sourceUrl: commons('Ala%C3%A7at%C4%B1_2024_Eyl%C3%BCl_10.jpg') },
  },
  'sakiz-mesta': {
    src: '/images/feribot/sakiz/mesta.jpg', width: 1600, height: 1067,
    alt: 'Sakız Adası’nda Mesta köyünün kemerli sokakları', caption: 'Sakız Adası’nda Mesta köyü',
    credit: { author: 'Konstantinos Zannaras', ...BY_SA('4.0'), sourceUrl: commons('MESTA_CHIOS_GREECE_131%CE%91.jpg') },
  },
  'sakiz-pirgi': {
    src: '/images/feribot/sakiz/pirgi.jpg', width: 1600, height: 1067,
    alt: 'Sakız Adası’nda Pirgi köyünün desenli ev cepheleri', caption: 'Pirgi köyünün desenli cepheleri',
    credit: { author: 'Eva-tzi', ...BY_SA('4.0'), sourceUrl: commons('Pyrgi_village_photo_3.jpg') },
  },

  // ── İşletmenin kendi fotoğrafları (Sanity) ──
  'mavi-koy': {
    asset: 'image-79a5b115a07b9e7d07fe11108615b70b084a44a7-8192x6144-jpg', width: 8192, height: 6144,
    alt: 'Mavi Koy’da demirli Poseidon teknesi, havadan', caption: 'Mavi Koy (Akvaryum)',
  },
  'esek-adasi': {
    asset: 'image-2219e3d705424f342adfb91d5b9c1c5f4eda6076-8192x6144-jpg', width: 8192, height: 6144,
    alt: 'Eşek Adası’nın sahili ve tepeleri, havadan', caption: 'Eşek Adası',
  },
  'esek-adasi-esekler': {
    asset: 'image-8c375a7cbb49c905bcd57dac8cb41a4d79564a83-1280x719-jpg', width: 1280, height: 719,
    alt: 'Eşek Adası’nın eşekleri ve onları izleyen ziyaretçiler', caption: 'Adaya adını veren eşekler',
  },
  'makri-adasi': {
    asset: 'image-14fa4a27ca587b630ccf05250a69c52b2b3996e6-8192x6144-jpg', width: 8192, height: 6144,
    alt: 'Makri Adası’nda yeşil tepelerle çevrili koy, havadan', caption: 'Makri Adası',
  },
  'mercan-adasi': {
    asset: 'image-f809f2f0f5babec569f4fadff2fecdd370c7da17-4032x2268-webp', width: 4032, height: 2268,
    alt: 'Mercan Adası kıyısında Poseidon teknesi', caption: 'Mercan Adası',
  },
  'kis-limani': {
    asset: 'image-4afff141ffce093f5a2c31718550c34fa490efcc-1500x843-webp', width: 1500, height: 843,
    alt: 'Kış Limanı’nın turkuaz suyunda Poseidon teknesi, havadan', caption: 'Kış Limanı',
  },
  'adalar-havadan': {
    asset: 'image-4abce6c8a0f0e3a78c182ce8d619aeb82b7ff95d-8192x6144-jpg', width: 8192, height: 6144,
    alt: 'Çeşme açıklarında korunaklı bir koy ve tekneler, havadan', caption: 'Çeşme açıklarındaki adalar ve koylar',
  },
  'kayalik-koy': {
    asset: 'image-64cd3086efe8029fceb3ae13771330c91581f300-8192x6144-jpg', width: 8192, height: 6144,
    alt: 'Beyaz kayalıkların önünde turkuaz denizde yüzen ve kürek çeken misafirler', caption: 'Kayalıkların önünde yüzme molası',
  },
  'yuzme-molasi': {
    asset: 'image-da4a54b7214eccc87898726bd433dcdb8b199b9c-8192x6144-jpg', width: 8192, height: 6144,
    alt: 'Koyda demirli tekne ve çevresinde yüzen misafirler, havadan', caption: 'Koyda yüzme molası',
  },
  'ust-guverte': {
    asset: 'image-015b86cc192d8152ecf1d11bc8c0ed6d796a88a5-4032x2268-jpg', width: 4032, height: 2268,
    alt: 'Turkuaz suda demirli teknenin şezlonglu üst güvertesi', caption: 'Teknenin üst güvertesi',
  },
  'sahil-ve-iskele': {
    asset: 'image-205d33b874cabda0b7d5e375ff98b73c25662dbf-4032x2268-jpg', width: 4032, height: 2268,
    alt: 'Kumsalın önünde iskeleye yanaşmış Poseidon teknesi', caption: 'Kumsalın önünde mola',
  },
  'gun-batimi-teknede': {
    asset: 'image-17b090f34ae2cb7eca5c284393834aab43888f05-1440x960-jpg', width: 1440, height: 960,
    alt: 'Gün batımında teknenin güvertesinde dört arkadaş', caption: 'Denizde gün batımı',
  },
  'tuplu-dalis': {
    asset: 'image-72b332cc3ece941643c3f05a3c5d8048f438d2bc-1600x1200-jpg', width: 1600, height: 1200,
    alt: 'Renkli deniz canlılarının yanında tüplü dalış yapan dalgıç', caption: 'Çeşme’de tüplü dalış',
  },
} satisfies Record<string, BlogPhoto>

/** Eski yazıların kapakları (üzerinde yazı ya da belirli bir tekne var): panelde seçilebilir, otomatik yazıda kullanılmaz. */
const COVER_ONLY_PHOTOS: Record<string, BlogPhoto> = {
  'kapak-tekne-hazirlik': { asset: 'image-848e41cd409348c196517a5e35c1acd85eafeba1-1448x1086-png', width: 1448, height: 1086, alt: 'Teknenin güvertesinde oturan neşeli bir arkadaş grubu, önde şnorkel takımı', caption: '' },
  'kapak-tekne-rehberi': { asset: 'image-89582bbe1dbb054439ada1d607a8c6a1371db06b-1536x1024-png', width: 1536, height: 1024, alt: 'Demirli bir teknenin yanında turkuaz suda yüzen misafirler', caption: '' },
  'kapak-tekne-beach-club': { asset: 'image-9b459b256ecd4f7c119aff5e325c1a28ca36fa16-1536x1024-png', width: 1536, height: 1024, alt: 'Berrak suda demirli tekne ve yüzen misafirlerin havadan görünümü', caption: '' },
  'kapak-guzel-koylar': { asset: 'image-657115eb0ac2266ff4b4b984367cc41d9dce73be-1536x1024-png', width: 1536, height: 1024, alt: 'Tepelerle çevrili bir koyda demirli tekneler ve yüzen misafirler', caption: '' },
}

export type BlogPhotoKey = keyof typeof BLOG_PHOTOS

export function isBlogPhotoKey(v: string): v is BlogPhotoKey {
  return Object.prototype.hasOwnProperty.call(BLOG_PHOTOS, v)
}

export function blogPhoto(key: BlogPhotoKey): BlogPhoto {
  return BLOG_PHOTOS[key]
}

/** Site kodundaki tüm fotoğraflar (panel listesi). */
export const BUILTIN_PHOTOS: Record<string, BlogPhoto> = { ...BLOG_PHOTOS, ...COVER_ONLY_PHOTOS }

/** Anahtardan fotoğraf; panelden yüklenenler `uploads` ile verilir. */
export function findPhoto(key: string | null | undefined, uploads: Record<string, BlogPhoto> = {}): BlogPhoto | null {
  if (!key) return null
  if (Object.prototype.hasOwnProperty.call(BUILTIN_PHOTOS, key)) return BUILTIN_PHOTOS[key]
  return Object.prototype.hasOwnProperty.call(uploads, key) ? uploads[key] : null
}
