import { useEffect, useState } from "react";
import { ArrowUpRight, CircleUserRound, Menu, X } from "lucide-react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";

function Brand() {
  return (
    <Link className="home-brand" to="/" aria-label="Royal Business Solution home">
      <img src="/rbs_logo.jpeg" alt="" />
      <span>
        Royal Business
        <strong>Solution</strong>
      </span>
    </Link>
  );
}

export default function PublicLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();
  const closeMenu = () => setMenuOpen(false);

  useEffect(() => {
    window.scrollTo({ top: 0 });
    closeMenu();
  }, [pathname]);

  return (
    <div className="public-site">
      <header className="home-header">
        <div className="home-header-inner">
          <Brand />
          <button
            aria-expanded={menuOpen}
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            className="home-menu-toggle"
            onClick={() => setMenuOpen((open) => !open)}
            type="button"
          >
            {menuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
          <nav className={menuOpen ? "home-nav home-nav-open" : "home-nav"} aria-label="Main navigation">
            <NavLink to="/" end onClick={closeMenu}>Home</NavLink>
            <NavLink to="/about" onClick={closeMenu}>About</NavLink>
            <NavLink to="/contact" onClick={closeMenu}>Contact</NavLink>
            <Link className="home-profile-link" to="/login" onClick={closeMenu}>
              <CircleUserRound size={17} />
              <span>Client login</span>
            </Link>
          </nav>
        </div>
      </header>

      <Outlet />

      <footer className="home-footer">
        <div className="home-footer-main">
          <Brand />
          <p>Business gas, electricity and water brokerage.</p>
          <Link className="home-footer-login" to="/login">Client login <ArrowUpRight size={15} /></Link>
        </div>
        <div className="home-footer-bottom">
          <span>© {new Date().getFullYear()} Royal Business Solution</span>
          <nav aria-label="Footer navigation">
            <Link to="/about">About</Link>
            <Link to="/contact">Contact</Link>
            <a href="#top" onClick={(event) => {
              event.preventDefault();
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}>Back to top</a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
