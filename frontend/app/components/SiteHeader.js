import Link from "next/link";

export default function SiteHeader() {
  return (
    <header className="site-header">
      <div className="header-inner">
        <Link href="/" className="brand-link">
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

        <nav className="header-nav" aria-label="Primary navigation">
          <Link href="/" className="nav-link">
            Overview
          </Link>
          <Link href="/simulator" className="nav-link">
            Churn simulator
          </Link>
          <Link href="/shop" className="nav-link">
            Demo storefront
          </Link>
          <Link href="/demo" className="nav-link">
            Schedule a walkthrough
          </Link>
          <Link href="/simulator" className="nav-cta">
            Open live churn simulator
          </Link>
        </nav>
      </div>
    </header>
  );
}
