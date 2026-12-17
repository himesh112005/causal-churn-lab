import { Manrope, Geist_Mono } from "next/font/google";
import "./globals.css";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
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
          <Footer />
          <CausalAssistant />
        </div>
      </body>
    </html>
  );
}
