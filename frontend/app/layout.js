import Link from "next/link";
import { Manrope, Geist_Mono } from "next/font/google";
import "./globals.css";
import Navbar from "../components/Navbar";
import CausalAssistant from "../components/CausalAssistant";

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

const siteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://causalchurnlab.in"
).replace(/\/+$/, "");

const defaultTitle =
  "Causal Churn Lab | Counterfactual customer retention for D2C";
const defaultDescription =
  "Prescriptive counterfactual retention software for D2C e-commerce stores using XGBoost churn scoring and DiCE interventions across complaints, cashback, and order recency.";

export const metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: defaultTitle,
    template: "%s | Causal Churn Lab",
  },
  description: defaultDescription,
  keywords: [
    "customer churn prevention",
    "counterfactual retention",
    "D2C retention software",
    "XGBoost churn prediction",
    "DiCE counterfactuals",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    url: "/",
    siteName: "Causal Churn Lab",
    title: defaultTitle,
    description: defaultDescription,
  },
  twitter: {
    card: "summary_large_image",
    title: defaultTitle,
    description: defaultDescription,
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${manrope.variable} ${geistMono.variable}`}>
      <body>
        <div className="grain-overlay" aria-hidden="true" />
        <div className="page-shell">
          <Navbar />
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
                <Link href="/" className="footer-link">
                  Overview
                </Link>
                <Link href="/simulator" className="footer-link">
                  Open live churn simulator
                </Link>
                <Link href="/shop" className="footer-link">
                  Test demo storefront
                </Link>
                <Link href="/demo" className="footer-link">
                  Schedule a walkthrough
                </Link>
                <Link href="/docs" className="footer-link">
                  API reference
                </Link>
                <Link href="/guides" className="footer-link">
                  Retention playbook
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
          <CausalAssistant />
        </div>
      </body>
    </html>
  );
}
