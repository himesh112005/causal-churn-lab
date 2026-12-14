import Link from "next/link";

const docsTitle = "API reference and integration guide";
const docsDescription =
  "FastAPI reference for /predict, /counterfactuals, /agent/retention-brief, /agent/parse-whatif, and /agent/chat, plus D2C telemetry schema and model methodology.";

export const metadata = {
  title: docsTitle,
  description: docsDescription,
  alternates: {
    canonical: "/docs",
  },
  openGraph: {
    type: "website",
    url: "/docs",
    title: `${docsTitle} | Causal Churn Lab`,
    description: docsDescription,
  },
};

const PREDICT_EXAMPLE = `{
  "Complain": 1,
  "CashbackAmount": 145.9,
  "DaySinceLastOrder": 1.0,
  "Tenure": 1.0,
  "SatisfactionScore": 3,
  "WarehouseToHome": 9.0,
  "PreferedOrderCat": 4,
  "MaritalStatus": 2
}`;

const CF_RESPONSE_EXAMPLE = `{
  "base_churn_prob": 0.9446,
  "options": [
    {
      "Complain": 0,
      "CashbackAmount": 195.9,
      "DaySinceLastOrder": 1.0,
      "New_Churn_Prob": 0.6292,
      "Risk_Reduction": 0.3154,
      "source": "dice"
    }
  ]
}`;

const AGENT_BRIEF_EXAMPLE = `{
  "customer": { "Complain": 1, "CashbackAmount": 145.9, "DaySinceLastOrder": 1.0 },
  "current_churn_prob": 0.9446,
  "counterfactuals": [ ... ],
  "context": "shop",
  "complaint_note": "late delivery"
}`;

const PARSE_WHATIF_EXAMPLE = `{
  "query": "Resolve the complaint and set cashback to 80",
  "current_customer": { "Complain": 1, "CashbackAmount": 145.9, "DaySinceLastOrder": 1.0 }
}`;

const CHAT_EXAMPLE = `{
  "messages": [{ "role": "user", "content": "How do counterfactuals save margin?" }],
  "page_context": "/simulator",
  "live_metrics": { "churn_probability": 0.9446, "Complain": 1 }
}`;

const TELEMETRY_FIELDS = [
  {
    field: "Complain",
    type: "int (0 or 1)",
    role: "Actionable lever",
    desc: "Indicates whether the shopper has an unresolved support or delivery complaint. Primary priority lever.",
  },
  {
    field: "CashbackAmount",
    type: "float (0.0 to 500.0)",
    role: "Actionable lever",
    desc: "Cumulative or offered loyalty cashback credit in INR. Counterfactual search minimizes delta above baseline.",
  },
  {
    field: "DaySinceLastOrder",
    type: "float (0.0 to 30.0)",
    role: "Actionable lever",
    desc: "Days elapsed since the customer's previous checkout. Reset to 0 when a new order is placed.",
  },
  {
    field: "Tenure",
    type: "float (>= 0.0)",
    role: "Context feature",
    desc: "Months since the customer's first purchase. Longer tenure shows -0.35 linear correlation with churn.",
  },
  {
    field: "SatisfactionScore",
    type: "int (1 to 5)",
    role: "Context feature",
    desc: "Most recent post-order CSAT rating used during XGBoost probability calibration.",
  },
];

export default function DocsPage() {
  return (
    <main className="main-content">
      <div className="workspace-header">
        <div>
          <p className="eyebrow-label">Documentation</p>
          <h1 className="workspace-title">
            API reference and integration guide
          </h1>
          <p className="workspace-sub">
            Base URL defaults to http://127.0.0.1:8000. All inference runs
            through FastAPI with JSON schemas validated by Pydantic.
          </p>
        </div>
        <div className="hero-actions">
          <Link href="/simulator" className="btn-primary">
            Open live churn simulator
          </Link>
          <Link href="/guides" className="btn-secondary">
            Read retention playbook
          </Link>
        </div>
      </div>

      {/* API Reference */}
      <section className="docs-section" id="endpoints">
        <p className="eyebrow-label">FastAPI endpoints</p>
        <h2 className="section-heading">Core scoring and agent contracts</h2>

        <div className="docs-endpoint-grid">
          <div className="panel-surface">
            <div className="panel-inner">
              <div className="docs-endpoint-head">
                <span className="mono docs-method">POST /predict</span>
                <span className="quiet-meta mono">XGBoost classifier</span>
              </div>
              <p className="ops-desc">
                Scores an individual customer record and returns churn
                probability, binary class prediction, and High/Medium/Low risk
                band.
              </p>
              <pre className="api-code-box">{PREDICT_EXAMPLE}</pre>
            </div>
          </div>

          <div className="panel-surface">
            <div className="panel-inner">
              <div className="docs-endpoint-head">
                <span className="mono docs-method">POST /counterfactuals</span>
                <span className="quiet-meta mono">DiCE + fallback</span>
              </div>
              <p className="ops-desc">
                Searches actionable levers (Complain, CashbackAmount,
                DaySinceLastOrder) to find up to 3 interventions that push
                probability toward class 0.
              </p>
              <pre className="api-code-box">{CF_RESPONSE_EXAMPLE}</pre>
            </div>
          </div>

          <div className="panel-surface">
            <div className="panel-inner">
              <div className="docs-endpoint-head">
                <span className="mono docs-method">
                  POST /agent/retention-brief
                </span>
                <span className="quiet-meta mono">Groq grounded</span>
              </div>
              <p className="ops-desc">
                Selects the most cost-effective counterfactual index and writes
                a grounded operator ROI brief plus calm shopper banner copy.
              </p>
              <pre className="api-code-box">{AGENT_BRIEF_EXAMPLE}</pre>
            </div>
          </div>

          <div className="panel-surface">
            <div className="panel-inner">
              <div className="docs-endpoint-head">
                <span className="mono docs-method">
                  POST /agent/parse-whatif
                </span>
                <span className="quiet-meta mono">Natural language</span>
              </div>
              <p className="ops-desc">
                Parses plain-English lever changes, clamps them to valid
                dataset bounds, and returns the updated XGBoost prediction.
              </p>
              <pre className="api-code-box">{PARSE_WHATIF_EXAMPLE}</pre>
            </div>
          </div>
        </div>

        <div className="panel-surface docs-wide-card">
          <div className="panel-inner">
            <div className="docs-endpoint-head">
              <span className="mono docs-method">POST /agent/chat</span>
              <span className="quiet-meta mono">
                Product and metrics assistant
              </span>
            </div>
            <p className="ops-desc">
              Accepts up to 10 recent messages, the current route context, and
              live page telemetry, returning grounded product and pricing answers.
            </p>
            <pre className="api-code-box">{CHAT_EXAMPLE}</pre>
          </div>
        </div>
      </section>

      {/* Integration Guide */}
      <section className="docs-section" id="integration">
        <p className="eyebrow-label">Storefront wiring</p>
        <h2 className="section-heading">
          Connecting store events and webhook triggers
        </h2>

        <div className="ops-steps">
          <div className="ops-step-row">
            <div className="ops-num">01</div>
            <div>
              <h3 className="ops-title">Score after checkout or ticket open</h3>
              <p className="ops-desc">
                Send the shopper&apos;s updated feature payload to POST /predict
                whenever a support ticket opens (Complain = 1), an order is
                completed (DaySinceLastOrder = 0), or a daily inactivity job
                advances recency.
              </p>
            </div>
          </div>
          <div className="ops-step-row">
            <div className="ops-num">02</div>
            <div>
              <h3 className="ops-title">
                Request counterfactuals only above 0.50 risk
              </h3>
              <p className="ops-desc">
                Keep low-risk shoppers untouched. When churn_probability reaches
                0.50 or higher, call POST /counterfactuals with total_cfs set to
                3 and desired_class set to 0.
              </p>
            </div>
          </div>
          <div className="ops-step-row">
            <div className="ops-num">03</div>
            <div>
              <h3 className="ops-title">
                Route intervention copy through /agent/retention-brief
              </h3>
              <p className="ops-desc">
                Pass the DiCE options and optional complaint_note to generate an
                action label and shopper message, or test the full trigger flow
                live in /shop.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Dataset & Methodology */}
      <section className="docs-section" id="methodology">
        <p className="eyebrow-label">Dataset and calibration</p>
        <h2 className="section-heading">
          Telemetry schema and model methodology
        </h2>
        <p className="section-sub">
          Trained on the E-Commerce Customer Churn Analysis dataset using a
          scikit-learn ColumnTransformer (StandardScaler + OneHotEncoder) and
          XGBClassifier pipeline, paired with DiCE random counterfactual
          sampling.
        </p>

        <div className="ledger-table-wrap docs-table-wrap">
          <table className="ledger-table">
            <thead>
              <tr>
                <th>Field</th>
                <th>Type and bounds</th>
                <th>Role</th>
                <th>Behavior in model</th>
              </tr>
            </thead>
            <tbody>
              {TELEMETRY_FIELDS.map((item) => (
                <tr key={item.field}>
                  <td className="mono">
                    <strong>{item.field}</strong>
                  </td>
                  <td className="mono">{item.type}</td>
                  <td>{item.role}</td>
                  <td>{item.desc}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
