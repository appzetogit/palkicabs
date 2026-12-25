import { lazy } from 'react';
import { Route, useOutletContext } from 'react-router-dom';
import LandingShell from './LandingShell';
import { LANDING_TABS } from './landingTabs';
const PalkiHome = lazy(() => import('./pages/home/PalkiHome'));
const AboutUs = lazy(() => import('./pages/AboutUs'));
const Services = lazy(() => import('./pages/Services'));
const Corporate = lazy(() => import('./pages/Corporate'));
const Partner = lazy(() => import('./pages/Partner'));
const Driver = lazy(() => import('./pages/Driver'));
const Advertise = lazy(() => import('./pages/Advertise'));
const ContactUs = lazy(() => import('./pages/ContactUs'));
// import PalkiBus from './pages/PalkiBus';

/**
 * The landing pages take `openBookingModal` / `setActiveTab` as props, from when
 * they were a standalone tab-driven app. LandingShell puts both on the outlet
 * context, and this adapter feeds them back in as props — so the pages stay
 * unmodified and portable.
 */
const withShellContext = (Component) => {
  const Wrapped = () => <Component {...(useOutletContext() ?? {})} />;
  return Wrapped;
};

const PAGES = {
  home: withShellContext(PalkiHome),
  about: withShellContext(AboutUs),
  services: withShellContext(Services),
  // bus: withShellContext(PalkiBus),
  corporate: withShellContext(Corporate),
  partner: withShellContext(Partner),
  driver: withShellContext(Driver),
  advertise: withShellContext(Advertise),
  contact: withShellContext(ContactUs),
};

// Paths come from LANDING_TABS so the nav highlighting and the router can never
// drift apart.
const landingRoutes = (
  <Route element={<LandingShell />}>
    {LANDING_TABS.map(({ id, path }) => {
      const Page = PAGES[id];
      return <Route key={id} path={path} element={<Page />} />;
    })}
  </Route>
);

export default landingRoutes;
