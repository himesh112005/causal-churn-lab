import Link from "next/link";
import DemoRequestForm from "../components/DemoRequestForm";

export const metadata = {
  title: "Schedule a walkthrough | Causal Churn Lab",
  description:
    "Schedule a walkthrough of Causal Churn Lab with your e-commerce retention team.",
};

export default function DemoPage() {
  return (
    <main className="main-content">
      <div className="workspace-header">
        <div>
          <p className="eyebrow-label">Product walkthrough</p>
          <h1 className="workspace-title">Schedule a walkthrough</h1>
          <p className="workspace-sub">
            Review how XGBoost churn scoring and DiCE counterfactual search
            integrate with your store order and support data.
          </p>
        </div>
        <Link href="/" className="btn-secondary">
          Return to overview
        </Link>
      </div>

      <section className="walkthrough-section">
        <div className="operations-grid">
          <div>
            <h2 className="section-heading">
              What we cover in the walkthrough
            </h2>
            <div className="ops-steps">
              <div className="ops-step-row">
                <div className="ops-num">01</div>
                <div>
                  <h3 className="ops-title">Storefront feature mapping</h3>
                  <p className="ops-desc">
                    Map Complain, CashbackAmount, DaySinceLastOrder, and tenure
                    attributes from your store database to the prediction
                    schema.
                  </p>
                </div>
              </div>
              <div className="ops-step-row">
                <div className="ops-num">02</div>
                <div>
                  <h3 className="ops-title">
                    Minimum intervention thresholds
                  </h3>
                  <p className="ops-desc">
                    Inspect real counterfactual plans across high-risk customer
                    cohorts without blanketing orders with flat discounts.
                  </p>
                </div>
              </div>
              <div className="ops-step-row">
                <div className="ops-num">03</div>
                <div>
                  <h3 className="ops-title">Local FastAPI deployment</h3>
                  <p className="ops-desc">
                    Walk through the lightweight Python service, fallback
                    guarantees, and REST contract for storefront triggers.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <DemoRequestForm />
        </div>
      </section>
    </main>
  );
}
