import { useRef, useState } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  Bike, Briefcase, CalendarCheck, Car, CarTaxiFront, Handshake, Lightbulb, Mail, MapPin, Newspaper,
  Package, Phone, Quote, Rocket, Scale, ShieldCheck, Star, Target, TrendingUp, Trophy, Users,
} from 'lucide-react';
import { Btn, Heading, Reveal, SocialIcon, Socials, mailHref, useSite } from './ui';
import LeadForm from './forms';

const SERVICE_ICONS = { bike: Bike, auto: CarTaxiFront, cab: Car, parcel: Package, event: CalendarCheck };
const VALUE_ICONS = [ShieldCheck, Lightbulb, Scale, Users, Star, Handshake];
const HIGHLIGHT_ICONS = [Trophy, Handshake, TrendingUp];

const Banner = ({ title, sub }) => (
  <header className="banner">
    <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }} className="wrap">
      <h1>{title}</h1>
      {sub && <p>{sub}</p>}
    </motion.div>
  </header>
);

const Hero = () => {
  const { content, t, w } = useSite();
  const { hero } = content;
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const y = useTransform(scrollYProgress, [0, 1], ['0%', '22%']);
  const fade = useTransform(scrollYProgress, [0, 0.8], [1, 0.2]);
  const rise = (delay) => ({ initial: { opacity: 0, y: 40 }, animate: { opacity: 1, y: 0 }, transition: { delay, duration: 0.8, ease: [0.22, 1, 0.36, 1] } });

  return (
    <section className="hero" ref={ref}>
      <motion.div className="hero-bg" style={{ y }}><img src={hero.image} alt="" fetchPriority="high" /></motion.div>
      <div className="hero-glow" />
      <motion.div className="wrap hero-body" style={{ opacity: fade }}>
        <motion.h1 {...rise(0.1)}>{t(hero.title)}<br /><span className="gold-text">{t(hero.highlight)}</span></motion.h1>
        <motion.p className="hero-lead" {...rise(0.3)}>{t(hero.description)}</motion.p>
        <motion.div className="actions" {...rise(0.45)}>
          <Btn to="/about">{w.explore}</Btn>
          <Btn to="/palkicabs" ghost>{w.explorePalki}</Btn>
          <Btn to="/partnerships" ghost>{w.partnerUs}</Btn>
          <Btn to="/contact" ghost>{w.contact}</Btn>
        </motion.div>
        <motion.p className="hero-script" {...rise(0.65)}>{t(hero.script)}</motion.p>
      </motion.div>
    </section>
  );
};

const Ticker = () => {
  const { content, t } = useSite();
  const items = content.palkicabs.services;
  return (
    <div className="ticker" aria-hidden="true">
      <div>{[...items, ...items, ...items, ...items].map((s, i) => <span key={i}>{t(s.title)}<b>✦</b></span>)}</div>
    </div>
  );
};

const AboutBlock = ({ full }) => {
  const { content, t, w } = useSite();
  const { about } = content;
  return (
    <section className="section dark">
      <div className="wrap split">
        <Reveal x={-40} y={0} className="framed"><img src={about.image} alt={content.company.name} loading="lazy" /></Reveal>
        <Reveal x={40} y={0}>
          <h2>{t(about.title)}</h2>
          <p>{t(about.body)}</p>
          {full && <p>{t(about.body2)}</p>}
          <ul className="highlights">
            {about.highlights.map((h, i) => {
              const Icon = HIGHLIGHT_ICONS[i % HIGHLIGHT_ICONS.length];
              return <li key={i}><Icon size={22} />{t(h.title)}</li>;
            })}
          </ul>
          {!full && <Btn to="/about" ghost>{w.knowMore}</Btn>}
        </Reveal>
      </div>
    </section>
  );
};

const ServiceGrid = ({ detailed }) => {
  const { content, t } = useSite();
  return (
    <div className={`services${detailed ? ' detailed' : ''}`}>
      {content.palkicabs.services.map((s, i) => {
        const Icon = SERVICE_ICONS[s.icon] || Car;
        return (
          <Reveal key={i} delay={i * 0.08} className="service">
            <span className="icon-ring"><Icon size={26} /></span>
            <strong>{t(s.title)}</strong>
            {detailed && <small>{t(s.text)}</small>}
          </Reveal>
        );
      })}
    </div>
  );
};

const PalkiWordmark = () => <span className="palki-word">PAL<em>KI</em>CABS</span>;

const BrandsBlock = () => {
  const { content, t, w } = useSite();
  const palkiLogo = content.brands.find((brand) => brand.name?.toUpperCase() === 'PALKICABS')?.image;
  return (
    <section className="section light">
      <div className="wrap brands-row">
        <Reveal>
          <h2>{w.brands}</h2>
          <p>{w.portfolio}</p>
          <Btn to="/brands">{w.viewBrands}</Btn>
        </Reveal>
        <Reveal delay={0.1} className="palki-card">
          {palkiLogo && <img src={palkiLogo} alt="" loading="lazy" />}
          <PalkiWordmark />
          <p>{t(content.palkicabs.tagline)}</p>
          <small>{w.trusted}</small>
        </Reveal>
        <div>
          <h3>{w.services}</h3>
          <ServiceGrid />
        </div>
      </div>
    </section>
  );
};

const VisionBlock = () => {
  const { content, t, w, lang } = useSite();
  const other = lang === 'en' ? 'hi' : 'en';
  return (
    <section className="section dark skyline">
      <div className="wrap two">
        {[[Target, w.ourVision, content.vision], [Rocket, w.ourMission, content.mission]].map(([Icon, title, value], i) => (
          <Reveal key={title} delay={i * 0.15} className="glass">
            <span className="icon-ring big"><Icon size={34} /></span>
            <h3>{title}</h3>
            <p>{t(value)}</p>
            <p className="second">{value[other]}</p>
          </Reveal>
        ))}
      </div>
    </section>
  );
};

const ValuesBlock = () => {
  const { content, t, w } = useSite();
  return (
    <section className="section cream">
      <div className="wrap">
        <Heading title={w.values} />
        <div className="cards three">
          {content.values.map((v, i) => {
            const Icon = VALUE_ICONS[i % VALUE_ICONS.length];
            return (
              <Reveal key={i} delay={(i % 3) * 0.1} className="card">
                <Icon size={28} />
                <h3>{t(v.title)}</h3>
                <p>{t(v.text)}</p>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
};

const FounderBlock = ({ full }) => {
  const { content, t, w } = useSite();
  const { founder, company } = content;
  const paragraphs = t(founder.bio).split('\n').filter(Boolean);
  return (
    <section className="section light founder">
      <div className="wrap split">
        <Reveal x={-40} y={0} className="founder-photo"><img src={founder.photo} alt={founder.name} loading="lazy" /></Reveal>
        <Reveal x={40} y={0}>
          <span className="kicker">{w.founderCeo}</span>
          <h2>{founder.name}</h2>
          <p className="role">{t(founder.role)}</p>
          <blockquote><Quote size={22} />{t(founder.quote)}</blockquote>
          {(full ? paragraphs : paragraphs.slice(1, 2)).map((p) => <p key={p}>{p}</p>)}
          <div className="actions">
            {!full && <Btn to="/leadership">{w.readMore}</Btn>}
            {company.instagramUrl && (
              <a className="insta" href={company.instagramUrl} target="_blank" rel="noreferrer"><SocialIcon name="instagram" />{company.instagramHandle}</a>
            )}
          </div>
        </Reveal>
      </div>
    </section>
  );
};

const PromoCards = () => {
  const { content, t, w } = useSite();
  const cards = [
    [Handshake, w.partners, t(content.partnership.intro), '/partnerships', w.partnerUs],
    [Briefcase, w.careers, t(content.careers.intro), '/careers', w.viewJobs],
    [Newspaper, w.news, content.news[0] ? t(content.news[0].title) : w.noNews, '/news', w.viewNews],
  ];
  return (
    <section className="section dark">
      <div className="wrap cards three">
        {cards.map(([Icon, title, text, to, cta], i) => (
          <Reveal key={to} delay={i * 0.12} className="card glass">
            <span className="icon-ring"><Icon size={26} /></span>
            <h3>{title}</h3>
            <p>{text}</p>
            <Btn to={to}>{cta}</Btn>
          </Reveal>
        ))}
      </div>
    </section>
  );
};

const ContactBlock = () => {
  const { content, t, w } = useSite();
  const { company } = content;
  const address = t(company.address);
  const map = encodeURIComponent(company.mapQuery || address || 'India');
  return (
    <section className="section dark contact">
      <div className="wrap contact-grid">
        <Reveal>
          <h2 className="gold-text">{w.contact}</h2>
          <p>{w.getInTouch}</p>
          <ul className="contact-list">
            <li><Phone size={18} /><a href={`tel:${company.phone}`}>{company.phone}</a></li>
            <li><Mail size={18} /><a href={mailHref(company.email)} target="_blank" rel="noreferrer">{company.email}</a></li>
            {address && <li><MapPin size={18} /><span><b>{w.office}</b><br />{company.name}<br />{address}</span></li>}
            {company.cin && <li><ShieldCheck size={18} /><span>CIN: {company.cin}</span></li>}
          </ul>
          <div className="actions">
            <Btn href={`tel:${company.phone}`}>{w.call}</Btn>
            <Btn href={mailHref(company.email)} ghost>{w.mailUs}</Btn>
          </div>
          <Socials />
        </Reveal>
        <Reveal delay={0.1}><LeadForm type="contact" /></Reveal>
        <Reveal delay={0.2} className="map">
          <iframe title="Google Maps" loading="lazy" src={`https://maps.google.com/maps?q=${map}&z=11&output=embed`} />
          <a href={`https://www.google.com/maps/search/?api=1&query=${map}`} target="_blank" rel="noreferrer">{w.viewMap}</a>
        </Reveal>
      </div>
    </section>
  );
};

export const Home = () => (
  <>
    <Hero />
    <Ticker />
    <AboutBlock />
    <BrandsBlock />
    <VisionBlock />
    <ValuesBlock />
    <FounderBlock />
    <PromoCards />
    <ContactBlock />
  </>
);

export const About = () => {
  const { content, t, w } = useSite();
  return (<><Banner title={w.about} sub={t(content.company.tagline)} /><AboutBlock full /><ValuesBlock /><VisionBlock /></>);
};

export const Vision = () => {
  const { w } = useSite();
  return (<><Banner title={w.vision} /><VisionBlock /><ValuesBlock /></>);
};

export const Leadership = () => {
  const { w } = useSite();
  return (<><Banner title={w.leadership} /><FounderBlock full /></>);
};

export const Brands = () => {
  const { content, t, w } = useSite();
  return (
    <>
      <Banner title={w.brands} sub={w.portfolio} />
      <section className="section cream">
        <div className="wrap brand-grid">
          {content.brands.map((brand, i) => (
            <Reveal key={i} delay={(i % 3) * 0.1} className="card brand">
              {brand.image ? <div className="brand-logo"><img src={brand.image} alt={brand.name} loading="lazy" /></div> : <PalkiOrName name={brand.name} />}
              <h3>{brand.name}</h3>
              <p className="role">{t(brand.tagline)}</p>
              <p>{t(brand.description)}</p>
              {brand.link && (brand.link.startsWith('/') ? <Btn to={brand.link}>{w.knowMore}</Btn> : <Btn href={brand.link}>{w.knowMore}</Btn>)}
            </Reveal>
          ))}
        </div>
      </section>
    </>
  );
};

const PalkiOrName = ({ name }) => <div className="brand-tile">{name === 'PALKICABS' ? <PalkiWordmark /> : <span className="palki-word">{name}</span>}</div>;

export const Palkicabs = () => {
  const { content, t, w } = useSite();
  const p = content.palkicabs;
  const apps = [[w.customerApp, p.androidUrl], [w.iosApp, p.iosUrl], [w.driverApp, p.driverAndroidUrl]];
  return (
    <>
      <Banner title={<PalkiWordmark />} sub={t(p.tagline)} />
      <section className="section dark">
        <div className="wrap split">
          <Reveal x={-40} y={0} className="framed"><img src={p.image} alt="PALKICABS" loading="lazy" /></Reveal>
          <Reveal x={40} y={0}>
            <p>{t(p.description)}</p>
            <p>{t(p.objective)}</p>
            {p.websiteUrl && <Btn href={p.websiteUrl}>{w.visit}</Btn>}
          </Reveal>
        </div>
      </section>
      <section className="section light">
        <div className="wrap"><Heading title={w.services} /><ServiceGrid detailed /></div>
      </section>
      <section className="section dark">
        <div className="wrap center">
          <Heading title={w.download} />
          <div className="actions center">
            {apps.map(([label, url]) => (url
              ? <Btn key={label} href={url}>{label}</Btn>
              : <span key={label} className="soon">{label} · {w.soon}</span>))}
          </div>
        </div>
      </section>
    </>
  );
};

export const Partnerships = () => {
  const { content, t, w } = useSite();
  return (
    <>
      <Banner title={w.partners} sub={t(content.partnership.intro)} />
      <section className="section cream">
        <div className="wrap cards three">
          {content.partnership.partnerTypes.map((p, i) => (
            <Reveal key={i} delay={(i % 3) * 0.1} className="card">
              <Handshake size={28} /><h3>{t(p.title)}</h3><p>{t(p.text)}</p>
            </Reveal>
          ))}
        </div>
      </section>
      <section className="section dark"><div className="wrap narrow"><Heading title={w.partnerUs} /><LeadForm type="partnership" /></div></section>
    </>
  );
};

export const Careers = () => {
  const { content, t, w } = useSite();
  const { careers } = content;
  const [job, setJob] = useState('');
  const apply = (title) => {
    setJob(title);
    document.getElementById('apply').scrollIntoView({ behavior: 'smooth' });
  };
  return (
    <>
      <Banner title={w.careers} sub={t(careers.intro)} />
      <section className="section cream">
        <div className="wrap">
          <Heading title={w.departments} />
          <div className="chips">{careers.departments.map((d, i) => <span key={i}>{t(d)}</span>)}</div>
          <Heading title={w.openings} />
          {!careers.jobs.length && <p className="center">{w.noJobs}</p>}
          <div className="cards two-col">
            {careers.jobs.map((item, i) => (
              <Reveal key={i} className="card job">
                <h3>{t(item.title)}</h3>
                <p className="role">{[item.department, item.location, item.type].filter(Boolean).join(' · ')}</p>
                <p className="pre">{t(item.description)}</p>
                <Btn onClick={() => apply(item.title.en || item.title.hi)}>{w.apply}</Btn>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
      <section className="section dark" id="apply">
        <div className="wrap narrow">
          <Heading title={w.apply} sub={job || w.general} />
          <LeadForm type="job" jobTitle={job || 'General Application'} />
        </div>
      </section>
    </>
  );
};

export const News = () => {
  const { content, t, w, lang } = useSite();
  const [open, setOpen] = useState(null);
  return (
    <>
      <Banner title={w.news} />
      <section className="section cream">
        <div className="wrap">
          {!content.news.length && <p className="center">{w.noNews}</p>}
          <div className="cards three">
            {content.news.map((item, i) => (
              <Reveal key={i} delay={(i % 3) * 0.1} className="card">
                {item.image && <img src={item.image} alt="" loading="lazy" />}
                <p className="role">{[item.category, item.date && new Date(item.date).toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short', year: 'numeric' })].filter(Boolean).join(' · ')}</p>
                <h3>{t(item.title)}</h3>
                <p>{t(item.summary)}</p>
                {open === i && <p className="pre">{t(item.body)}</p>}
                {t(item.body) && <Btn onClick={() => setOpen(open === i ? null : i)}>{open === i ? w.close : w.readMore}</Btn>}
              </Reveal>
            ))}
          </div>
        </div>
      </section>
    </>
  );
};

export const Contact = () => {
  const { w } = useSite();
  return (<><Banner title={w.contact} sub={w.getInTouch} /><ContactBlock /></>);
};

export const Legal = ({ page }) => {
  const { content, t, w } = useSite();
  return (
    <>
      <Banner title={w[page]} />
      <section className="section cream">
        <div className="wrap narrow prose">
          {t(content.legal[page]).split('\n').filter(Boolean).map((p) => <p key={p}>{p}</p>)}
          {page === 'grievance' && (
            <p><Link to="/contact">{w.contact}</Link> · <a href={`tel:${content.company.phone}`}>{content.company.phone}</a> · <a href={mailHref(content.company.email)} target="_blank" rel="noreferrer">{content.company.email}</a></p>
          )}
        </div>
      </section>
    </>
  );
};
