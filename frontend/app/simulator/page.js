import SimulatorClient from "../components/SimulatorClient";

const simTitle = "What-if churn simulator";
const simDescription =
  "Run live what-if churn simulation with XGBoost probability scoring, DiCE counterfactual options, and minimum-cost retention levers across Complain, CashbackAmount, and DaySinceLastOrder.";

export const metadata = {
  title: simTitle,
  description: simDescription,
  alternates: {
    canonical: "/simulator",
  },
  openGraph: {
    type: "website",
    url: "/simulator",
    title: `${simTitle} | Causal Churn Lab`,
    description: simDescription,
  },
};

export default function SimulatorPage() {
  return <SimulatorClient />;
}
