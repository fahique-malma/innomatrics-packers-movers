import React, { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import UiIcon from "./UiIcon";
import { useApp } from "../context/useApp";
import "../styles/navbar.css";

const PUBLIC_LINKS = [
  { name: "Home", path: "/" },
  { name: "About", path: "/about" },
  { name: "Services", path: "/services" },
  { name: "How it works", path: "/works" },
  { name: "Request a quote", path: "/quote" },
  { name: "Track shipment", path: "/track" },
  { name: "Contact", path: "/contact" },
];

const Navbar = () => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const menuButtonRef = useRef(null);
  const { pathname } = useLocation();
  const { brand, auth, role, authModal, openAuthModal } = useApp();

  useEffect(() => {
    const updateScrollState = () => setScrolled(window.scrollY > 8);
    updateScrollState();
    window.addEventListener("scroll", updateScrollState, { passive: true });

    return () => window.removeEventListener("scroll", updateScrollState);
  }, []);

  useEffect(() => {
    if (!menuOpen) return undefined;

    const closeOnEscape = (event) => {
      if (event.key !== "Escape") return;
      setMenuOpen(false);
      if (menuButtonRef.current) menuButtonRef.current.focus();
    };

    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [menuOpen]);

  const brandHead = brand.slice(0, 5);
  const brandTail = brand.slice(5);

  const isServicesActive =
    pathname === "/services" ||
    pathname === "/household" ||
    pathname === "/office" ||
    pathname === "/vehicle" ||
    pathname === "/full-truck-load" ||
    pathname === "/packing-moving" ||
    pathname === "/storage" ||
    pathname === "/international-relocation" ||
    pathname === "/corporate-shifting" ||
    pathname === "/transit-insurance";

  const handleOpenAuth = (mode) => {
    setMenuOpen(false);
    openAuthModal(mode);
  };

  return (
    <header className={`site-header${scrolled ? " is-scrolled" : ""}`}>
      <div className="bar">
        <Link to="/" className="logo" onClick={() => setMenuOpen(false)}>
          {brandHead}
          <b>{brandTail}</b>
          <UiIcon name="truck" size={18} className="logo-icon" />
        </Link>

        <button
          type="button"
          className="b l s"
          id="mb"
          ref={menuButtonRef}
          aria-expanded={menuOpen}
          aria-controls="primary-navigation"
          aria-label={menuOpen ? "Close navigation" : "Open navigation"}
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          {menuOpen ? "Close" : "Menu"}
        </button>

        <nav
          className={`site-nav${menuOpen ? " open" : ""}`}
          id="primary-navigation"
        >
          {PUBLIC_LINKS.map((link) => {
            const extraActive = link.path === "/services" && isServicesActive;

            return (
              <NavLink
                key={link.path}
                to={link.path}
                end={link.path === "/"}
                className={({ isActive }) =>
                  isActive || extraActive ? "on" : undefined
                }
                onClick={() => setMenuOpen(false)}
              >
                {link.name}
              </NavLink>
            );
          })}

          {auth && (
            <NavLink
              to="/dashboard"
              className={({ isActive }) => (isActive ? "on" : undefined)}
              onClick={() => setMenuOpen(false)}
            >
              My account
            </NavLink>
          )}

          {auth && role === "admin" && (
            <NavLink
              to="/admin"
              className={({ isActive }) => (isActive ? "on" : undefined)}
              onClick={() => setMenuOpen(false)}
            >
              Admin
            </NavLink>
          )}

          {!auth && (
            <div className="nav-auth-group">
              <button
                type="button"
                className={`nav-auth-btn login${
                  authModal === "in" ? " on" : ""
                }`}
                onClick={() => handleOpenAuth("in")}
              >
                Login
              </button>
              <button
                type="button"
                className={`nav-auth-btn signup${
                  authModal === "up" ? " on" : ""
                }`}
                onClick={() => handleOpenAuth("up")}
              >
                Signup
              </button>
            </div>
          )}
        </nav>
      </div>
    </header>
  );
};

export default Navbar;
