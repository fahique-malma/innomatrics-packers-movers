import React, {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import { AdminProvider } from "./context/AdminAppContext";
import { useAdminApp } from "./context/useAdminApp";
import ProtectedRoute from "./components/ProtectedRoute";
import Toast from "./components/Toast";
import ConfirmModal from "./components/ConfirmModal";
const AdminLogin = lazy(() => import("./pages/AdminLogin"));
const Admn = lazy(() => import("./pages/Admn"));
import CursorEffect from "@shared/components/CursorEffect";
import WebsitePreloader from "@shared/components/WebsitePreloader";
import { shouldShowPreloader } from "@shared/components/preloaderSession";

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

const AdminRoutes = () => {
  const { pathname } = useLocation();
  const { brand } = useAdminApp();
  const pageMotionRef = useRef(null);
  const [preloaderVisible, setPreloaderVisible] = useState(() =>
    shouldShowPreloader()
  );

  useEffect(() => {
    const root = pageMotionRef.current;
    if (!root) return undefined;

    const targets = Array.from(
      root.querySelectorAll(
        "h1, h2, h3, .c, .note, .tl > li, .contact-method"
      )
    ).filter((element) => {
      if (element.matches(".c") && element.parentElement.closest(".c")) {
        return false;
      }
      return !(
        element.matches("h1, h2, h3") && element.closest(".c")
      );
    });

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
      <main
        className={[
          "admin-main",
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
          <Route path="/login" element={<AdminLogin />} />
          <Route
            path="/admin"
            element={
              <ProtectedRoute>
                <Admn section="dashboard" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/enquiries"
            element={
              <ProtectedRoute>
                <Admn section="enquiries" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/customers"
            element={
              <ProtectedRoute>
                <Admn section="customers" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/inventory"
            element={
              <ProtectedRoute>
                <Admn section="inventory" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/quotations"
            element={
              <ProtectedRoute>
                <Admn section="quotations" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/bookings"
            element={
              <ProtectedRoute>
                <Admn section="bookings" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/shipments"
            element={
              <ProtectedRoute>
                <Admn section="shipments" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/proforma-invoices"
            element={
              <ProtectedRoute>
                <Admn section="proforma-list" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/proforma-invoices/new"
            element={
              <ProtectedRoute>
                <Admn section="proforma-create" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/proforma-invoices/:id/edit"
            element={
              <ProtectedRoute>
                <Admn section="proforma-edit" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/invoices"
            element={
              <ProtectedRoute>
                <Admn section="invoices" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/config"
            element={
              <ProtectedRoute>
                <Admn section="config" />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/admin" replace />} />
          </Routes>
        </Suspense>
      </main>
      <Toast />
      <ConfirmModal />
      <CursorEffect />
      <WebsitePreloader
        visible={preloaderVisible}
        onComplete={() => setPreloaderVisible(false)}
        brand={brand}
      />
    </>
  );
};

const App = () => (
  <AdminProvider>
    <BrowserRouter>
      <AdminRoutes />
    </BrowserRouter>
  </AdminProvider>
);

export default App;
