/**
 * KDV dahil tutardan KDV hariç birim fiyat.
 *
 * Kuruşa yuvarlanmış fiyat, üzerine KDV eklendiğinde çekilen tutarı aynen veriyorsa o kullanılır;
 * vermiyorsa (ör. %20'de bazı kuruşlu tutarlar) fiyat daha fazla ondalıkla gönderilir.
 */
export function netUnitPrice(gross: number, vatRate: number): number {
  const exact = gross / (1 + vatRate / 100)
  const cents = Math.round(exact * 100)
  for (const c of [cents, cents - 1, cents + 1]) {
    // KDV tam yarım kuruşa denk geliyorsa yuvarlama yönü belirsizdir; bu fiyat kullanılmaz.
    if ((c * vatRate) % 100 === 50) continue
    const vat = Math.round((c * vatRate) / 100)
    if (c + vat === Math.round(gross * 100)) return c / 100
  }
  return Math.round(exact * 1e6) / 1e6
}

export function sameAmount(a: number, b: number): boolean {
  return Math.abs(a - b) < 0.005
}
