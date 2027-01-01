import type { SiteLocale } from '../config'

export type HelpCenterUiStrings = {
  breadcrumbHome: string
  breadcrumbHelp: string
  breadcrumbCategoryFallback: string
  breadcrumbArticleFallback: string
  metaHelpTitleFallback: string
  metaHelpDescriptionFallback: string
  metaCategoryNotFoundTitle: string
  metaArticleNotFoundTitle: string
  metaCategoryTitleSuffix: string
  metaCategoryDescriptionFallback: (categoryTitle: string) => string
  allHelpTopicsLink: string
  noArticlesInCategory: string
  noArticlesInCategoryCard: string
  articleFallbackTitle: string
  categoryFallbackTitle: string
  categoryCardEyebrowFallback: string
  articleBodyEmpty: string
  relatedArticlesHeading: string
  supportHeading: string
  supportBody: string
  supportHours: (hours: string) => string
  contactWhatsappTitle: string
  contactWhatsappText: string
  contactPhoneTitle: string
  contactFormTitle: string
  contactFormText: string
  searchPlaceholder: string
  searchLabelSrOnly: string
  searchCountNone: string
  searchCountListed: (n: number) => string
  homeSectionEyebrow: string
  homeTopicsHeadingPrimary: string
  homeTopicsHeadingSecondary: string
  homeEmptySearch: string
  homeEmptyNoArticles: string
  filterAllLabel: string
  topicsTitle: string
  questionCount: (n: number) => string
  clearSearch: string
  heroHeading: string
  searchButton: string
  guidesHeading: string
  siblingsHeading: string
}

const TR: HelpCenterUiStrings = {
  breadcrumbHome: 'Ana Sayfa',
  breadcrumbHelp: 'Yardım Merkezi',
  breadcrumbCategoryFallback: 'Kategori',
  breadcrumbArticleFallback: 'Makale',
  metaHelpTitleFallback: 'Yardım Merkezi',
  metaHelpDescriptionFallback:
    'Tekne turu rezervasyonu, tur günü ve sık sorulan konularda yardım.',
  metaCategoryNotFoundTitle: 'Kategori bulunamadı',
  metaArticleNotFoundTitle: 'Makale bulunamadı',
  metaCategoryTitleSuffix: 'Yardım',
  metaCategoryDescriptionFallback: (categoryTitle: string) =>
    `${categoryTitle} kategorisindeki makaleler.`,
  allHelpTopicsLink: 'Tüm yardım konuları',
  noArticlesInCategory: 'Bu kategoride henüz makale yok.',
  noArticlesInCategoryCard: 'Bu kategoride makale yok.',
  articleFallbackTitle: 'Makale',
  categoryFallbackTitle: 'Kategori',
  categoryCardEyebrowFallback: 'Kategori',
  articleBodyEmpty: 'Bu makale için henüz metin eklenmemiş.',
  relatedArticlesHeading: 'İlgili makaleler',
  supportHeading: 'Aradığınız cevabı bulamadınız mı?',
  supportBody:
    'Ekibimiz tekne turu, rezervasyon ve tur günü sorularınız için mesajınızı bekliyor.',
  supportHours: (hours) => `Ekibimize her gün ${hours} arası ulaşabilirsiniz.`,
  contactWhatsappTitle: 'WhatsApp’tan yazın',
  contactWhatsappText: 'Sohbeti başlatın',
  contactPhoneTitle: 'Bizi arayın',
  contactFormTitle: 'Mesaj bırakın',
  contactFormText: 'İletişim formunu açın',
  searchPlaceholder: 'Soru ara…',
  searchLabelSrOnly: 'Yardım makalelerinde ara',
  searchCountNone: 'Eşleşen makale bulunamadı',
  searchCountListed: (n: number) => `${n} sonuç bulundu`,
  homeSectionEyebrow: 'Rehber',
  homeTopicsHeadingPrimary: 'Konulara',
  homeTopicsHeadingSecondary: ' göz atın',
  homeEmptySearch: 'Aramanızla eşleşen soru bulunamadı. Farklı bir kelime deneyin ya da bize yazın.',
  homeEmptyNoArticles: 'Henüz gösterilecek makale yok. Lütfen daha sonra tekrar deneyin.',
  filterAllLabel: 'Tümü',
  topicsTitle: "Konular",
  questionCount: (n) => `${n} soru`,
  clearSearch: "Aramayı temizle",
  heroHeading: 'Size nasıl yardımcı olabiliriz?',
  searchButton: 'Ara',
  guidesHeading: 'Yola çıkmadan önce',
  siblingsHeading: 'Bu konudaki diğer sorular',
}

const EN: HelpCenterUiStrings = {
  breadcrumbHome: 'Home',
  breadcrumbHelp: 'Help center',
  breadcrumbCategoryFallback: 'Category',
  breadcrumbArticleFallback: 'Article',
  metaHelpTitleFallback: 'Help center',
  metaHelpDescriptionFallback:
    'Help with boat tour bookings, tour day questions, and FAQs.',
  metaCategoryNotFoundTitle: 'Category not found',
  metaArticleNotFoundTitle: 'Article not found',
  metaCategoryTitleSuffix: 'Help',
  metaCategoryDescriptionFallback: (categoryTitle: string) =>
    `Articles in the ${categoryTitle} category.`,
  allHelpTopicsLink: 'All help topics',
  noArticlesInCategory: 'There are no articles in this category yet.',
  noArticlesInCategoryCard: 'No articles in this category.',
  articleFallbackTitle: 'Article',
  categoryFallbackTitle: 'Category',
  categoryCardEyebrowFallback: 'Category',
  articleBodyEmpty: 'No body text has been added for this article yet.',
  relatedArticlesHeading: 'Related articles',
  supportHeading: 'Couldn’t find what you need?',
  supportBody:
    'Our team is happy to help with boat tours, bookings, and day-of questions.',
  supportHours: (hours) => `You can reach our team every day, ${hours}.`,
  contactWhatsappTitle: 'Message us on WhatsApp',
  contactWhatsappText: 'Start a chat',
  contactPhoneTitle: 'Call us',
  contactFormTitle: 'Leave a message',
  contactFormText: 'Open the contact form',
  searchPlaceholder: 'Search questions…',
  searchLabelSrOnly: 'Search help articles',
  searchCountNone: 'No matching articles',
  searchCountListed: (n: number) => (n === 1 ? '1 result' : `${n} results`),
  homeSectionEyebrow: 'Guide',
  homeTopicsHeadingPrimary: 'Browse',
  homeTopicsHeadingSecondary: ' topics',
  homeEmptySearch: 'No articles matched your search. Try a different keyword.',
  homeEmptyNoArticles: 'There are no articles to show yet. Please check back later.',
  filterAllLabel: 'All',
  topicsTitle: "Topics",
  questionCount: (n) => `${n} question${n === 1 ? '' : 's'}`,
  clearSearch: "Clear search",
  heroHeading: 'How can we help you?',
  searchButton: 'Search',
  guidesHeading: 'Before you set sail',
  siblingsHeading: 'More questions on this topic',
}

const DE: HelpCenterUiStrings = {
  breadcrumbHome: 'Startseite',
  breadcrumbHelp: 'Hilfe-Center',
  breadcrumbCategoryFallback: 'Kategorie',
  breadcrumbArticleFallback: 'Artikel',
  metaHelpTitleFallback: 'Hilfe-Center',
  metaHelpDescriptionFallback:
    'Hilfe zu Bootstouren, Buchungen und häufigen Fragen.',
  metaCategoryNotFoundTitle: 'Kategorie nicht gefunden',
  metaArticleNotFoundTitle: 'Artikel nicht gefunden',
  metaCategoryTitleSuffix: 'Hilfe',
  metaCategoryDescriptionFallback: (categoryTitle: string) =>
    `Artikel in der Kategorie „${categoryTitle}“.`,
  allHelpTopicsLink: 'Alle Hilfethemen',
  noArticlesInCategory: 'In dieser Kategorie gibt es noch keine Artikel.',
  noArticlesInCategoryCard: 'Keine Artikel in dieser Kategorie.',
  articleFallbackTitle: 'Artikel',
  categoryFallbackTitle: 'Kategorie',
  categoryCardEyebrowFallback: 'Kategorie',
  articleBodyEmpty: 'Für diesen Artikel wurde noch kein Text hinzugefügt.',
  relatedArticlesHeading: 'Verwandte Artikel',
  supportHeading: 'Nicht die richtige Antwort gefunden?',
  supportBody:
    'Unser Team hilft gern bei Bootstouren, Buchungen und Fragen am Reisetag.',
  supportHours: (hours) => `Sie erreichen unser Team täglich von ${hours} Uhr.`,
  contactWhatsappTitle: 'Per WhatsApp schreiben',
  contactWhatsappText: 'Chat starten',
  contactPhoneTitle: 'Rufen Sie uns an',
  contactFormTitle: 'Nachricht senden',
  contactFormText: 'Kontaktformular öffnen',
  searchPlaceholder: 'Frage suchen…',
  searchLabelSrOnly: 'Hilfe-Artikel durchsuchen',
  searchCountNone: 'Keine passenden Artikel',
  searchCountListed: (n: number) => (n === 1 ? '1 Ergebnis' : `${n} Ergebnisse`),
  homeSectionEyebrow: 'Leitfaden',
  homeTopicsHeadingPrimary: 'Themen',
  homeTopicsHeadingSecondary: ' durchsuchen',
  homeEmptySearch: 'Keine Artikel zu Ihrer Suche. Bitte anderen Begriff versuchen.',
  homeEmptyNoArticles: 'Es gibt noch keine Artikel. Bitte später erneut vorbeischauen.',
  filterAllLabel: 'Alle',
  topicsTitle: "Themen",
  questionCount: (n) => `${n} ${n === 1 ? 'Frage' : 'Fragen'}`,
  clearSearch: "Suche löschen",
  heroHeading: 'Wie können wir Ihnen helfen?',
  searchButton: 'Suchen',
  guidesHeading: 'Bevor es losgeht',
  siblingsHeading: 'Weitere Fragen zum Thema',
}

const RU: HelpCenterUiStrings = {
  breadcrumbHome: 'Главная',
  breadcrumbHelp: 'Центр помощи',
  breadcrumbCategoryFallback: 'Категория',
  breadcrumbArticleFallback: 'Статья',
  metaHelpTitleFallback: 'Центр помощи',
  metaHelpDescriptionFallback:
    'Помощь по бронированию морских прогулок, вопросам в день тура и часто задаваемым вопросам.',
  metaCategoryNotFoundTitle: 'Категория не найдена',
  metaArticleNotFoundTitle: 'Статья не найдена',
  metaCategoryTitleSuffix: 'Помощь',
  metaCategoryDescriptionFallback: (categoryTitle: string) =>
    `Статьи в категории «${categoryTitle}».`,
  allHelpTopicsLink: 'Все темы помощи',
  noArticlesInCategory: 'В этой категории пока нет статей.',
  noArticlesInCategoryCard: 'Нет статей в этой категории.',
  articleFallbackTitle: 'Статья',
  categoryFallbackTitle: 'Категория',
  categoryCardEyebrowFallback: 'Категория',
  articleBodyEmpty: 'Текст для этой статьи пока не добавлен.',
  relatedArticlesHeading: 'Похожие статьи',
  supportHeading: 'Не нашли нужный ответ?',
  supportBody:
    'Наша команда рада помочь с морскими прогулками, бронированием и вопросами в день тура.',
  supportHours: (hours) => `Наша команда на связи ежедневно, ${hours}.`,
  contactWhatsappTitle: 'Написать в WhatsApp',
  contactWhatsappText: 'Начать чат',
  contactPhoneTitle: 'Позвоните нам',
  contactFormTitle: 'Оставьте сообщение',
  contactFormText: 'Открыть форму связи',
  searchPlaceholder: 'Поиск вопросов…',
  searchLabelSrOnly: 'Поиск статей помощи',
  searchCountNone: 'Совпадающих статей не найдено',
  searchCountListed: (n: number) => `Найдено: ${n}`,
  homeSectionEyebrow: 'Руководство',
  homeTopicsHeadingPrimary: 'Обзор',
  homeTopicsHeadingSecondary: ' тем',
  homeEmptySearch: 'По вашему запросу не найдено статей. Попробуйте другое слово.',
  homeEmptyNoArticles: 'Пока нет статей для отображения. Загляните позже.',
  filterAllLabel: 'Все',
  topicsTitle: "Темы",
  questionCount: (n) => `Вопросов: ${n}`,
  clearSearch: "Очистить поиск",
  heroHeading: 'Чем мы можем помочь?',
  searchButton: 'Найти',
  guidesHeading: 'Перед отплытием',
  siblingsHeading: 'Другие вопросы по теме',
}

export function getHelpCenterUiStrings(locale: SiteLocale): HelpCenterUiStrings {
  if (locale === 'en') return EN
  if (locale === 'de') return DE
  if (locale === 'ru') return RU
  return TR
}

export function helpSearchLocaleTag(locale: SiteLocale): string {
  if (locale === 'en') return 'en-US'
  if (locale === 'de') return 'de-DE'
  if (locale === 'ru') return 'ru-RU'
  return 'tr-TR'
}
