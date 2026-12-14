import Link from "next/link";

const privacyTitle = "Privacy policy";
const privacyDescription =
  "Details on how Causal Churn Lab collects, processes, retains, and protects walkthrough inquiries, simulator telemetry, and merchant data.";

export const metadata = {
  title: privacyTitle,
  description: privacyDescription,
  alternates: {
    canonical: "/privacy",
  },
  openGraph: {
    type: "website",
    url: "/privacy",
    title: `${privacyTitle} | Causal Churn Lab`,
    description: privacyDescription,
  },
};

export default function PrivacyPage() {
  return (
    <main className="main-content">
      <div className="workspace-header">
        <div>
          <p className="eyebrow-label">Legal and data practices</p>
          <h1 className="workspace-title">Privacy policy</h1>
          <p className="workspace-sub">
            Last updated December 14, 2026. Plain explanation of what Causal
            Churn Lab collects and how retention telemetry is handled.
          </p>
        </div>
        <Link href="/" className="btn-secondary">
          Return to overview
        </Link>
      </div>

      <article className="privacy-article">
        <section className="privacy-section">
          <div className="privacy-num mono">01</div>
          <div className="privacy-body">
            <h2 className="privacy-heading">
              Information collected via demo requests and simulator telemetry
            </h2>
            <p className="privacy-copy">
              When you submit a walkthrough request, we collect the contact
              details you provide in the form: your full name, work email
              address, company name, and phone number.
            </p>
            <p className="privacy-copy">
              When you test the live churn simulator or demo storefront, the
              application processes order and customer telemetry attributes
              including Complain, CashbackAmount, DaySinceLastOrder, Tenure,
              SatisfactionScore, WarehouseToHome, PreferedOrderCat,
              MaritalStatus, and sample customer identifiers.
            </p>
          </div>
        </section>

        <section className="privacy-section">
          <div className="privacy-num mono">02</div>
          <div className="privacy-body">
            <h2 className="privacy-heading">How data is used</h2>
            <p className="privacy-copy">
              Walkthrough contact details are used solely to schedule and
              conduct product demonstrations requested by your team.
            </p>
            <p className="privacy-copy">
              Simulator and storefront attributes are sent to the FastAPI
              inference service to compute churn probability scores via the
              XGBoost pipeline and generate counterfactual retention options via
              DiCE. We do not use submitted contact details or interactive
              simulation inputs for advertising or automated profiling outside
              your session.
            </p>
          </div>
        </section>

        <section className="privacy-section">
          <div className="privacy-num mono">03</div>
          <div className="privacy-body">
            <h2 className="privacy-heading">Data retention and storage</h2>
            <p className="privacy-copy">
              During simulator and storefront evaluation, feature payloads are
              processed in memory by the local FastAPI service and are not
              written to external analytics warehouses.
            </p>
            <p className="privacy-copy">
              Walkthrough inquiry records are retained only for the duration of
              active walkthrough coordination and follow-up. If the backend
              demo-requests endpoint is offline during local evaluation,
              confirmation state stays only in your current browser session and
              is cleared on reload or reset. Records are deleted promptly upon
              request.
            </p>
          </div>
        </section>

        <section className="privacy-section">
          <div className="privacy-num mono">04</div>
          <div className="privacy-body">
            <h2 className="privacy-heading">
              Third-party sharing and security
            </h2>
            <p className="privacy-copy">
              Causal Churn Lab does not sell, rent, or trade merchant contact
              records or customer telemetry to third parties. Access to demo
              inquiry data is restricted to team members responsible for
              preparing and delivering the requested walkthrough.
            </p>
            <p className="privacy-copy">
              Operational safeguards include strict input schema validation on
              API payloads, scoped CORS controls for local deployments, and
              minimized field collection limited to what is required to run
              predictions and reply to inquiries.
            </p>
          </div>
        </section>

        <section className="privacy-section">
          <div className="privacy-num mono">05</div>
          <div className="privacy-body">
            <h2 className="privacy-heading">
              Contact and data deletion requests
            </h2>
            <p className="privacy-copy">
              To request access to, correction of, or deletion of your
              walkthrough contact information, write to{" "}
              <a
                href="mailto:privacy@causalchurnlab.in"
                className="inline-link mono"
              >
                privacy@causalchurnlab.in
              </a>
              .
            </p>
            <p className="privacy-copy">
              We acknowledge deletion and privacy requests within 2 business
              days and complete verified removal within 7 business days.
            </p>
          </div>
        </section>
      </article>
    </main>
  );
}
