"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import DemoRequestForm from "./DemoRequestForm";

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000"
).replace(/\/+$/, "");

const FALLBACK_HEALTH = {
  status: "offline",
  model_loaded: false,
  model_source: "local_fallback_unavailable",
  customers_loaded: 0,
  dice_available: false,
  dice_ready: false,
};

export default function LandingClient() {
  const [health, setHealth] = useState(null);
  const [healthState, setHealthState] = useState("checking");
  const [checkedAt, setCheckedAt] = useState("");
  const [errorDetail, setErrorDetail] = useState("");

  const fetchHealthPayload = useCallback(async () => {
    const res = await fetch(`${API_BASE}/health`, { cache: "no-store" });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return res.json();
  }, []);

  const checkApiHealth = useCallback(async () => {
    setHealthState("checking");
    setErrorDetail("");
    try {
      const data = await fetchHealthPayload();
      setHealth(data);
      setHealthState("online");
      setCheckedAt(new Date().toLocaleTimeString());
    } catch (err) {
      setHealth(FALLBACK_HEALTH);
      setHealthState("offline");
      setErrorDetail(err.message || "Connection refused");
      setCheckedAt(new Date().toLocaleTimeString());
    }
  }, [fetchHealthPayload]);

  useEffect(() => {
    let active = true;
    fetchHealthPayload()
      .then((data) => {
        if (!active) return;
        setHealth(data);
        setHealthState("online");
        setCheckedAt(new Date().toLocaleTimeString());
      })
      .catch((err) => {
        if (!active) return;
        setHealth(FALLBACK_HEALTH);
        setHealthState("offline");
        setErrorDetail(err.message || "Connection refused");
        setCheckedAt(new Date().toLocaleTimeString());
      });
    return () => {
      active = false;
    };
  }, [fetchHealthPayload]);

  useEffect(() => {
    const nodes = document.querySelectorAll(".reveal");
    if (!nodes.length) return;

    if (
      typeof IntersectionObserver === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      nodes.forEach((el) => el.classList.add("reveal-visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("reveal-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );

    nodes.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const apiStatusText =
    healthState === "online"
      ? `Backend connected (${health?.model_source || "artifact_joblib"})`
      : healthState === "offline"
        ? "Backend offline, fallback mode ready"
        : "Checking backend health";

  return (
    <main className="main-content">
      {/* Asymmetric 2-column hero */}
      <section className="hero-section">
        <div className="hero-grid">
          <div className="hero-copy">
            <p className="eyebrow-label">Counterfactual retention engine</p>

            <h1 className="hero-title">
              Pinpoint the minimum action to keep at-risk shoppers.
            </h1>

            <p className="hero-lead">
              Causal Churn Lab pairs an XGBoost churn classifier with DiCE
              counterfactual search to compute the smallest change across
              Complain, CashbackAmount, and DaySinceLastOrder that flips a
              high-risk order back to retention.
            </p>

            <div className="hero-actions">
              <Link href="/simulator" className="btn-primary">
                <span>Open live churn simulator</span>
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 16 16"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M3 8H13M13 8L9 4M13 8L9 12"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </Link>

              <Link href="/shop" className="btn-secondary">
                Test demo storefront
              </Link>
            </div>

            <p className="hero-footnote">
              Trained on e-commerce customer behavior where shoppers with
              complaints churn at 32.5% compared to 11.0% without complaints.
            </p>
          </div>

          <aside
            className="hero-proof-offset reveal"
            aria-label="Counterfactual outcome for Customer 2244"
          >
            <div className="hero-proof-inner">
              <div className="proof-header">
                <span className="proof-title">
                  Verified case: Customer #2244
                </span>
                <span className="quiet-meta mono">Single-lever flip</span>
              </div>

              <div className="proof-metrics">
                <div className="metric-block">
                  <span className="metric-label">Baseline risk</span>
                  <span className="metric-value metric-value-accent">
                    93.6%
                  </span>
                </div>
                <div className="metric-block">
                  <span className="metric-label">Counterfactual risk</span>
                  <span className="metric-value">8.5%</span>
                </div>
              </div>

              <div className="proof-delta-row">
                <div className="proof-kv">
                  <span className="proof-k">Intervention required</span>
                  <span className="proof-v">Complain: 1 to 0</span>
                </div>
                <div className="proof-kv">
                  <span className="proof-k">CashbackAmount kept at</span>
                  <span className="proof-v">145.90</span>
                </div>
                <div className="proof-kv">
                  <span className="proof-k">DaySinceLastOrder kept at</span>
                  <span className="proof-v">1.0</span>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </section>

      {/* Horizontal comparison ledger */}
      <section className="ledger-section reveal" id="comparison">
        <div className="section-header-split">
          <div>
            <p className="eyebrow-label">Intervention ledger</p>
            <h2 className="section-heading">
              Counterfactual thresholds grounded in store telemetry
            </h2>
          </div>
          <p className="section-sub">
            Static risk scores only flag who might leave. Counterfactual search
            isolates which lever moves the probability below threshold without
            over-discounting.
          </p>
        </div>

        <div className="ledger-table-wrap">
          <table className="ledger-table">
            <thead>
              <tr>
                <th>Segment or lever</th>
                <th>Observed baseline</th>
                <th>Minimum intervention</th>
                <th>Resulting metric</th>
                <th>Operational meaning</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <strong>Customer #2244</strong>
                  <div className="ledger-cell-muted">
                    Tenure 1, Satisfaction 3
                  </div>
                </td>
                <td className="mono">93.6% churn risk</td>
                <td className="mono">Complain: 1 to 0</td>
                <td className="mono">8.5% churn risk</td>
                <td>
                  Resolving the open support complaint removes churn risk
                  without increasing cashback.
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Complaint cohort</strong>
                  <div className="ledger-cell-muted">
                    E-commerce dataset split
                  </div>
                </td>
                <td className="mono">32.5% churn rate</td>
                <td className="mono">Complain = 0</td>
                <td className="mono">11.0% churn rate</td>
                <td>
                  Shoppers with unresolved complaints churn at nearly three
                  times the baseline rate.
                </td>
              </tr>
              <tr>
                <td>
                  <strong>CashbackAmount</strong>
                  <div className="ledger-cell-muted">Continuous lever</div>
                </td>
                <td className="mono">0.00 to 400.00</td>
                <td className="mono">+50 to +150 step search</td>
                <td className="mono">Targeted credit</td>
                <td>
                  Caps retention incentives to the smallest cashback delta needed
                  when complaints are already zero.
                </td>
              </tr>
              <tr>
                <td>
                  <strong>DaySinceLastOrder</strong>
                  <div className="ledger-cell-muted">Recency lever</div>
                </td>
                <td className="mono">0 to 30 days</td>
                <td className="mono">Re-order within 7 days</td>
                <td className="mono">Recency recovery</td>
                <td>
                  Triggers timely reorder nudges before inactivity gaps drift
                  into permanent churn.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Platform capability matrix */}
      <section className="ledger-section reveal" id="matrix">
        <div className="section-header-split">
          <div>
            <p className="eyebrow-label">Platform comparison</p>
            <h2 className="section-heading">
              Counterfactual retention vs. blanket campaign tools
            </h2>
          </div>
          <p className="section-sub">
            Compare individual counterfactual optimization against segment-wide
            coupon workflows.
          </p>
        </div>

        <div className="ledger-table-wrap">
          <table className="ledger-table">
            <thead>
              <tr>
                <th>Capability</th>
                <th>Causal Churn Lab</th>
                <th>Blanket campaign tools</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <strong>Intervention decision</strong>
                </td>
                <td>
                  Per-customer counterfactual search across Complain,
                  CashbackAmount, and DaySinceLastOrder
                </td>
                <td className="ledger-cell-muted">
                  Static segment rules issuing uniform percentage discounts
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Support friction priority</strong>
                </td>
                <td>
                  Prioritizes Complain 1 to 0 resolution before spending
                  cashback budget
                </td>
                <td className="ledger-cell-muted">
                  Sends promo coupons regardless of open delivery complaints
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Operator explainability</strong>
                </td>
                <td>
                  Live what-if sliders, natural-language scenario parsing, and
                  grounded ROI briefs
                </td>
                <td className="ledger-cell-muted">
                  Aggregate open and click rates without counterfactual bounds
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Deployment footprint</strong>
                </td>
                <td>
                  Lightweight FastAPI scoring and Next.js App Router storefront
                  integration
                </td>
                <td className="ledger-cell-muted">
                  Heavyweight third-party SDKs and multi-month setup
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Transparent D2C pricing ledger */}
      <section className="ledger-section reveal" id="pricing">
        <div className="section-header-split">
          <div>
            <p className="eyebrow-label">Pricing</p>
            <h2 className="section-heading">
              Transparent plans for D2C retention teams
            </h2>
          </div>
          <p className="section-sub">
            Predictable monthly billing scaled to evaluated shopper profiles
            with full API and simulator access.
          </p>
        </div>

        <div className="ledger-table-wrap">
          <table className="ledger-table">
            <thead>
              <tr>
                <th>Plan</th>
                <th>Monthly price</th>
                <th>Included workflow</th>
                <th>Next step</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <strong>Starter</strong>
                </td>
                <td className="mono">₹4,999/mo</td>
                <td>
                  XGBoost scoring API, /simulator workbench, and up to 10,000
                  monthly shopper evaluations
                </td>
                <td>
                  <Link href="/demo" className="inline-link">
                    Request walkthrough
                  </Link>
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Growth</strong>
                </td>
                <td className="mono">₹14,999/mo</td>
                <td>
                  DiCE counterfactual interventions, Groq retention briefs, and
                  storefront webhook triggers for up to 50,000 profiles
                </td>
                <td>
                  <Link href="/demo" className="inline-link">
                    Request walkthrough
                  </Link>
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Scale</strong>
                </td>
                <td className="mono">₹39,999/mo</td>
                <td>
                  Custom model calibration on store telemetry, holdout lift
                  reporting, and dedicated engineering onboarding
                </td>
                <td>
                  <Link href="/demo" className="inline-link">
                    Request walkthrough
                  </Link>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* 2-column operational breakdown + live API inspector */}
      <section className="operations-section reveal" id="api-inspector">
        <div className="operations-grid">
          <div id="thesis">
            <p className="eyebrow-label">Operational architecture</p>
            <h2 className="section-heading">
              How the retention engine computes each plan
            </h2>

            <div className="ops-steps">
              <div className="ops-step-row">
                <div className="ops-num">01</div>
                <div>
                  <h3 className="ops-title">
                    Score live churn probability via XGBoost
                  </h3>
                  <p className="ops-desc">
                    FastAPI evaluates the eight customer and order features
                    through the saved ColumnTransformer and XGBoost pipeline on
                    every slider change.
                  </p>
                </div>
              </div>

              <div className="ops-step-row">
                <div className="ops-num">02</div>
                <div>
                  <h3 className="ops-title">
                    Search actionable counterfactuals with DiCE
                  </h3>
                  <p className="ops-desc">
                    Immutable demographics stay locked while DiCE varies only
                    Complain, CashbackAmount, and DaySinceLastOrder toward class
                    0.
                  </p>
                </div>
              </div>

              <div className="ops-step-row">
                <div className="ops-num">03</div>
                <div>
                  <h3 className="ops-title">
                    Serve deterministic fallback when DiCE is constrained
                  </h3>
                  <p className="ops-desc">
                    If random counterfactual sampling finds no valid flip within
                    permitted bounds, the backend evaluates ranked what-if
                    interventions so the UI always returns concrete options.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="api-panel-outer">
            <div className="api-panel-inner">
              <div className="api-panel-top">
                <div>
                  <div className="proof-title">FastAPI counterfactual service</div>
                  <div className="ledger-cell-muted mono">{API_BASE}</div>
                </div>
                <span className="quiet-meta mono">{apiStatusText}</span>
              </div>

              <div className="api-endpoint-list">
                <div className="api-endpoint-row">
                  <span className="mono">GET /customers?limit=20</span>
                  <span className="ledger-cell-muted">High-risk queue</span>
                </div>
                <div className="api-endpoint-row">
                  <span className="mono">POST /predict</span>
                  <span className="ledger-cell-muted">Live probability</span>
                </div>
                <div className="api-endpoint-row">
                  <span className="mono">POST /counterfactuals</span>
                  <span className="ledger-cell-muted">Minimum action plans</span>
                </div>
              </div>

              <pre className="api-code-box">
                {healthState === "offline"
                  ? JSON.stringify(
                      {
                        status: "offline",
                        api_base: API_BASE,
                        reason: errorDetail || "Backend unreachable",
                        fallback_behavior:
                          "Landing metrics remain available. Start uvicorn on port 8000 for live predictions.",
                        checked_at: checkedAt || "pending",
                      },
                      null,
                      2
                    )
                  : JSON.stringify(
                      {
                        ...(health || { status: "checking" }),
                        checked_at: checkedAt || "pending",
                      },
                      null,
                      2
                    )}
              </pre>

              <div className="api-panel-actions">
                <button
                  type="button"
                  className="btn-primary"
                  onClick={checkApiHealth}
                  disabled={healthState === "checking"}
                >
                  {healthState === "checking"
                    ? "Inspecting counterfactual API..."
                    : "Inspect counterfactual API"}
                </button>
                <Link href="/simulator" className="btn-ghost">
                  Open live churn simulator
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Walkthrough request section */}
      <section className="walkthrough-section reveal" id="walkthrough">
        <div className="operations-grid">
          <div>
            <p className="eyebrow-label">Team onboarding</p>
            <h2 className="section-heading">Schedule a walkthrough</h2>
            <p className="section-sub walkthrough-lead">
              Walk through how Causal Churn Lab maps your store orders, support
              tickets, and cashback history to minimum counterfactual
              retention actions.
            </p>
            <div className="ops-steps">
              <div className="ops-step-row">
                <div className="ops-num">01</div>
                <div>
                  <h3 className="ops-title">Evaluate on your own schema</h3>
                  <p className="ops-desc">
                    Check how Complain, CashbackAmount, and DaySinceLastOrder
                    map to your existing customer records.
                  </p>
                </div>
              </div>
              <div className="ops-step-row">
                <div className="ops-num">02</div>
                <div>
                  <h3 className="ops-title">Review counterfactual accuracy</h3>
                  <p className="ops-desc">
                    Compare raw churn probability against DiCE intervention
                    options on high-risk shopper cohorts.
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
