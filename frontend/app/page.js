import LandingClient from "./components/LandingClient";

const siteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://causalchurnlab.in"
).replace(/\/+$/, "");

const homeTitle =
  "Causal Churn Lab | Counterfactual customer retention for D2C";
const homeDescription =
  "Replace blind discounting with prescriptive counterfactual retention. Compute the minimum change across Complain, CashbackAmount, and DaySinceLastOrder needed to retain at-risk shoppers.";

export const metadata = {
  title: {
    absolute: homeTitle,
  },
  description: homeDescription,
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    url: "/",
    title: homeTitle,
    description: homeDescription,
  },
};

const softwareApplicationJsonLd = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Causal Churn Lab",
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  url: siteUrl,
  description:
    "Counterfactual customer retention software combining XGBoost churn scoring, DiCE counterfactual interventions, and Groq retention briefs for D2C e-commerce teams.",
  offers: [
    {
      "@type": "Offer",
      price: "0",
      priceCurrency: "INR",
    },
    {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
  ],
};

export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(softwareApplicationJsonLd),
        }}
      />
      <LandingClient />
    </>
  );
}
