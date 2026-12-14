"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const PRODUCT_COLUMNS = [
  {
    heading: "ENGINE",
    links: [
      {
        title: "Churn scoring",
        desc: "XGBoost individual probability estimation",
        href: "/simulator#scoring",
      },
      {
        title: "Counterfactual plans",
        desc: "DiCE minimum-cost intervention levers",
        href: "/simulator#counterfactuals",
      },
      {
        title: "Groq retention briefs",
        desc: "Grounded ROI summaries and shopper copy",
        href: "/simulator#agent-brief",
      },
    ],
  },
  {
    heading: "WORKBENCHES",
    links: [
      {
        title: "What-if simulator",
        desc: "Interactive lever adjustment and natural-language queries",
        href: "/simulator",
      },
      {
        title: "Live storefront demo",
        desc: "Real-time checkout and complaint intervention banner",
        href: "/shop",
      },
    ],
  },
  {
    heading: "COMPARISON",
    links: [
      {
        title: "Why counterfactuals",
        desc: "How prescriptive action beats blind discounting",
        href: "/#comparison",
      },
      {
        title: "Platform comparison",
        desc: "Side-by-side capability matrix",
        href: "/#matrix",
      },
    ],
  },
];

const RESOURCES_COLUMNS = [
  {
    heading: "DOCUMENTATION",
    links: [
      {
        title: "API reference",
        desc: "Endpoints for scoring, counterfactuals, and Groq agents",
        href: "/docs",
      },
      {
        title: "Integration guide",
        desc: "Connecting store events and webhook payloads",
        href: "/docs#integration",
      },
    ],
  },
  {
    heading: "GUIDES & BENCHMARKS",
    links: [
      {
        title: "Retention playbook",
        desc: "Practical D2C guide on complaint resolution vs. cashback",
        href: "/guides",
      },
      {
        title: "Dataset & methodology",
        desc: "E-commerce telemetry features and model calibration",
        href: "/docs#methodology",
      },
    ],
  },
  {
    heading: "SUPPORT",
    links: [
      {
        title: "Book a walkthrough",
        desc: "Tailored founder session for your D2C retention team",
        href: "/demo",
      },
      {
        title: "Data & privacy",
        desc: "Telemetry handling and merchant data policy",
        href: "/privacy",
      },
    ],
  },
];

function ChevronIcon({ rotated }) {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 12 12"
      fill="none"
      aria-hidden="true"
      className={rotated ? "nav-chevron nav-chevron-open" : "nav-chevron"}
    >
      <path
        d="M2.5 4.5L6 8L9.5 4.5"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function Navbar() {
  const pathname = usePathname() || "/";
  const [openMenu, setOpenMenu] = useState(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileSection, setMobileSection] = useState("product");

  const headerRef = useRef(null);
  const closeTimerRef = useRef(null);

  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === "Escape") {
        setOpenMenu(null);
        setMobileOpen(false);
      }
    }

    function handleMouseDown(e) {
      if (headerRef.current && !headerRef.current.contains(e.target)) {
        setOpenMenu(null);
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleMouseDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleMouseDown);
      clearTimeout(closeTimerRef.current);
    };
  }, []);

  function handleMouseEnter(menuName) {
    clearTimeout(closeTimerRef.current);
    setOpenMenu(menuName);
  }

  function handleMouseLeave() {
    clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => {
      setOpenMenu(null);
    }, 120);
  }

  function toggleMenu(menuName) {
    clearTimeout(closeTimerRef.current);
    setOpenMenu((prev) => (prev === menuName ? null : menuName));
  }

  function closeAll() {
    clearTimeout(closeTimerRef.current);
    setOpenMenu(null);
    setMobileOpen(false);
  }

  const productActive =
    openMenu === "product" ||
    pathname.startsWith("/simulator") ||
    pathname.startsWith("/shop");
  const resourcesActive =
    openMenu === "resources" ||
    pathname.startsWith("/docs") ||
    pathname.startsWith("/guides") ||
    pathname.startsWith("/demo") ||
    pathname.startsWith("/privacy");

  const activeColumns =
    openMenu === "product"
      ? PRODUCT_COLUMNS
      : openMenu === "resources"
        ? RESOURCES_COLUMNS
        : null;

  return (
    <header
      className="site-header"
      ref={headerRef}
      onMouseLeave={handleMouseLeave}
    >
      <div className="header-inner">
        <Link href="/" className="brand-link" onClick={closeAll}>
          <svg
            width="20"
            height="20"
            viewBox="0 0 20 20"
            fill="none"
            aria-hidden="true"
            className="brand-mark"
          >
            <rect
              x="1"
              y="1"
              width="18"
              height="18"
              rx="3"
              stroke="currentColor"
              strokeWidth="1.5"
            />
            <line
              x1="5"
              y1="14"
              x2="15"
              y2="6"
              stroke="#C84B31"
              strokeWidth="1.75"
            />
            <circle cx="6" cy="6" r="1.75" fill="currentColor" />
            <circle cx="14" cy="14" r="1.75" fill="#C84B31" />
          </svg>
          <span className="brand-text">Causal Churn Lab</span>
        </Link>

        <nav className="desktop-nav" aria-label="Primary navigation">
          <div
            className="nav-item-wrap"
            onMouseEnter={() => handleMouseEnter("product")}
          >
            <button
              type="button"
              className={
                productActive
                  ? "nav-trigger nav-trigger-active"
                  : "nav-trigger"
              }
              aria-expanded={openMenu === "product"}
              aria-controls="mega-menu-panel"
              onClick={() => toggleMenu("product")}
            >
              <span>Product</span>
              <ChevronIcon rotated={openMenu === "product"} />
            </button>
          </div>

          <div
            className="nav-item-wrap"
            onMouseEnter={() => handleMouseEnter("resources")}
          >
            <button
              type="button"
              className={
                resourcesActive
                  ? "nav-trigger nav-trigger-active"
                  : "nav-trigger"
              }
              aria-expanded={openMenu === "resources"}
              aria-controls="mega-menu-panel"
              onClick={() => toggleMenu("resources")}
            >
              <span>Resources</span>
              <ChevronIcon rotated={openMenu === "resources"} />
            </button>
          </div>

          <Link
            href="/#pricing"
            className="nav-trigger"
            onMouseEnter={() => handleMouseEnter(null)}
            onClick={closeAll}
          >
            Pricing
          </Link>
        </nav>

        <div className="header-actions">
          <Link href="/shop" className="header-btn-outline" onClick={closeAll}>
            Open storefront
          </Link>
          <Link href="/demo" className="header-btn-accent" onClick={closeAll}>
            Request walkthrough
          </Link>
        </div>

        <button
          type="button"
          className="mobile-menu-toggle"
          aria-expanded={mobileOpen}
          aria-controls="mobile-nav-drawer"
          onClick={() => setMobileOpen((prev) => !prev)}
        >
          <span>{mobileOpen ? "Close" : "Menu"}</span>
          <ChevronIcon rotated={mobileOpen} />
        </button>
      </div>

      {activeColumns ? (
        <div
          id="mega-menu-panel"
          className="mega-menu-panel"
          role="region"
          aria-label={
            openMenu === "product"
              ? "Product navigation"
              : "Resources navigation"
          }
          onMouseEnter={() => clearTimeout(closeTimerRef.current)}
        >
          <div className="mega-menu-inner">
            {activeColumns.map((col) => (
              <div key={col.heading} className="mega-col">
                <div className="mega-col-heading">{col.heading}</div>
                <div className="mega-col-links">
                  {col.links.map((item) => (
                    <Link
                      key={item.href + item.title}
                      href={item.href}
                      className="mega-link-card"
                      onClick={closeAll}
                    >
                      <span className="mega-link-title">{item.title}</span>
                      <span className="mega-link-desc">{item.desc}</span>
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {mobileOpen ? (
        <div id="mobile-nav-drawer" className="mobile-drawer">
          <div className="mobile-accordion">
            <button
              type="button"
              className="mobile-accordion-trigger"
              aria-expanded={mobileSection === "product"}
              onClick={() =>
                setMobileSection((prev) =>
                  prev === "product" ? "" : "product"
                )
              }
            >
              <span>Product</span>
              <ChevronIcon rotated={mobileSection === "product"} />
            </button>
            {mobileSection === "product" ? (
              <div className="mobile-accordion-body">
                {PRODUCT_COLUMNS.map((col) => (
                  <div key={col.heading} className="mobile-col-group">
                    <div className="mega-col-heading">{col.heading}</div>
                    {col.links.map((item) => (
                      <Link
                        key={item.href + item.title}
                        href={item.href}
                        className="mobile-sublink"
                        onClick={closeAll}
                      >
                        <span className="mega-link-title">{item.title}</span>
                        <span className="mega-link-desc">{item.desc}</span>
                      </Link>
                    ))}
                  </div>
                ))}
              </div>
            ) : null}
          </div>

          <div className="mobile-accordion">
            <button
              type="button"
              className="mobile-accordion-trigger"
              aria-expanded={mobileSection === "resources"}
              onClick={() =>
                setMobileSection((prev) =>
                  prev === "resources" ? "" : "resources"
                )
              }
            >
              <span>Resources</span>
              <ChevronIcon rotated={mobileSection === "resources"} />
            </button>
            {mobileSection === "resources" ? (
              <div className="mobile-accordion-body">
                {RESOURCES_COLUMNS.map((col) => (
                  <div key={col.heading} className="mobile-col-group">
                    <div className="mega-col-heading">{col.heading}</div>
                    {col.links.map((item) => (
                      <Link
                        key={item.href + item.title}
                        href={item.href}
                        className="mobile-sublink"
                        onClick={closeAll}
                      >
                        <span className="mega-link-title">{item.title}</span>
                        <span className="mega-link-desc">{item.desc}</span>
                      </Link>
                    ))}
                  </div>
                ))}
              </div>
            ) : null}
          </div>

          <Link href="/#pricing" className="mobile-direct-link" onClick={closeAll}>
            Pricing
          </Link>

          <div className="mobile-drawer-actions">
            <Link
              href="/shop"
              className="btn-secondary"
              onClick={closeAll}
            >
              Open storefront
            </Link>
            <Link
              href="/demo"
              className="btn-primary"
              onClick={closeAll}
            >
              Request walkthrough
            </Link>
          </div>
        </div>
      ) : null}
    </header>
  );
}
