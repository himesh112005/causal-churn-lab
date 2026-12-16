"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const MENUS = {
  platform: {
    ariaLabel: "Platform navigation",
    columns: [
      {
        heading: "CAUSAL ENGINE",
        links: [
          {
            title: "XGBoost risk scoring",
            desc: "Predict individual churn probability in real time",
            href: "/simulator#scoring",
          },
          {
            title: "DiCE counterfactuals",
            desc: "Calculate minimal levers to reverse high-risk states",
            href: "/simulator#counterfactuals",
          },
          {
            title: "Margin preservation",
            desc: "Prioritize operational fixes over blind discounting",
            href: "/#comparison",
          },
        ],
      },
      {
        heading: "EXECUTION LAYER",
        links: [
          {
            title: "Groq retention briefs",
            desc: "Grounded ROI summaries and shopper copy",
            href: "/simulator#agent-brief",
          },
          {
            title: "Live storefront triggers",
            desc: "Instant checkout and complaint intervention banners",
            href: "/shop",
          },
        ],
      },
      {
        heading: "ARCHITECTURE",
        links: [
          {
            title: "Platform comparison",
            desc: "Side-by-side matrix against legacy suites",
            href: "/#matrix",
          },
          {
            title: "API reference",
            desc: "Endpoints for scoring, counterfactuals, and chat",
            href: "/docs",
          },
        ],
      },
    ],
    insight: {
      label: "FEATURED INSIGHT",
      title: "The margin savings playbook",
      summary:
        "How counterfactual optimization prevents unnecessary discount waste compared to broadcast coupon campaigns.",
      metric: "93.6% risk -> 8.5% fixed",
      ctaLabel: "Read playbook ->",
      ctaHref: "/guides",
    },
  },
  workbenches: {
    ariaLabel: "Workbenches navigation",
    columns: [
      {
        heading: "INTERACTIVE TOOLS",
        links: [
          {
            title: "What-if simulator",
            desc: "Model outcome shifts from cost and complaint adjustments",
            href: "/simulator",
          },
          {
            title: "Live storefront demo",
            desc: "Interactive customer telemetry and instant banner triggers",
            href: "/shop",
          },
        ],
      },
      {
        heading: "WORKFLOWS",
        links: [
          {
            title: "Complaint triage",
            desc: "Test how resolving friction drops churn risk without coupons",
            href: "/shop#telemetry",
          },
          {
            title: "Natural-language what-if",
            desc: "Run plain-English retention queries via Groq",
            href: "/simulator#whatif-bar",
          },
        ],
      },
      {
        heading: "ONBOARDING",
        links: [
          {
            title: "Schedule a walkthrough",
            desc: "Book a tailored session with your store metrics",
            href: "/demo",
          },
          {
            title: "Starter, growth & scale",
            desc: "Transparent monthly tiers for D2C teams",
            href: "/#pricing",
          },
        ],
      },
    ],
    insight: {
      label: "FEATURED INSIGHT",
      title: "Interactive retention lab",
      summary: "Test live retention levers on sample customer profiles.",
      metric: "Complain | Cashback | Recency",
      ctaLabel: "Open simulator ->",
      ctaHref: "/simulator",
    },
  },
  resources: {
    ariaLabel: "Resources navigation",
    columns: [
      {
        heading: "DOCUMENTATION",
        links: [
          {
            title: "API reference",
            desc: "Request and response schemas for FastAPI endpoints",
            href: "/docs",
          },
          {
            title: "Integration guide",
            desc: "Connect storefront order and complaint telemetry",
            href: "/docs#integration",
          },
        ],
      },
      {
        heading: "GUIDES & BENCHMARKS",
        links: [
          {
            title: "The margin savings playbook",
            desc: "Operational fixes vs. minimum viable cashback",
            href: "/guides",
          },
          {
            title: "Dataset & methodology",
            desc: "E-commerce telemetry features and calibration",
            href: "/docs#methodology",
          },
        ],
      },
      {
        heading: "POLICIES",
        links: [
          {
            title: "Data & privacy",
            desc: "How merchant and shopper telemetry is handled",
            href: "/privacy",
          },
          {
            title: "Request walkthrough",
            desc: "Get help mapping your store schema",
            href: "/demo",
          },
        ],
      },
    ],
    insight: {
      label: "FEATURED INSIGHT",
      title: "FastAPI integration",
      summary: "Connect your storefront in minutes.",
      metric: "5 FastAPI endpoints",
      ctaLabel: "Explore API docs ->",
      ctaHref: "/docs",
    },
  },
  company: {
    ariaLabel: "Lab and company navigation",
    columns: [
      {
        heading: "THE LAB",
        links: [
          {
            title: "Our thesis",
            desc: "Why causal intervention beats static churn scores",
            href: "/#thesis",
          },
          {
            title: "Research & methodology",
            desc: "How predictive ML meets counterfactual inference",
            href: "/docs#methodology",
          },
        ],
      },
      {
        heading: "CONNECT",
        links: [
          {
            title: "Request a walkthrough",
            desc: "Speak directly with the builders",
            href: "/demo",
          },
          {
            title: "Ask the causal assistant",
            desc: "Open our Groq product and retention assistant",
            action: "open-assistant",
          },
        ],
      },
      {
        heading: "GOVERNANCE",
        links: [
          {
            title: "Privacy policy",
            desc: "Zero-leakage data handling and security practices",
            href: "/privacy",
          },
          {
            title: "Transparent pricing",
            desc: "Clear monthly plans with no hidden enterprise lock-in",
            href: "/#pricing",
          },
        ],
      },
    ],
    insight: {
      label: "FEATURED INSIGHT",
      title: "Founder walkthroughs",
      summary: "Built for mid-size D2C retention teams.",
      metric: "Starter ₹4,999/mo",
      ctaLabel: "Book a walkthrough ->",
      ctaHref: "/demo",
    },
  },
};

const TOP_MENU_ITEMS = [
  { key: "platform", label: "Platform" },
  { key: "workbenches", label: "Workbenches" },
  { key: "resources", label: "Resources" },
  { key: "company", label: "Lab & company" },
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
  const [mobileSection, setMobileSection] = useState("platform");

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

  function handleMouseEnter(menuKey) {
    clearTimeout(closeTimerRef.current);
    setOpenMenu(menuKey);
  }

  function handleMouseLeave() {
    clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => {
      setOpenMenu(null);
    }, 120);
  }

  function toggleMenu(menuKey) {
    clearTimeout(closeTimerRef.current);
    setOpenMenu((prev) => (prev === menuKey ? null : menuKey));
  }

  function closeAll() {
    clearTimeout(closeTimerRef.current);
    setOpenMenu(null);
    setMobileOpen(false);
  }

  function handleItemAction(item) {
    closeAll();
    if (item.action === "open-assistant" && typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("ccl:open-assistant"));
    }
  }

  function isTriggerActive(key) {
    if (openMenu === key) return true;
    if (key === "platform") return pathname === "/";
    if (key === "workbenches") {
      return pathname.startsWith("/simulator") || pathname.startsWith("/shop");
    }
    if (key === "resources") {
      return pathname.startsWith("/docs") || pathname.startsWith("/guides");
    }
    if (key === "company") {
      return pathname.startsWith("/demo") || pathname.startsWith("/privacy");
    }
    return false;
  }

  const activeMenuData = openMenu ? MENUS[openMenu] : null;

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
            onMouseEnter={() => handleMouseEnter("platform")}
          >
            <button
              type="button"
              className={
                isTriggerActive("platform")
                  ? "nav-trigger nav-trigger-active"
                  : "nav-trigger"
              }
              aria-expanded={openMenu === "platform"}
              aria-controls="mega-menu-panel"
              onClick={() => toggleMenu("platform")}
            >
              <span>Platform</span>
              <ChevronIcon rotated={openMenu === "platform"} />
            </button>
          </div>

          <div
            className="nav-item-wrap"
            onMouseEnter={() => handleMouseEnter("workbenches")}
          >
            <button
              type="button"
              className={
                isTriggerActive("workbenches")
                  ? "nav-trigger nav-trigger-active"
                  : "nav-trigger"
              }
              aria-expanded={openMenu === "workbenches"}
              aria-controls="mega-menu-panel"
              onClick={() => toggleMenu("workbenches")}
            >
              <span>Workbenches</span>
              <ChevronIcon rotated={openMenu === "workbenches"} />
            </button>
          </div>

          <div
            className="nav-item-wrap"
            onMouseEnter={() => handleMouseEnter("resources")}
          >
            <button
              type="button"
              className={
                isTriggerActive("resources")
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

          <div
            className="nav-item-wrap"
            onMouseEnter={() => handleMouseEnter("company")}
          >
            <button
              type="button"
              className={
                isTriggerActive("company")
                  ? "nav-trigger nav-trigger-active"
                  : "nav-trigger"
              }
              aria-expanded={openMenu === "company"}
              aria-controls="mega-menu-panel"
              onClick={() => toggleMenu("company")}
            >
              <span>Lab &amp; company</span>
              <ChevronIcon rotated={openMenu === "company"} />
            </button>
          </div>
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

      {activeMenuData ? (
        <div
          id="mega-menu-panel"
          className="mega-menu-panel"
          role="region"
          aria-label={activeMenuData.ariaLabel}
          onMouseEnter={() => clearTimeout(closeTimerRef.current)}
        >
          <div className="mega-menu-inner">
            {activeMenuData.columns.map((col) => (
              <div key={col.heading} className="mega-col">
                <div className="mega-col-heading">{col.heading}</div>
                <div className="mega-col-links">
                  {col.links.map((item) =>
                    item.action ? (
                      <button
                        key={item.title}
                        type="button"
                        className="mega-link-card mega-link-btn"
                        onClick={() => handleItemAction(item)}
                      >
                        <span className="mega-link-title">{item.title}</span>
                        <span className="mega-link-desc">{item.desc}</span>
                      </button>
                    ) : (
                      <Link
                        key={item.href + item.title}
                        href={item.href}
                        className="mega-link-card"
                        onClick={closeAll}
                      >
                        <span className="mega-link-title">{item.title}</span>
                        <span className="mega-link-desc">{item.desc}</span>
                      </Link>
                    )
                  )}
                </div>
              </div>
            ))}

            <aside className="mega-insight-card">
              <div className="mega-col-heading mega-insight-label">
                {activeMenuData.insight.label}
              </div>
              <h3 className="mega-insight-title">
                {activeMenuData.insight.title}
              </h3>
              <p className="mega-insight-summary">
                {activeMenuData.insight.summary}
              </p>
              <div className="mega-insight-metric mono">
                {activeMenuData.insight.metric}
              </div>
              <Link
                href={activeMenuData.insight.ctaHref}
                className="mega-insight-link"
                onClick={closeAll}
              >
                {activeMenuData.insight.ctaLabel}
              </Link>
            </aside>
          </div>
        </div>
      ) : null}

      {mobileOpen ? (
        <div id="mobile-nav-drawer" className="mobile-drawer">
          {TOP_MENU_ITEMS.map((menuItem) => {
            const data = MENUS[menuItem.key];
            const expanded = mobileSection === menuItem.key;
            return (
              <div key={menuItem.key} className="mobile-accordion">
                <button
                  type="button"
                  className="mobile-accordion-trigger"
                  aria-expanded={expanded}
                  onClick={() =>
                    setMobileSection((prev) =>
                      prev === menuItem.key ? "" : menuItem.key
                    )
                  }
                >
                  <span>{menuItem.label}</span>
                  <ChevronIcon rotated={expanded} />
                </button>
                {expanded ? (
                  <div className="mobile-accordion-body">
                    {data.columns.map((col) => (
                      <div key={col.heading} className="mobile-col-group">
                        <div className="mega-col-heading">{col.heading}</div>
                        {col.links.map((item) =>
                          item.action ? (
                            <button
                              key={item.title}
                              type="button"
                              className="mobile-sublink mega-link-btn"
                              onClick={() => handleItemAction(item)}
                            >
                              <span className="mega-link-title">
                                {item.title}
                              </span>
                              <span className="mega-link-desc">{item.desc}</span>
                            </button>
                          ) : (
                            <Link
                              key={item.href + item.title}
                              href={item.href}
                              className="mobile-sublink"
                              onClick={closeAll}
                            >
                              <span className="mega-link-title">
                                {item.title}
                              </span>
                              <span className="mega-link-desc">{item.desc}</span>
                            </Link>
                          )
                        )}
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })}

          <Link
            href="/#pricing"
            className="mobile-direct-link"
            onClick={closeAll}
          >
            Pricing
          </Link>

          <div className="mobile-drawer-actions">
            <Link href="/shop" className="btn-secondary" onClick={closeAll}>
              Open storefront
            </Link>
            <Link href="/demo" className="btn-primary" onClick={closeAll}>
              Request walkthrough
            </Link>
          </div>
        </div>
      ) : null}
    </header>
  );
}
