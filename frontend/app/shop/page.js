import ShopClient from "../components/ShopClient";

const shopTitle = "Demo e-commerce retention storefront";
const shopDescription =
  "Interactive e-commerce demo storefront showing real-time churn risk updates, support complaint triggers, and counterfactual retention interventions.";

export const metadata = {
  title: shopTitle,
  description: shopDescription,
  alternates: {
    canonical: "/shop",
  },
  robots: {
    index: false,
    follow: true,
  },
  openGraph: {
    type: "website",
    url: "/shop",
    title: `${shopTitle} | Causal Churn Lab`,
    description: shopDescription,
  },
};

export default function ShopPage() {
  return <ShopClient />;
}
