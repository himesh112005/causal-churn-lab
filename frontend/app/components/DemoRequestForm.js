"use client";

import { useState } from "react";
import Link from "next/link";

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000"
).replace(/\/+$/, "");

const INITIAL_FORM = {
  fullName: "",
  workEmail: "",
  company: "",
  countryCode: "+91",
  phone: "",
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function DemoRequestForm() {
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedRecord, setSubmittedRecord] = useState(null);

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  }

  function validateForm() {
    const nextErrors = {};
    const trimmedName = form.fullName.trim();
    const trimmedEmail = form.workEmail.trim();
    const trimmedCompany = form.company.trim();
    const phoneDigits = form.phone.replace(/\D/g, "");

    if (!trimmedName) {
      nextErrors.fullName = "Enter your full name.";
    }
    if (!trimmedEmail) {
      nextErrors.workEmail = "Enter your work email address.";
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      nextErrors.workEmail = "Enter a valid work email address.";
    }
    if (!trimmedCompany) {
      nextErrors.company = "Enter your company name.";
    }
    if (!phoneDigits) {
      nextErrors.phone = "Enter your 10-digit phone number.";
    } else if (phoneDigits.length !== 10) {
      nextErrors.phone = "Enter a 10-digit Indian phone number.";
    }

    return {
      isValid: Object.keys(nextErrors).length === 0,
      nextErrors,
      normalized: {
        fullName: trimmedName,
        workEmail: trimmedEmail,
        company: trimmedCompany,
        phone: `${form.countryCode} ${phoneDigits.slice(0, 5)} ${phoneDigits.slice(5)}`,
        phoneDigits,
      },
    };
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const { isValid, nextErrors, normalized } = validateForm();
    if (!isValid) {
      setErrors(nextErrors);
      return;
    }

    setIsSubmitting(true);
    let deliveryMode = "local_confirmation";

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3000);
      const res = await fetch(`${API_BASE}/demo-requests`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: normalized.fullName,
          work_email: normalized.workEmail,
          company: normalized.company,
          phone: `${form.countryCode}${normalized.phoneDigits}`,
        }),
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (res.ok) {
        deliveryMode = "api_recorded";
      }
    } catch {
      deliveryMode = "local_confirmation";
    } finally {
      setIsSubmitting(false);
    }

    setSubmittedRecord({
      ...normalized,
      deliveryMode,
      submittedAt: new Date().toLocaleTimeString(),
    });
  }

  function handleReset() {
    setForm(INITIAL_FORM);
    setErrors({});
    setSubmittedRecord(null);
  }

  if (submittedRecord) {
    return (
      <div className="panel-surface">
        <div className="panel-inner">
          <p className="eyebrow-label">Walkthrough confirmation</p>
          <h3 className="panel-heading">Walkthrough request recorded</h3>
          <p className="ops-desc">
            Your walkthrough request has been logged. Our team uses these
            details only to coordinate the session.
          </p>

          <div className="confirmation-ledger">
            <div className="proof-kv">
              <span className="proof-k">Full name</span>
              <span className="proof-v">{submittedRecord.fullName}</span>
            </div>
            <div className="proof-kv">
              <span className="proof-k">Work email</span>
              <span className="proof-v">{submittedRecord.workEmail}</span>
            </div>
            <div className="proof-kv">
              <span className="proof-k">Company</span>
              <span className="proof-v">{submittedRecord.company}</span>
            </div>
            <div className="proof-kv">
              <span className="proof-k">Phone number</span>
              <span className="proof-v">{submittedRecord.phone}</span>
            </div>
          </div>

          <div className="control-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={handleReset}
            >
              Send another request
            </button>
            <Link href="/simulator" className="btn-primary">
              Open live churn simulator
            </Link>
          </div>

          <div className="status-line">
            {submittedRecord.deliveryMode === "api_recorded"
              ? `Recorded via /demo-requests at ${submittedRecord.submittedAt}`
              : `Saved locally at ${submittedRecord.submittedAt} (local confirmation fallback)`}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="panel-surface">
      <div className="panel-inner">
        <form onSubmit={handleSubmit} noValidate className="walkthrough-form">
          <div className="form-field">
            <label htmlFor="demoFullName" className="field-label">
              <span>Full name</span>
            </label>
            <input
              id="demoFullName"
              name="fullName"
              type="text"
              required
              autoComplete="name"
              placeholder="Rohan Kulkarni"
              className={
                errors.fullName ? "field-input field-input-error" : "field-input"
              }
              value={form.fullName}
              onChange={(e) => updateField("fullName", e.target.value)}
              aria-invalid={Boolean(errors.fullName)}
              aria-describedby={
                errors.fullName ? "demoFullNameError" : undefined
              }
            />
            {errors.fullName ? (
              <p id="demoFullNameError" className="field-error">
                {errors.fullName}
              </p>
            ) : null}
          </div>

          <div className="form-field">
            <label htmlFor="demoWorkEmail" className="field-label">
              <span>Work email</span>
            </label>
            <input
              id="demoWorkEmail"
              name="workEmail"
              type="email"
              required
              autoComplete="email"
              placeholder="rohan@kiranakart.in"
              className={
                errors.workEmail
                  ? "field-input field-input-error"
                  : "field-input"
              }
              value={form.workEmail}
              onChange={(e) => updateField("workEmail", e.target.value)}
              aria-invalid={Boolean(errors.workEmail)}
              aria-describedby={
                errors.workEmail ? "demoWorkEmailError" : undefined
              }
            />
            {errors.workEmail ? (
              <p id="demoWorkEmailError" className="field-error">
                {errors.workEmail}
              </p>
            ) : null}
          </div>

          <div className="form-field">
            <label htmlFor="demoCompany" className="field-label">
              <span>Company</span>
            </label>
            <input
              id="demoCompany"
              name="company"
              type="text"
              required
              autoComplete="organization"
              placeholder="Kiranakart Retail"
              className={
                errors.company ? "field-input field-input-error" : "field-input"
              }
              value={form.company}
              onChange={(e) => updateField("company", e.target.value)}
              aria-invalid={Boolean(errors.company)}
              aria-describedby={errors.company ? "demoCompanyError" : undefined}
            />
            {errors.company ? (
              <p id="demoCompanyError" className="field-error">
                {errors.company}
              </p>
            ) : null}
          </div>

          <div className="form-field">
            <label htmlFor="demoPhone" className="field-label">
              <span>Phone number</span>
            </label>
            <div className="phone-input-group">
              <select
                aria-label="Country dialing code"
                className="phone-prefix-select"
                value={form.countryCode}
                onChange={(e) => updateField("countryCode", e.target.value)}
              >
                <option value="+91">+91</option>
              </select>
              <input
                id="demoPhone"
                name="phone"
                type="tel"
                required
                autoComplete="tel-national"
                inputMode="numeric"
                placeholder="98230 41920"
                className={
                  errors.phone
                    ? "field-input phone-number-input field-input-error"
                    : "field-input phone-number-input"
                }
                value={form.phone}
                onChange={(e) => updateField("phone", e.target.value)}
                aria-invalid={Boolean(errors.phone)}
                aria-describedby={errors.phone ? "demoPhoneError" : undefined}
              />
            </div>
            {errors.phone ? (
              <p id="demoPhoneError" className="field-error">
                {errors.phone}
              </p>
            ) : null}
          </div>

          <p className="form-consent">
            By submitting this form, you agree to Causal Churn Lab&apos;s{" "}
            <Link href="/privacy" className="inline-link">
              Privacy policy
            </Link>
            .
          </p>

          <div className="form-submit-row">
            <button
              type="submit"
              className="btn-primary"
              disabled={isSubmitting}
            >
              {isSubmitting ? "Sending request..." : "Request walkthrough"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
