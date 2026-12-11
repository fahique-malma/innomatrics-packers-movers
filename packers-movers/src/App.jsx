import { useEffect, useRef } from "react";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";

import { AppProvider } from "./context/AppContext";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import CommonQuestions from "./components/CommonQuestions";
import ProtectedRoute from "./components/ProtectedRoute";
import FloatingActions from "./components/FloatingActions";
import Toast from "./components/Toast";
import ConfirmModal from "./components/ConfirmModal";
import AuthModal from "./components/AuthModal";

import Home from "./pages/Home";
import About from "./pages/About";
import Services from "./pages/Services";
import ServiceDetail from "./pages/ServiceDetail";
import Works from "./pages/Works";
import Quote from "./pages/Quote";
import TrackShipment from "./pages/TrackShipment";
import Contact from "./pages/Contact";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Admn from "./pages/Admn";

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function AppRoutes() {
  const { pathname } = useLocation();
  const isAdminArea = pathname.startsWith("/admin");
  const pageMotionRef = useRef(null);

  useEffect(() => {
    const root = pageMotionRef.current;
    if (!root) return undefined;

    const pageTargets = root.querySelector(".home-page")
      ? []
      : Array.from(
          root.querySelectorAll("h1, h2, h3, .c, .note, .tl > li"),
        ).filter((element) => {
          if (element.matches(".c") && element.parentElement.closest(".c")) {
            return false;
          }
          return !(
            element.matches("h1, h2, h3") &&
            element.closest(".c")
          );
        });
    const sharedTargets = isAdminArea
      ? []
      : Array.from(
          document.querySelectorAll(
            ".common-questions-intro, .common-questions-kicker, .common-question, .footer-cta-content, .site-footer-main > *, .site-footer-bottom",
          ),
        );
    const targets = [...pageTargets, ...sharedTargets];

    targets.forEach((target, index) => {
      target.classList.add("route-section");
      target.style.setProperty(
        "--route-delay",
        `${Math.min(index, 5) * 55}ms`,
      );
    });

    const revealAll = () => {
      targets.forEach((target) => target.classList.add("is-visible"));
    };
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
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
      { rootMargin: "-4% 0px -12% 0px", threshold: 0.1 },
    );

    targets.forEach((target) => observer.observe(target));
    return () => {
      observer.disconnect();
      targets.forEach((target) => {
        target.classList.remove("route-section", "is-visible");
        target.style.removeProperty("--route-delay");
      });
    };
  }, [pathname, isAdminArea]);

  return (
    <>
      <ScrollToTop />
      {!isAdminArea && <Navbar />}

      <main
        className={isAdminArea ? "admin-main" : undefined}
        id="app"
        ref={pageMotionRef}
      >
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/about" element={<About />} />
          <Route path="/services" element={<Services />} />
          <Route
            path="/household"
            element={<ServiceDetail serviceKey="household" />}
          />
          <Route
            path="/office"
            element={<ServiceDetail serviceKey="office" />}
          />
          <Route
            path="/vehicle"
            element={<ServiceDetail serviceKey="vehicle" />}
          />
          <Route
            path="/full-truck-load"
            element={<ServiceDetail serviceKey="fullTruckLoad" />}
          />
          <Route
            path="/packing-moving"
            element={<ServiceDetail serviceKey="packingMoving" />}
          />
          <Route
            path="/storage"
            element={<ServiceDetail serviceKey="storage" />}
          />
          <Route
            path="/international-relocation"
            element={<ServiceDetail serviceKey="internationalRelocation" />}
          />
          <Route
            path="/corporate-shifting"
            element={<ServiceDetail serviceKey="corporateShifting" />}
          />
          <Route
            path="/transit-insurance"
            element={<ServiceDetail serviceKey="transitInsurance" />}
          />
          <Route path="/works" element={<Works />} />
          <Route path="/quote" element={<Quote />} />
          <Route path="/track" element={<TrackShipment />} />
          <Route path="/contact" element={<Contact />} />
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
          <Route
            path="/admin"
            element={
              <ProtectedRoute requireAdmin>
                <Admn section="dashboard" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/enquiries"
            element={
              <ProtectedRoute requireAdmin>
                <Admn section="enquiries" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/customers"
            element={
              <ProtectedRoute requireAdmin>
                <Admn section="customers" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/inventory"
            element={
              <ProtectedRoute requireAdmin>
                <Admn section="inventory" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/quotations"
            element={
              <ProtectedRoute requireAdmin>
                <Admn section="quotations" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/bookings"
            element={
              <ProtectedRoute requireAdmin>
                <Admn section="bookings" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/shipments"
            element={
              <ProtectedRoute requireAdmin>
                <Admn section="shipments" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/invoices"
            element={
              <ProtectedRoute requireAdmin>
                <Admn section="invoices" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/config"
            element={
              <ProtectedRoute requireAdmin>
                <Admn section="config" />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Home />} />
        </Routes>
      </main>

      {!isAdminArea && <CommonQuestions />}
      {!isAdminArea && <Footer />}
      {!isAdminArea && <FloatingActions />}
      <Toast />
      <ConfirmModal />
      <AuthModal />
    </>
  );
}

function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AppProvider>
  );
}

export default App;
