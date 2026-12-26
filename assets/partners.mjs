export const PARTNER_ADS = Object.freeze([
  {
    id: 'lenovo',
    brand: 'Lenovo',
    image: 'https://a.impactradius-go.com/display-ad/3831-1503846',
    href: 'https://lenovo.evyy.net/c/7309125/1503846/3831',
    labels: {
      es: 'Lenovo España — Tecnología oficial',
      en: 'Lenovo Spain — Official technology',
      fr: 'Lenovo Espagne — Technologie officielle',
      ar: 'لينوفو إسبانيا — تقنية رسمية'
    }
  },
  {
    id: 'oppo',
    brand: 'OPPO',
    image: 'https://a.impactradius-go.com/display-ad/38996-3974554',
    href: 'https://oppoes.pxf.io/c/7309125/3974554/38996',
    labels: {
      es: 'OPPO España — Smartphones y audio',
      en: 'OPPO Spain — Smartphones and audio',
      fr: 'OPPO Espagne — Smartphones et audio',
      ar: 'OPPO إسبانيا — هواتف وصوتيات'
    }
  },
  {
    id: 'waterdrop',
    brand: 'Waterdrop',
    image: 'https://a.impactradius-go.com/display-ad/25810-3933343',
    href: 'https://waterdropfiltereu.pxf.io/c/7309125/3933343/25810',
    labels: {
      es: 'Waterdrop EU — Filtración para el hogar',
      en: 'Waterdrop EU — Home filtration',
      fr: 'Waterdrop EU — Filtration pour la maison',
      ar: 'Waterdrop EU — تنقية منزلية'
    }
  },
  {
    id: 'electropolis',
    brand: 'electropolis',
    image: 'https://a.impactradius-go.com/display-ad/48050-3963305',
    href: 'https://goto.electropolis.es/c/7309125/3963305/48050',
    labels: {
      es: 'electropolis.es — Ofertas en España',
      en: 'electropolis.es — Offers in Spain',
      fr: 'electropolis.es — Offres en Espagne',
      ar: 'electropolis.es — عروض في إسبانيا'
    }
  }
]);

export const partnerCopy = Object.freeze({
  es: {strip: 'Ofertas de socios · Publicidad', badge: 'Publicidad', cta: 'Ver oferta ↗', sidebar: 'Publicidad'},
  en: {strip: 'Partner offers · Advertising', badge: 'Ad', cta: 'View offer ↗', sidebar: 'Ad'},
  fr: {strip: 'Offres partenaires · Publicité', badge: 'Publicité', cta: 'Voir l’offre ↗', sidebar: 'Publicité'},
  ar: {strip: 'عروض الشركاء · إعلان', badge: 'إعلان', cta: 'عرض العرض ↗', sidebar: 'إعلان'}
});

export function partnerLabel(ad, language) {
  return ad?.labels?.[language] || ad?.labels?.es || ad?.brand || '';
}

export function featuredPartnerAds() {
  return PARTNER_ADS.filter(ad => ad.id !== 'electropolis');
}

export function sidebarPartnerAd() {
  return PARTNER_ADS.find(ad => ad.id === 'electropolis') || PARTNER_ADS[0];
}

export function isSafePartnerAd(ad) {
  try {
    const image = new URL(ad.image);
    const href = new URL(ad.href);
    return image.protocol === 'https:' && href.protocol === 'https:' &&
      image.hostname === 'a.impactradius-go.com' &&
      /(?:^|\.)(?:evyy\.net|pxf\.io|electropolis\.es)$/.test(href.hostname);
  } catch {
    return false;
  }
}
