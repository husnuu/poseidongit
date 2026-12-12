import type { QrOrderStatus } from './config'

/** QR menü müşteri ekranları (menü, sepet, ödeme, takip) — Türkçe ve İngilizce. */
export type QrCustomerText = {
  numberLocale: string
  deliverTo: string
  deliveryNote: string
  locationLocked: string
  closedTitle: string
  closedBody: string
  add: string
  increase: (title: string) => string
  decrease: (title: string) => string
  inCart: (n: number) => string
  viewCart: string
  cartTitle: string
  cartEmpty: string
  addNote: string
  editNote: string
  notePlaceholder: string
  orderNoteLabel: string
  orderNotePlaceholder: string
  total: string
  continueToPayment: string
  preparingSummary: string
  summaryTitle: string
  summaryIntro: string
  priceChanged: string
  payWithCard: (amount: string) => string
  securePayment: string
  redirecting: string
  back: string
  close: string
  remove: string
  soldOutRemoved: string
  paymentFailed: string
  genericError: string
  offline: string
  expiredRestart: string
  myOrders: string
  orderShort: (no: string) => string
  // Takip
  orderReceived: string
  orderNo: string
  delivery: string
  receivedBody: string
  verifyingTitle: string
  verifyingBody: string
  verifyingLong: string
  failedTitle: string
  failedBody: string
  backToMenu: string
  newOrder: string
  statusTitle: Record<QrOrderStatus, string>
  statusBody: Record<QrOrderStatus, string>
  steps: { paid: string; preparing: string; ready: string; delivered: string }
  items: string
  note: string
  copyLink: string
  linkCopied: string
  trackHint: string
  cancelledRefund: string
  refunded: string
  liveUpdates: string
  reconnecting: string
  invalidQrTitle: string
  invalidQrBody: string
  langLabel: string
}

const TR: QrCustomerText = {
  numberLocale: 'tr-TR',
  deliverTo: 'Teslimat konumu',
  deliveryNote: 'Siparişiniz bulunduğunuz alana teslim edilecektir.',
  locationLocked: 'Konum, okuttuğunuz QR koddan alınır ve değiştirilemez.',
  closedTitle: 'Şu anda online sipariş alınmıyor',
  closedBody: 'Menüyü inceleyebilirsiniz. Siparişleriniz için bar ekibimize başvurabilirsiniz.',
  add: 'Ekle',
  increase: (t) => `${t}: bir adet artır`,
  decrease: (t) => `${t}: bir adet azalt`,
  inCart: (n) => `${n} ürün`,
  viewCart: 'Sepeti gör',
  cartTitle: 'Sepetiniz',
  cartEmpty: 'Sepetiniz boş. Menüden ürün ekleyin.',
  addNote: 'Not ekle',
  editNote: 'Notu düzenle',
  notePlaceholder: 'Örn. buzsuz, az şekerli',
  orderNoteLabel: 'Sipariş notu',
  orderNotePlaceholder: 'Ekibimize iletmek istediğiniz bir not (isteğe bağlı)',
  total: 'Toplam',
  continueToPayment: 'Ödemeye geç',
  preparingSummary: 'Sipariş hazırlanıyor…',
  summaryTitle: 'Ödeme',
  summaryIntro: 'Sipariş özetinizi kontrol edin.',
  priceChanged: 'Bazı ürünlerin fiyatı güncellendi. Aşağıdaki tutar günceldir.',
  payWithCard: (a) => `Kartla öde · ${a}`,
  securePayment: 'Ödeme, İş Bankası güvenli ödeme sayfasında 3D Secure ile alınır. Kart bilgileriniz bize ulaşmaz.',
  redirecting: 'Güvenli ödeme sayfasına yönlendiriliyorsunuz…',
  back: 'Geri',
  close: 'Kapat',
  remove: 'Çıkar',
  soldOutRemoved: 'Bazı ürünler şu anda tükendi ve sepetinizden çıkarıldı.',
  paymentFailed: 'Ödeme tamamlanamadı. Kartınızdan çekim yapılmadıysa tekrar deneyebilirsiniz.',
  genericError: 'Bir sorun oluştu. Lütfen tekrar deneyin.',
  offline: 'İnternet bağlantısı yok. Bağlantı gelince tekrar deneyin.',
  expiredRestart: 'Ödeme süresi doldu, sipariş yenilendi. Lütfen tekrar ödeyin.',
  myOrders: 'Siparişleriniz',
  orderShort: (no) => `Sipariş #${no}`,
  orderReceived: 'Siparişiniz alındı!',
  orderNo: 'Sipariş No',
  delivery: 'Teslimat',
  receivedBody: 'Siparişiniz hazırlanıyor ve bulunduğunuz alana teslim edilecek.',
  verifyingTitle: 'Ödemeniz doğrulanıyor',
  verifyingBody: 'Bankadan onay bekleniyor. Bu sayfa kendiliğinden güncellenecek.',
  verifyingLong: 'Ödemeniz ekibimiz tarafından kontrol ediliyor. Kartınızdan çekim yapıldıysa siparişiniz kısa sürede hazırlanmaya başlayacak.',
  failedTitle: 'Ödeme alınamadı',
  failedBody: 'Kartınızdan çekim yapılmadı. Menüye dönüp tekrar deneyebilirsiniz.',
  backToMenu: 'Menüye dön',
  newOrder: 'Yeni sipariş ver',
  statusTitle: {
    awaiting_payment: 'Ödeme bekleniyor',
    new: 'Siparişiniz alındı!',
    preparing: 'Siparişiniz hazırlanıyor',
    ready: 'Siparişiniz hazır',
    delivered: 'Siparişiniz teslim edildi',
    cancelled: 'Siparişiniz iptal edildi',
  },
  statusBody: {
    awaiting_payment: 'Ödeme tamamlanınca siparişiniz ekibimize iletilir.',
    new: 'Siparişiniz hazırlanıyor ve bulunduğunuz alana teslim edilecek.',
    preparing: 'Ekibimiz siparişinizi hazırlıyor.',
    ready: 'Siparişiniz hazırlandı, bulunduğunuz alana getiriliyor.',
    delivered: 'Afiyet olsun! Yeni bir sipariş vermek için menüye dönebilirsiniz.',
    cancelled: 'Siparişiniz iptal edildi. Ödeme iadesi için ekibimizle görüşebilirsiniz.',
  },
  steps: { paid: 'Alındı', preparing: 'Hazırlanıyor', ready: 'Teslime hazır', delivered: 'Teslim edildi' },
  items: 'Ürünler',
  note: 'Not',
  copyLink: 'Takip bağlantısını kopyala',
  linkCopied: 'Bağlantı kopyalandı',
  trackHint: 'Bu sayfayı kapatsanız da bağlantıyla siparişinizi takip edebilirsiniz.',
  cancelledRefund: 'İade süreci ekibimiz tarafından ayrıca yürütülür.',
  refunded: 'Ödemeniz iade edildi.',
  liveUpdates: 'Durum otomatik güncellenir',
  reconnecting: 'Bağlantı bekleniyor…',
  invalidQrTitle: 'Bu QR kod kullanılamıyor',
  invalidQrBody: 'QR kod tanınmadı ya da bu konum artık kullanılmıyor. Lütfen ekibimize başvurun.',
  langLabel: 'Dil',
}

const EN: QrCustomerText = {
  numberLocale: 'en-US',
  deliverTo: 'Delivery to',
  deliveryNote: 'Your order will be brought to where you are.',
  locationLocked: 'The location comes from the QR code you scanned and cannot be changed.',
  closedTitle: 'Online ordering is closed right now',
  closedBody: 'You can still browse the menu. Please ask our bar team to order.',
  add: 'Add',
  increase: (t) => `${t}: add one`,
  decrease: (t) => `${t}: remove one`,
  inCart: (n) => `${n} ${n === 1 ? 'item' : 'items'}`,
  viewCart: 'View cart',
  cartTitle: 'Your cart',
  cartEmpty: 'Your cart is empty. Add something from the menu.',
  addNote: 'Add a note',
  editNote: 'Edit note',
  notePlaceholder: 'E.g. no ice, less sugar',
  orderNoteLabel: 'Order note',
  orderNotePlaceholder: 'Anything our team should know (optional)',
  total: 'Total',
  continueToPayment: 'Continue to payment',
  preparingSummary: 'Preparing your order…',
  summaryTitle: 'Payment',
  summaryIntro: 'Please check your order.',
  priceChanged: 'Some prices have been updated. The amount below is current.',
  payWithCard: (a) => `Pay by card · ${a}`,
  securePayment: 'Payment is taken on İş Bankası’s secure 3D Secure page. We never see your card details.',
  redirecting: 'Taking you to the secure payment page…',
  back: 'Back',
  close: 'Close',
  remove: 'Remove',
  soldOutRemoved: 'Some items have just sold out and were removed from your cart.',
  paymentFailed: 'The payment was not completed. If your card was not charged, you can try again.',
  genericError: 'Something went wrong. Please try again.',
  offline: 'No internet connection. Please try again when you are back online.',
  expiredRestart: 'The payment window expired and your order was renewed. Please pay again.',
  myOrders: 'Your orders',
  orderShort: (no) => `Order #${no}`,
  orderReceived: 'Order received!',
  orderNo: 'Order no.',
  delivery: 'Delivery',
  receivedBody: 'Your order is being prepared and will be brought to where you are.',
  verifyingTitle: 'Confirming your payment',
  verifyingBody: 'Waiting for the bank’s confirmation. This page updates by itself.',
  verifyingLong: 'Our team is checking your payment. If your card was charged, your order will be prepared shortly.',
  failedTitle: 'Payment not received',
  failedBody: 'Your card was not charged. You can go back to the menu and try again.',
  backToMenu: 'Back to menu',
  newOrder: 'Place another order',
  statusTitle: {
    awaiting_payment: 'Waiting for payment',
    new: 'Order received!',
    preparing: 'Your order is being prepared',
    ready: 'Your order is ready',
    delivered: 'Your order has been delivered',
    cancelled: 'Your order was cancelled',
  },
  statusBody: {
    awaiting_payment: 'Your order goes to our team once the payment is complete.',
    new: 'Your order is being prepared and will be brought to where you are.',
    preparing: 'Our team is preparing your order.',
    ready: 'Your order is ready and on its way to you.',
    delivered: 'Enjoy! You can go back to the menu to order again.',
    cancelled: 'Your order was cancelled. Please talk to our team about the refund.',
  },
  steps: { paid: 'Received', preparing: 'Preparing', ready: 'Ready', delivered: 'Delivered' },
  items: 'Items',
  note: 'Note',
  copyLink: 'Copy tracking link',
  linkCopied: 'Link copied',
  trackHint: 'You can follow your order with this link even after closing the page.',
  cancelledRefund: 'Our team handles the refund separately.',
  refunded: 'Your payment has been refunded.',
  liveUpdates: 'Updates automatically',
  reconnecting: 'Waiting for connection…',
  invalidQrTitle: 'This QR code cannot be used',
  invalidQrBody: 'The QR code was not recognised or this spot is no longer in use. Please ask our team.',
  langLabel: 'Language',
}

export function getQrCustomerText(locale: 'tr' | 'en'): QrCustomerText {
  return locale === 'en' ? EN : TR
}

export function formatQrPrice(n: number, numberLocale: string): string {
  return new Intl.NumberFormat(numberLocale, { style: 'currency', currency: 'TRY', maximumFractionDigits: 2, minimumFractionDigits: 0 }).format(n)
}
