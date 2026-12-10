import React, { useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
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
  const { pathname } = useLocation();
  const { brand, auth, role, authModal, openAuthModal } = useApp();

  const brandHead = brand.slice(0, 5);
  const brandTail = brand.slice(5);

  const isServicesActive =
    pathname === "/services" ||
    pathname === "/household" ||
    pathname === "/office" ||
    pathname === "/vehicle";

  const handleOpenAuth = (mode) => {
    setMenuOpen(false);
    openAuthModal(mode);
  };

  return (
    <header className="site-header">
      <div className="bar">
        <Link to="/" className="logo" onClick={() => setMenuOpen(false)}>
          {brandHead}
          <b>{brandTail}</b> 🚚
        </Link>

        <button
          type="button"
          className="b l s"
          id="mb"
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          {menuOpen ? "Close" : "Menu"}
        </button>

        <nav className={`site-nav${menuOpen ? " open" : ""}`}>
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
