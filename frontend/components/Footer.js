"use client";

import Link from "next/link";

const FOOTER_COLUMNS = [
  {
    heading: "ENGINE & TOOLS",
    links: [
      { label: "What-if simulator", href: "/simulator" },
      { label: "Live storefront demo", href: "/shop" },
      { label: "Churn & counterfactuals", href: "/simulator#counterfactuals" },
      { label: "Pricing", href: "/#pricing" },
    ],
  },
  {
    heading: "DOCUMENTATION",
    links: [
      { label: "API reference", href: "/docs" },
      { label: "Integration guide", href: "/docs#integration" },
      { label: "Margin savings playbook", href: "/guides" },
      { label: "Platform comparison", href: "/#matrix" },
    ],
  },
  {
    heading: "LAB & CONTACT",
    links: [
      { label: "Request walkthrough", href: "/demo" },
      { label: "Privacy policy", href: "/privacy" },
      { label: "Ask causal assistant", action: "open-assistant" },
    ],
  },
];

export default function Footer() {
  function handleOpenAssistant() {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("ccl:open-assistant"));
    }
  }

  return (
    <footer className="site-footer">
      <div className="footer-container">
        <div className="footer-grid">
          {FOOTER_COLUMNS.map((col) => (
            <nav
              key={col.heading}
              className="footer-col"
              aria-label={col.heading}
            >
              <div className="footer-col-heading">{col.heading}</div>
              <ul className="footer-col-list">
                {col.links.map((item) => (
                  <li key={item.label}>
                    {item.action ? (
                      <button
                        type="button"
                        className="footer-link footer-link-btn"
                        onClick={handleOpenAssistant}
                      >
                        {item.label}
                      </button>
                    ) : (
                      <Link href={item.href} className="footer-link">
                        {item.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          ))}

          <aside className="footer-highlight-card">
            <div className="footer-highlight-label">
              LIVE INTERVENTION LOOP
            </div>
            <h2 className="footer-highlight-title">
              Test complaint resolution before discount spend
            </h2>
            <p className="footer-highlight-copy">
              Run a simulated order or complaint in the storefront to inspect
              XGBoost risk and DiCE counterfactual levers in real time.
            </p>
            <Link href="/shop" className="footer-highlight-link">
              Open live storefront -&gt;
            </Link>
          </aside>
        </div>

        <div className="footer-bottom">
          <div className="footer-brand">
            <span className="footer-name">Causal Churn Lab</span>
            <span className="footer-meta">© 2026 Causal Churn Lab</span>
          </div>

          <nav className="footer-links" aria-label="Footer legal navigation">
            <Link href="/privacy" className="footer-link">
              Privacy policy
            </Link>
            <Link href="/demo" className="footer-link">
              Request walkthrough
            </Link>
            <Link href="/docs" className="footer-link">
              API docs
            </Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
