import { lazy, Suspense, useEffect, useRef } from "react";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import { UserProvider } from "./context/UserAppContext";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import CommonQuestions from "./components/CommonQuestions";
import ProtectedRoute from "./components/ProtectedRoute";
import FloatingActions from "./components/FloatingActions";
import Toast from "./components/Toast";
import ConfirmModal from "./components/ConfirmModal";
import AuthModal from "./components/AuthModal";
import Home from "./pages/Home";
const About = lazy(() => import("./pages/About"));
const Services = lazy(() => import("./pages/Services"));
const ServiceDetail = lazy(() => import("./pages/ServiceDetail"));
const Works = lazy(() => import("./pages/Works"));
const Quote = lazy(() => import("./pages/Quote"));
const TrackShipment = lazy(() => import("./pages/TrackShipment"));
const Contact = lazy(() => import("./pages/Contact"));
const Login = lazy(() => import("./pages/Login"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const LegalPage = lazy(() => import("./pages/LegalPage"));
const NotFound = lazy(() => import("./pages/NotFound"));

const DEFAULT_META = {
  title: "Naavika Movers | Packers and Movers Across India",
  description:
    "Naavika Movers offers safe household shifting, office relocation, vehicle transport, packing, storage, and transit insurance across major Indian cities. Request a free moving quote today.",
};

const ROUTE_META = {
  "/": DEFAULT_META,
  "/about": {
    title: "About Naavika Movers | Trusted Relocation Team",
    description:
      "Learn how Naavika Movers plans and coordinates safe household, office, and vehicle relocations across India.",
  },
  "/services": {
    title: "Moving Services | Naavika Movers",
    description:
      "Explore household shifting, office relocation, vehicle transport, packing, storage, corporate shifting, international relocation, and transit insurance.",
  },
  "/works": {
    title: "How It Works | Naavika Movers",
    description:
      "See our simple step-by-step moving process from quote request and packing to transit updates and safe delivery.",
  },
  "/quote": {
    title: "Get a Free Moving Quote | Naavika Movers",
    description:
      "Request a tailored quotation for your home, office, or vehicle move with Naavika Movers.",
  },
  "/track": {
    title: "Track Shipment | Naavika Movers",
    description:
      "Check the latest status and milestone updates for your Naavika Movers shipment.",
  },
  "/contact": {
    title: "Contact Naavika Movers | Plan Your Move",
    description:
      "Get in touch with Naavika Movers to discuss your relocation schedule, route, or quotation.",
  },
  "/terms": {
    title: "Terms & Conditions | Naavika Movers",
    description: "Read the terms and conditions for using Naavika Movers services.",
  },
  "/privacy": {
    title: "Privacy Policy | Naavika Movers",
    description: "Learn how Naavika Movers handles and protects your personal information.",
  },
};

function RouteMeta() {
  const { pathname } = useLocation();
  useEffect(() => {
    const meta = ROUTE_META[pathname] || DEFAULT_META;
    document.title = meta.title;
    const setMeta = (selector, value) => {
      const el = document.querySelector(selector);
      if (el) el.setAttribute("content", value);
    };
    setMeta('meta[name="description"]', meta.description);
    setMeta('meta[property="og:title"]', meta.title);
    setMeta('meta[property="og:description"]', meta.description);
    setMeta('meta[name="twitter:title"]', meta.title);
    setMeta('meta[name="twitter:description"]', meta.description);
  }, [pathname]);
  return null;
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  }, [pathname]);
  return null;
}

function AppRoutes() {
  const { pathname } = useLocation();
  const pageMotionRef = useRef(null);

  useEffect(() => {
    const root = pageMotionRef.current;
    if (!root) return undefined;

    const pageTargets = root.querySelector(".home-page")
      ? []
      : Array.from(
          root.querySelectorAll(
            "h1, h2, h3, .c, .note, .tl > li, .works-journey-step, .services-experience-reveal, .service-detail-reveal, .contact-method"
          )
        ).filter((element) => {
          if (element.matches(".c") && element.parentElement.closest(".c")) {
            return false;
          }
          return !(
            element.matches("h1, h2, h3") &&
            element.closest(".c")
          );
        });
    const sharedTargets = Array.from(
      document.querySelectorAll(
        ".common-questions-intro, .common-questions-kicker, .common-question, .footer-cta-content, .site-footer-main > *, .site-footer-bottom"
      )
    );
    const targets = [...pageTargets, ...sharedTargets];

    targets.forEach((target, index) => {
      target.classList.add("route-section");
      target.style.setProperty(
        "--route-delay",
        `${Math.min(index, 5) * 55}ms`
      );
    });

    const revealAll = () => {
      targets.forEach((target) => target.classList.add("is-visible"));
    };
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce), (max-width: 700px)"
    ).matches;

    if (!window.IntersectionObserver || prefersReducedMotion) {
      revealAll();
      return () => {
        targets.forEach((target) => {
          target.classList.remove("route-section", "is-visible");
          target.style.removeProperty("--route-delay");
        });
      };
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          entry.target.classList.toggle("is-visible", entry.isIntersecting);
        });
      },
      { rootMargin: "-4% 0px -12% 0px", threshold: 0.1 }
    );

    targets.forEach((target) => observer.observe(target));
    return () => {
      observer.disconnect();
      targets.forEach((target) => {
        target.classList.remove("route-section", "is-visible");
        target.style.removeProperty("--route-delay");
      });
    };
  }, [pathname]);

  return (
    <>
      <RouteMeta />
      <ScrollToTop />
      <Navbar />
      <main
        className="page-transition-shell"
        id="app"
        ref={pageMotionRef}
        key={pathname}
      >
        <Suspense fallback={<p className="mu" role="status">Loading page...</p>}>
          <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/about" element={<About />} />
          <Route path="/services" element={<Services />} />
          <Route path="/services/:serviceSlug" element={<ServiceDetail />} />
          <Route
            path="/household"
            element={<Navigate to="/services/household" replace />}
          />
          <Route
            path="/office"
            element={<Navigate to="/services/office" replace />}
          />
          <Route
            path="/vehicle"
            element={<Navigate to="/services/vehicle" replace />}
          />
          <Route
            path="/full-truck-load"
            element={<Navigate to="/services/full-truck-load" replace />}
          />
          <Route
            path="/packing-moving"
            element={<Navigate to="/services/packing-moving" replace />}
          />
          <Route
            path="/storage"
            element={<Navigate to="/services/storage" replace />}
          />
          <Route
            path="/international-relocation"
            element={
              <Navigate to="/services/international-relocation" replace />
            }
          />
          <Route
            path="/corporate-shifting"
            element={
              <Navigate to="/services/corporate-shifting" replace />
            }
          />
          <Route
            path="/transit-insurance"
            element={
              <Navigate to="/services/transit-insurance" replace />
            }
          />
          <Route path="/works" element={<Works />} />
          <Route path="/quote" element={<Quote />} />
          <Route path="/track" element={<TrackShipment />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/terms" element={<LegalPage pageKey="terms" />} />
          <Route path="/privacy" element={<LegalPage pageKey="privacy" />} />
          <Route
            path="/login"
            element={<Login key="login" initialMode="in" />}
          />
          <Route
            path="/signup"
            element={<Login key="signup" initialMode="up" />}
          />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>
      <CommonQuestions />
      <Footer />
      <FloatingActions />
      <Toast />
      <ConfirmModal />
      <AuthModal />
    </>
  );
}

function App() {
  return (
    <UserProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </UserProvider>
  );
}

export default App;
