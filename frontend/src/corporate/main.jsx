// ashwaghosh.in - a separate small entry (corporate.html), so it loads none of the cab app.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence, MotionConfig, motion, useScroll } from 'framer-motion';
import { ArrowUp, Mail, Menu, Phone, X } from 'lucide-react';
import { SiteContext, SocialIcon, Socials, WORDS, mailHref, useSite } from './ui';
import { API } from './forms';
import { About, Brands, Careers, Contact, Home, Leadership, Legal, News, Palkicabs, Partnerships, Vision } from './pages';
import './site.css';

const NAV = [
  ['/', 'home'], ['/about', 'about'], ['/vision-mission', 'vision'], ['/leadership', 'leadership'], ['/brands', 'brands'],
  ['/palkicabs', 'palkicabs'], ['/partnerships', 'partners'], ['/careers', 'careers'], ['/news', 'news'], ['/contact', 'contact'],
];
const LEGAL = [['/privacy-policy', 'privacy'], ['/terms', 'terms'], ['/refund-policy', 'refund'], ['/grievance', 'grievance']];

const LangSwitch = () => {
  const { lang, setLang } = useSite();
  return (
    <div className="lang">
      <button type="button" className={lang === 'en' ? 'on' : ''} onClick={() => setLang('en')}>English</button>
      <button type="button" className={lang === 'hi' ? 'on' : ''} onClick={() => setLang('hi')}>हिंदी</button>
    </div>
  );
};

const Brand = () => {
  const { content } = useSite();
  return (
    <Link to="/" className="brand-mark">
      <img src={content.company.logo} alt="" />
      <span><b>{content.company.shortName}</b><small>Private Limited</small></span>
    </Link>
  );
};

const Header = () => {
  const { content, w } = useSite();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);
  const { scrollYProgress } = useScroll();
  return (
    <>
      <div className="topbar">
        <div className="wrap">
          <a href={`tel:${content.company.phone}`}><Phone size={14} />{content.company.phone}</a>
          <a href={mailHref(content.company.email)} target="_blank" rel="noreferrer"><Mail size={14} />{content.company.email}</a>
          <span className="spacer" />
          <Socials />
          <LangSwitch />
        </div>
      </div>
      <nav className="nav">
        <div className="wrap">
          <Brand />
          <div className={`links${open ? ' open' : ''}`}>
            {NAV.map(([to, key]) => <NavLink key={to} to={to} end>{w[key]}</NavLink>)}
          </div>
          <button type="button" className="burger" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? <X /> : <Menu />}
          </button>
        </div>
        <motion.div className="progress" style={{ scaleX: scrollYProgress }} />
      </nav>
    </>
  );
};

const Footer = () => {
  const { content, t, w } = useSite();
  return (
    <footer className="footer">
      <div className="wrap">
        <div>
          <Brand />
          <p className="hero-script">{t(content.company.tagline)}</p>
          <Socials />
        </div>
        <div>
          <h4>{w.quickLinks}</h4>
          {[['/about', 'about'], ['/brands', 'brands'], ['/careers', 'careers'], ['/contact', 'contact']].map(([to, key]) => <Link key={to} to={to}>{w[key]}</Link>)}
        </div>
        <div>
          <h4>{w.legal}</h4>
          {LEGAL.map(([to, key]) => <Link key={to} to={to}>{w[key]}</Link>)}
        </div>
      </div>
      <p className="copy">© {new Date().getFullYear()} {content.company.name}. {w.rights}{content.company.cin && ` · CIN: ${content.company.cin}`}</p>
    </footer>
  );
};

const Floating = () => {
  const { content, w } = useSite();
  const [top, setTop] = useState(false);
  useEffect(() => {
    const onScroll = () => setTop(window.scrollY > 600);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  return (
    <div className="floating">
      {top && <button type="button" aria-label="Back to top" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}><ArrowUp size={20} /></button>}
      {content.company.whatsapp && (
        <a className="wa" href={`https://wa.me/${content.company.whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noreferrer">
          <span>{w.chat}</span><SocialIcon name="whatsapp" size={28} />
        </a>
      )}
    </div>
  );
};

const Pages = () => {
  const { pathname } = useLocation();
  const { w, content } = useSite();
  useEffect(() => {
    window.scrollTo(0, 0);
    const key = [...NAV, ...LEGAL].find(([to]) => to === pathname)?.[1];
    document.title = key && key !== 'home' ? `${w[key]} | ${content.company.name}` : `${content.company.name} | Building Ideas. Connecting India.`;
    document.querySelector('link[rel="canonical"]')?.setAttribute('href', `https://ashwaghosh.in${pathname}`);
  }, [pathname, w, content]);

  return (
    <AnimatePresence mode="wait">
      <motion.main key={pathname} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
        <Routes location={pathname}>
          <Route path="/" element={<Home />} />
          <Route path="/about" element={<About />} />
          <Route path="/vision-mission" element={<Vision />} />
          <Route path="/leadership" element={<Leadership />} />
          <Route path="/brands" element={<Brands />} />
          <Route path="/palkicabs" element={<Palkicabs />} />
          <Route path="/partnerships" element={<Partnerships />} />
          <Route path="/careers" element={<Careers />} />
          <Route path="/news" element={<News />} />
          <Route path="/contact" element={<Contact />} />
          {LEGAL.map(([to, key]) => <Route key={to} path={to} element={<Legal page={key} />} />)}
          <Route path="*" element={<Home />} />
        </Routes>
      </motion.main>
    </AnimatePresence>
  );
};

const loadAnalytics = (id) => {
  if (!/^G-[A-Z0-9]+$/.test(id || '') || window.gtag) return;
  const script = Object.assign(document.createElement('script'), { async: true, src: `https://www.googletagmanager.com/gtag/js?id=${id}` });
  document.head.appendChild(script);
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  window.gtag('config', id);
};

function App() {
  const [content, setContent] = useState(null);
  const [failed, setFailed] = useState(false);
  const [lang, setLang] = useState(() => (localStorage.getItem('aw_lang') === 'hi' ? 'hi' : 'en'));

  const load = useCallback(() => {
    setFailed(false);
    fetch(`${API}/corporate/site`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.statusText))))
      .then((r) => { setContent(r.data.content); loadAnalytics(r.data.content.company.gaId); })
      .catch(() => setFailed(true));
  }, []);
  useEffect(load, [load]);
  useEffect(() => {
    localStorage.setItem('aw_lang', lang);
    document.documentElement.lang = lang;
  }, [lang]);

  const value = useMemo(() => ({
    content, lang, setLang, w: WORDS[lang],
    t: (field) => field?.[lang] || field?.en || '',
  }), [content, lang]);

  if (!content) {
    return (
      <div className="loading">
        {failed ? <><p>{WORDS[lang].loadError}</p><button type="button" className="btn" onClick={load}>{WORDS[lang].retry}</button></> : <span className="spinner" />}
      </div>
    );
  }

  return (
    <SiteContext.Provider value={value}>
      <MotionConfig reducedMotion="user">
        <BrowserRouter>
          <Header />
          <Pages />
          <Footer />
          <Floating />
        </BrowserRouter>
      </MotionConfig>
    </SiteContext.Provider>
  );
}

createRoot(document.getElementById('root')).render(<App />);
