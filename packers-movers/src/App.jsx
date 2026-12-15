import { lazy, Suspense, useEffect, useRef, useState } from "react";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import { UserProvider } from "./context/UserAppContext";
import { useUserApp } from "./context/useUserApp";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import CommonQuestions from "./components/CommonQuestions";
import ProtectedRoute from "./components/ProtectedRoute";
import FloatingActions from "./components/FloatingActions";
import Toast from "./components/Toast";
import ConfirmModal from "./components/ConfirmModal";
import AuthModal from "./components/AuthModal";
import CursorEffect from "@shared/components/CursorEffect";
import WebsitePreloader from "@shared/components/WebsitePreloader";
import { shouldShowPreloader } from "@shared/components/preloaderSession";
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
  const { brand } = useUserApp();
  const pageMotionRef = useRef(null);
  const [preloaderVisible, setPreloaderVisible] = useState(() =>
    shouldShowPreloader()
  );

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
      "(prefers-reduced-motion: reduce)"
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
      <ScrollToTop />
      <Navbar />
      <main
        className={[
          "page-transition-shell",
          preloaderVisible ? "preloader-active" : "",
        ]
          .filter(Boolean)
          .join(" ")}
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
      <CursorEffect />
      <WebsitePreloader
        visible={preloaderVisible}
        onComplete={() => setPreloaderVisible(false)}
        brand={brand}
      />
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
