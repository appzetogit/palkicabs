// Search engines run this page's JavaScript, so head tags and structured data follow the admin's content.
const SITE = 'https://ashwaghosh.in';

const tag = (selector, create) => document.head.querySelector(selector) || document.head.appendChild(create());
const element = (name, attrs) => () => Object.assign(document.createElement(name), attrs);
const meta = (key, name, value) => tag(`meta[${key}="${name}"]`, () => {
  const node = document.createElement('meta');
  node.setAttribute(key, name);
  return node;
}).setAttribute('content', value);

const absolute = (url) => (url ? new URL(url, SITE).href : undefined);

export const organizationSchema = (content) => {
  const { company, founder, brands } = content;
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${SITE}/#organization`,
    name: company.name,
    alternateName: [company.shortName, 'अश्वघोष प्राइवेट लिमिटेड'],
    url: `${SITE}/`,
    logo: absolute(company.logo),
    slogan: company.tagline.en,
    email: company.email,
    telephone: company.phone && `+91${company.phone.replace(/\D/g, '').slice(-10)}`,
    address: company.address.en || undefined,
    founder: { '@type': 'Person', name: founder.name, jobTitle: founder.role.en, image: absolute(founder.photo), sameAs: company.instagramUrl || undefined },
    brand: brands.map((b) => ({ '@type': 'Brand', name: b.name, slogan: b.tagline?.en, logo: absolute(b.image) })),
    sameAs: [company.instagramUrl, company.youtubeUrl, company.facebookUrl, company.linkedinUrl].filter(Boolean),
  };
};

// One description per page: repeated ones make Google write its own.
export const description = (path, content, t) => {
  const { company, hero, about, palkicabs, founder, partnership, careers, mission, vision } = content;
  const pages = {
    '/': t(hero.description),
    '/about': t(about.body),
    '/vision-mission': `${t(vision)} ${t(mission)}`,
    '/leadership': `${founder.name}, ${t(founder.role)} - ${company.name}. ${t(founder.quote)}`,
    '/brands': `${company.name}: ${content.brands.map((b) => `${b.name} - ${t(b.tagline)}`).join(', ')}`,
    '/palkicabs': `${t(palkicabs.description)} ${t(palkicabs.objective)}`,
    '/partnerships': `${t(partnership.intro)} ${partnership.partnerTypes.map((p) => t(p.title)).join(', ')}.`,
    '/careers': `${t(careers.intro)} ${careers.departments.map(t).join(', ')}.`,
    '/news': `Announcements and updates from ${company.name}.`,
    '/contact': `Contact ${company.name}: ${company.phone}, ${company.email}. ${t(company.address)}`,
  };
  return (pages[path] || `${document.title} - ${company.name}`).replace(/\s+/g, ' ').trim().slice(0, 160);
};

export const applySeo = (path, content, t) => {
  const url = `${SITE}${path}`;
  const text = description(path, content, t);
  tag('link[rel="canonical"]', element('link', { rel: 'canonical' })).setAttribute('href', url);
  meta('name', 'description', text);
  meta('property', 'og:title', document.title);
  meta('property', 'og:description', text);
  meta('property', 'og:url', url);
  tag('script#org-schema', element('script', { id: 'org-schema', type: 'application/ld+json' })).textContent = JSON.stringify(organizationSchema(content));
};
