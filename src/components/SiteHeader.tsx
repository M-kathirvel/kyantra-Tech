import { ArrowUpRight, LockKeyhole, Menu, X } from "lucide-react";
import { useState } from "react";
import { brand } from "../../config/brand";

export function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="site-header">
      <a className="brand-lockup" href="/" aria-label="Kyantra Tech home">
        <span className="brand-mark">K<span>.</span></span>
        <span className="brand-name">{brand.name}<small>ENGINEERING THE NEXT</small></span>
      </a>
      <nav className={menuOpen ? "main-nav nav-open" : "main-nav"}>
        <a href="#categories" onClick={() => setMenuOpen(false)}>Categories</a>
        <a href="#projects" onClick={() => setMenuOpen(false)}>Projects</a>
        <a href="#contact" onClick={() => setMenuOpen(false)}>Contact team</a>
        <a className="nav-mobile-admin" href="/admin"><LockKeyhole size={14} /> Admin portal</a>
      </nav>
      <div className="header-actions">
        <a className="button button-small button-red" href="#enquiry">Enquiry now <ArrowUpRight size={15} /></a>
        <a className="admin-link" href="/admin" aria-label="Admin login"><LockKeyhole size={17} /></a>
      </div>
      <button className="menu-toggle" onClick={() => setMenuOpen((open) => !open)} aria-label={menuOpen ? "Close menu" : "Open menu"}>
        {menuOpen ? <X size={21} /> : <Menu size={21} />}
      </button>
    </header>
  );
}
