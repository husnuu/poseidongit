/**
 * Özel turda seçilebilecek tekneler — tur sorgularına eklenen GROQ parçası.
 * Tekne bilgileri (fotoğraf, olanaklar, özellikler, günlük fiyat) "Yat kiralama"
 * dokümanından okunur; yayında olmayan tekneler listeye girmez.
 * Fiyat çözümü: lib/sanity/privateBoats.ts.
 */
export const PRIVATE_BOATS_GROQ = `privateBoatPricing,
  privateBoats[defined(yacht) && yacht->isActive == true]{
    "key": _key,
    recommended,
    price,
    "yacht": yacht->{
      _id,
      name,
      "slug": slug.current,
      priceFrom,
      specifications{ buildYear, capacity, cabins, wc, length, crew },
      amenities,
      mainImage{ alt, "url": asset->url },
      gallery[]{ alt, "url": asset->url },
      blockedDates,
      blockedDatesDaily
    }
  }`

/** Bir teknenin bu turdaki fiyatı (lib/sanity/privateBoats.ts ile aynı kural), privateBoats[] içinde. */
const BOAT_PRICE = `coalesce(price, select(^.privateBoatPricing == "perBoat" => coalesce(yacht->priceFrom, ^.privateTourPrice), ^.privateTourPrice))`
const ACTIVE_BOATS = `privateBoats[yacht->isActive == true]`

/**
 * Tur kartı fiyatı: özel turda tekne listesi varsa en ucuz teknenin fiyatı, yoksa
 * grup fiyatı; normal turda ilk sınıfın ilk fiyatı. `privateTourPriceFrom`:
 * tekne fiyatları farklı — kartta "Başlangıç fiyatı" yazar.
 */
export const TOUR_CARD_PRICE_GROQ = `"priceFrom": select(
    privateTour == true && privateTourPrice > 0 && count(${ACTIVE_BOATS}) > 0 => math::min(${ACTIVE_BOATS}{ "p": ${BOAT_PRICE} }.p),
    privateTour == true && privateTourPrice > 0 => privateTourPrice,
    ticketClasses[0].pricesByAge[0].price
  ),
  "privateTourPriceFrom": privateTour == true && privateTourPrice > 0 && count(array::unique(${ACTIVE_BOATS}{ "p": ${BOAT_PRICE} }.p)) > 1`
