import { createContext, useContext } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

export const SiteContext = createContext(null);
export const useSite = () => useContext(SiteContext);

// Fixed interface words. Page content itself comes from the admin panel in both languages.
export const WORDS = {
  en: {
    home: 'Home', about: 'About Us', vision: 'Vision & Mission', leadership: 'Leadership', brands: 'Our Brands', palkicabs: 'PALKICABS',
    partners: 'Business Partnerships', careers: 'Careers', news: 'News & Updates', contact: 'Contact Us',
    explore: 'Explore Our Company', explorePalki: 'Explore PALKICABS', partnerUs: 'Partner With Us', knowMore: 'Know More', readMore: 'Read More',
    viewBrands: 'View All Brands', viewJobs: 'View Jobs', viewNews: 'View All News', services: 'PALKICABS Services', trusted: 'India\'s mobility brand by Ashwaghosh.',
    ourVision: 'Our Vision', ourMission: 'Our Mission', values: 'Our Core Values', founderCeo: 'Founder & CEO', portfolio: 'A portfolio of innovative brands for a smarter and better tomorrow.',
    getInTouch: 'Get in touch with us. We\'d love to hear from you.', phone: 'Phone', email: 'Email', office: 'Registered Office', follow: 'Follow Us',
    chat: 'Chat with us', call: 'Call Now', mailUs: 'Email Us', viewMap: 'View on Google Maps',
    name: 'Full Name', company: 'Company Name', mobile: 'Mobile Number', emailAddr: 'Email Address', city: 'City', partnerType: 'Partnership Type',
    message: 'Your Message', send: 'Send Message', sending: 'Sending…', select: 'Select', experience: 'Experience (years)', resume: 'Resume (PDF or Word, up to 5 MB)',
    apply: 'Apply Now', openings: 'Current Openings', noJobs: 'No openings right now. Send your resume and we will keep it for future roles.',
    general: 'General Application', departments: 'Departments', noNews: 'No announcements yet. Please check back soon.', close: 'Close',
    download: 'Get the App', customerApp: 'Customer App – Android', iosApp: 'Customer App – iOS', driverApp: 'Driver App – Android', soon: 'Coming soon', visit: 'Visit palkicabs.com',
    privacy: 'Privacy Policy', terms: 'Terms & Conditions', refund: 'Refund & Cancellation Policy', grievance: 'Grievance / Customer Support',
    rights: 'All Rights Reserved.', retry: 'Retry', loadError: 'The website could not load.', quickLinks: 'Quick Links', legal: 'Legal',
  },
  hi: {
    home: 'होम', about: 'हमारे बारे में', vision: 'विज़न और मिशन', leadership: 'नेतृत्व', brands: 'हमारे ब्रांड', palkicabs: 'PALKICABS',
    partners: 'व्यावसायिक साझेदारी', careers: 'करियर', news: 'समाचार', contact: 'संपर्क करें',
    explore: 'कंपनी के बारे में जानें', explorePalki: 'PALKICABS देखें', partnerUs: 'साझेदार बनें', knowMore: 'और जानें', readMore: 'पूरा पढ़ें',
    viewBrands: 'सभी ब्रांड देखें', viewJobs: 'नौकरियाँ देखें', viewNews: 'सभी समाचार', services: 'PALKICABS सेवाएँ', trusted: 'अश्वघोष का भारतीय मोबिलिटी ब्रांड।',
    ourVision: 'हमारा विज़न', ourMission: 'हमारा मिशन', values: 'हमारे मूल्य', founderCeo: 'संस्थापक एवं सीईओ', portfolio: 'बेहतर और स्मार्ट कल के लिए हमारे नवाचारी ब्रांड।',
    getInTouch: 'हमसे जुड़ें। आपकी बात सुनकर हमें खुशी होगी।', phone: 'फ़ोन', email: 'ईमेल', office: 'पंजीकृत कार्यालय', follow: 'हमें फ़ॉलो करें',
    chat: 'चैट करें', call: 'कॉल करें', mailUs: 'ईमेल भेजें', viewMap: 'Google Maps पर देखें',
    name: 'पूरा नाम', company: 'कंपनी का नाम', mobile: 'मोबाइल नंबर', emailAddr: 'ईमेल पता', city: 'शहर', partnerType: 'साझेदारी का प्रकार',
    message: 'आपका संदेश', send: 'संदेश भेजें', sending: 'भेजा जा रहा है…', select: 'चुनें', experience: 'अनुभव (वर्ष)', resume: 'रिज़्यूमे (PDF या Word, 5 MB तक)',
    apply: 'आवेदन करें', openings: 'उपलब्ध पद', noJobs: 'अभी कोई पद खाली नहीं है। अपना रिज़्यूमे भेजें, भविष्य के लिए रखेंगे।',
    general: 'सामान्य आवेदन', departments: 'विभाग', noNews: 'अभी कोई घोषणा नहीं है। जल्द ही दोबारा देखें।', close: 'बंद करें',
    download: 'ऐप डाउनलोड करें', customerApp: 'ग्राहक ऐप – Android', iosApp: 'ग्राहक ऐप – iOS', driverApp: 'ड्राइवर ऐप – Android', soon: 'जल्द आ रहा है', visit: 'palkicabs.com पर जाएँ',
    privacy: 'गोपनीयता नीति', terms: 'नियम और शर्तें', refund: 'रिफ़ंड एवं रद्दीकरण नीति', grievance: 'शिकायत / ग्राहक सहायता',
    rights: 'सर्वाधिकार सुरक्षित।', retry: 'दोबारा कोशिश करें', loadError: 'वेबसाइट लोड नहीं हो सकी।', quickLinks: 'त्वरित लिंक', legal: 'कानूनी',
  },
};

// A laptop often has no mail app, so mailto: does nothing there; open Gmail's compose window instead.
export const mailHref = (email, ua = navigator.userAgent) => (/Android|iPhone|iPad|iPod|Mobi/i.test(ua)
  ? `mailto:${email}`
  : `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(email)}`);

export const Reveal = ({ children, delay = 0, x = 0, y = 34, className }) => (
  <motion.div
    className={className}
    initial={{ opacity: 0, x, y }}
    whileInView={{ opacity: 1, x: 0, y: 0 }}
    viewport={{ once: true, amount: 0.15 }}
    transition={{ duration: 0.7, delay, ease: [0.22, 1, 0.36, 1] }}
  >
    {children}
  </motion.div>
);

export const Btn = ({ to, href, children, ghost, ...rest }) => {
  const props = { className: `btn${ghost ? ' btn-ghost' : ''}`, ...rest };
  const body = <>{children}<ArrowRight size={16} /></>;
  if (to) return <Link to={to} {...props}>{body}</Link>;
  if (href) return <a href={href} target="_blank" rel="noreferrer" {...props}>{body}</a>;
  return <button type="button" {...props}>{body}</button>;
};

export const Heading = ({ kicker, title, sub }) => (
  <Reveal className="heading">
    {kicker && <span className="kicker">{kicker}</span>}
    <h2>{title}</h2>
    {sub && <p>{sub}</p>}
  </Reveal>
);

const ICON_PATHS = {
  instagram: 'M12 2.2c3.2 0 3.6 0 4.9.1 3.3.1 4.8 1.7 4.9 4.9.1 1.3.1 1.6.1 4.8s0 3.6-.1 4.8c-.1 3.2-1.7 4.8-4.9 4.9-1.3.1-1.6.1-4.9.1s-3.6 0-4.8-.1c-3.3-.1-4.8-1.7-4.9-4.9C2.2 15.6 2.2 15.2 2.2 12s0-3.5.1-4.8C2.4 4 4 2.4 7.2 2.3c1.2-.1 1.6-.1 4.8-.1Zm0 4.9a4.9 4.9 0 1 0 0 9.8 4.9 4.9 0 0 0 0-9.8Zm0 8.1a3.2 3.2 0 1 1 0-6.4 3.2 3.2 0 0 1 0 6.4Zm5.1-9.4a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4Z',
  facebook: 'M24 12a12 12 0 1 0-13.9 11.9v-8.4H7.1V12h3V9.4c0-3 1.8-4.7 4.6-4.7 1.3 0 2.7.2 2.7.2v3h-1.5c-1.5 0-2 .9-2 1.9V12h3.3l-.5 3.5h-2.8v8.4A12 12 0 0 0 24 12Z',
  youtube: 'M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8ZM9.6 15.6V8.4l6.3 3.6-6.3 3.6Z',
  linkedin: 'M20.4 20.5h-3.6v-5.6c0-1.3 0-3-1.8-3s-2.1 1.4-2.1 2.9v5.7H9.3V9h3.4v1.6c.5-.9 1.6-1.8 3.4-1.8 3.6 0 4.3 2.4 4.3 5.5v6.2ZM5.3 7.4a2.1 2.1 0 1 1 0-4.1 2.1 2.1 0 0 1 0 4.1Zm1.8 13.1H3.5V9h3.6v11.5Z',
  whatsapp: 'M12 2a10 10 0 0 0-8.6 15L2 22l5.1-1.3A10 10 0 1 0 12 2Zm5.8 14.2c-.2.7-1.4 1.3-2 1.4-.5.1-1.2.1-1.9-.1-.4-.1-1-.3-1.8-.6-3.1-1.3-5.1-4.5-5.3-4.7-.1-.2-1.3-1.7-1.3-3.2s.8-2.3 1.1-2.6c.3-.3.6-.4.8-.4h.6c.2 0 .5-.1.7.5l1 2.3c.1.2.1.3 0 .5l-.4.6-.4.4c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.4 2.4 1.5.3.1.5.1.7-.1l.9-1.1c.2-.3.4-.2.7-.1l2.2 1c.3.2.5.2.6.4.1.1.1.7-.1 1.4Z',
};

export const SocialIcon = ({ name, size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={ICON_PATHS[name]} /></svg>
);

export const Socials = () => {
  const { content } = useSite();
  return (
    <div className="socials">
      {['instagram', 'youtube', 'facebook', 'linkedin'].map((name) => content.company[`${name}Url`] && (
        <a key={name} className={name} href={content.company[`${name}Url`]} target="_blank" rel="noreferrer" aria-label={name}>
          <SocialIcon name={name} />
        </a>
      ))}
    </div>
  );
};
