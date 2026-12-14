import Link from "next/link";
import { Manrope, Geist_Mono } from "next/font/google";
import "./globals.css";
import SiteHeader from "./components/SiteHeader";

const manrope = Manrope({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata = {
  title: "Causal Churn Lab | Counterfactual retention engine",
  description:
    "Counterfactual customer retention engine for e-commerce stores identifying minimum interventions across Complain, CashbackAmount, and DaySinceLastOrder.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${manrope.variable} ${geistMono.variable}`}>
      <body>
        <div className="grain-overlay" aria-hidden="true" />
        <div className="page-shell">
          <SiteHeader />
          {children}
          <footer className="site-footer">
            <div className="footer-inner">
              <div className="footer-brand">
                <span className="footer-name">Causal Churn Lab</span>
                <span className="footer-meta">
                  Counterfactual retention engine for e-commerce teams
                </span>
              </div>
              <nav className="footer-links" aria-label="Footer navigation">
                <Link href="/simulator" className="footer-link">
                  Open live churn simulator
                </Link>
                <Link href="/shop" className="footer-link">
                  Test demo storefront
                </Link>
                <Link href="/demo" className="footer-link">
                  Schedule a walkthrough
                </Link>
                <Link href="/privacy" className="footer-link">
                  Privacy policy
                </Link>
                <Link href="/#api-inspector" className="footer-link">
                  Inspect counterfactual API
                </Link>
              </nav>
            </div>
          </footer>
        </div>
      </body>
    </html>
  );
}
