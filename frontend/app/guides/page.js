import Link from "next/link";

const guidesTitle = "D2C retention playbook";
const guidesDescription =
  "Practical D2C guide on resolving support complaints before issuing discounts, sizing minimum viable cashback with counterfactuals, and measuring incremental retention with holdout groups.";

export const metadata = {
  title: guidesTitle,
  description: guidesDescription,
  alternates: {
    canonical: "/guides",
  },
  openGraph: {
    type: "website",
    url: "/guides",
    title: `${guidesTitle} | Causal Churn Lab`,
    description: guidesDescription,
  },
};

export default function GuidesPage() {
  return (
    <main className="main-content">
      <div className="workspace-header">
        <div>
          <p className="eyebrow-label">Guides and benchmarks</p>
          <h1 className="workspace-title">D2C retention playbook</h1>
          <p className="workspace-sub">
            Three operational frameworks for replacing flat coupon campaigns
            with counterfactual interventions grounded in order telemetry.
          </p>
        </div>
        <div className="hero-actions">
          <Link href="/simulator" className="btn-primary">
            Open live churn simulator
          </Link>
          <Link href="/shop" className="btn-secondary">
            Open storefront
          </Link>
        </div>
      </div>

      <article className="privacy-article">
        <section className="privacy-section">
          <div className="privacy-num mono">01</div>
          <div className="privacy-body">
            <h2 className="privacy-heading">
              Resolve operational friction (Complain: 1 to 0) before offering
              discounts
            </h2>
            <p className="privacy-copy">
              Across the e-commerce dataset, shoppers with an active complaint
              churn at 32.5% compared to 11.0% for shoppers without complaints.
              Sending a cashback voucher while a late delivery or damaged item
              remains unresolved wastes margin without fixing the root driver.
            </p>
            <p className="privacy-copy">
              In Customer #2244, clearing Complain from 1 to 0 drops predicted
              churn risk from 93.6% to 8.5% while holding CashbackAmount steady
              at ₹145.90. Route flagged tickets to priority care first, then
              re-score before issuing store credit.
            </p>
            <div className="guide-actions">
              <Link href="/shop" className="btn-secondary">
                Test complaint trigger in storefront
              </Link>
            </div>
          </div>
        </section>

        <section className="privacy-section">
          <div className="privacy-num mono">02</div>
          <div className="privacy-body">
            <h2 className="privacy-heading">
              Calculate minimum viable cashback via DiCE counterfactuals
            </h2>
            <p className="privacy-copy">
              When Complain is already 0 and risk remains above 0.50 due to low
              tenure or rising DaySinceLastOrder, blanket 20% sitewide codes
              overpay shoppers who only needed a smaller targeted credit.
            </p>
            <p className="privacy-copy">
              DiCE searches permitted ranges across CashbackAmount and
              DaySinceLastOrder while locking immutable customer attributes,
              returning up to three concrete counterfactual options ranked by
              risk reduction and cashback cost.
            </p>
            <div className="guide-actions">
              <Link href="/simulator" className="btn-secondary">
                Run counterfactual search in simulator
              </Link>
            </div>
          </div>
        </section>

        <section className="privacy-section">
          <div className="privacy-num mono">03</div>
          <div className="privacy-body">
            <h2 className="privacy-heading">
              Measure incremental saved revenue with holdout cohorts
            </h2>
            <p className="privacy-copy">
              Split high-risk shoppers (predicted probability at or above 0.50)
              into an 85% intervention cohort receiving the counterfactual
              action and a 15% control cohort receiving standard messaging.
            </p>
            <p className="privacy-copy">
              Track 30-day repeat order rate minus total cashback issued across
              both cohorts. Net retained margin is the incremental repeat order
              gross profit above the control baseline minus support and credit
              cost.
            </p>
            <div className="guide-actions">
              <Link href="/demo" className="btn-primary">
                Schedule a walkthrough
              </Link>
              <Link href="/docs" className="btn-ghost">
                Inspect API reference
              </Link>
            </div>
          </div>
        </section>
      </article>
    </main>
  );
}
