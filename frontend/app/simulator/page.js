"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000"
).replace(/\/+$/, "");

const DEFAULT_CUSTOMER = {
  Complain: 1,
  CashbackAmount: 150,
  DaySinceLastOrder: 12,
  Tenure: 6,
  SatisfactionScore: 2,
  WarehouseToHome: 15,
  PreferedOrderCat: 0,
  MaritalStatus: 1,
};

function formatCashbackLabel(val) {
  return Number(val).toFixed(2).replace(/\.00$/, "");
}

function getRiskBadgeClass(level) {
  if (level === "High" || level === "Error") return "risk-badge risk-badge-high";
  if (level === "Medium") return "risk-badge risk-badge-medium";
  if (level === "Low") return "risk-badge risk-badge-low";
  return "risk-badge";
}

export default function SimulatorPage() {
  const [customers, setCustomers] = useState([]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [baseCustomer, setBaseCustomer] = useState(DEFAULT_CUSTOMER);

  const [complain, setComplain] = useState(DEFAULT_CUSTOMER.Complain);
  const [cashback, setCashback] = useState(DEFAULT_CUSTOMER.CashbackAmount);
  const [daysSinceOrder, setDaysSinceOrder] = useState(
    DEFAULT_CUSTOMER.DaySinceLastOrder
  );

  const [probDisplay, setProbDisplay] = useState("--%");
  const [riskLevel, setRiskLevel] = useState("--");
  const [isPredicting, setIsPredicting] = useState(false);

  const [cfOptions, setCfOptions] = useState([]);
  const [cfMessage, setCfMessage] = useState(
    'Click "Generate retention options" to compute counterfactual interventions.'
  );
  const [cfError, setCfError] = useState(false);
  const [isGeneratingCf, setIsGeneratingCf] = useState(false);

  const [statusText, setStatusText] = useState(`Connecting to ${API_BASE} ...`);

  const predictTimerRef = useRef(null);
  const predictControllerRef = useRef(null);
  const predictSeqRef = useRef(0);

  const runPredict = useCallback(async (payload) => {
    clearTimeout(predictTimerRef.current);
    if (predictControllerRef.current) {
      predictControllerRef.current.abort();
    }
    const controller = new AbortController();
    predictControllerRef.current = controller;
    const seq = ++predictSeqRef.current;

    setIsPredicting(true);

    try {
      const res = await fetch(`${API_BASE}/predict`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (seq !== predictSeqRef.current) return;

      const pct = (Number(data.churn_probability) * 100).toFixed(1);
      setProbDisplay(`${pct}%`);
      setRiskLevel(data.risk_level);
      setStatusText(
        `Predicted via /predict (${data.risk_level} risk) at ${new Date().toLocaleTimeString()}`
      );
    } catch (err) {
      if (err.name === "AbortError" || seq !== predictSeqRef.current) return;
      setProbDisplay("--%");
      setRiskLevel("Error");
      setStatusText(`Predict failed: ${err.message}`);
    } finally {
      if (seq === predictSeqRef.current) {
        setIsPredicting(false);
      }
    }
  }, []);

  const schedulePredict = useCallback(
    (payload) => {
      clearTimeout(predictTimerRef.current);
      predictTimerRef.current = setTimeout(() => {
        runPredict(payload);
      }, 120);
    },
    [runPredict]
  );

  const buildPayload = useCallback(
    (overrides = {}) => ({
      ...baseCustomer,
      Complain: Number(overrides.Complain ?? complain),
      CashbackAmount: Number(overrides.CashbackAmount ?? cashback),
      DaySinceLastOrder: Number(overrides.DaySinceLastOrder ?? daysSinceOrder),
    }),
    [baseCustomer, complain, cashback, daysSinceOrder]
  );

  const applyCustomer = useCallback(
    (c, idx) => {
      const normalized = {
        Complain: Number(c.Complain ?? 1),
        CashbackAmount: Number(c.CashbackAmount ?? 150),
        DaySinceLastOrder: Number(c.DaySinceLastOrder ?? 10),
        Tenure: Number(c.Tenure ?? 6),
        SatisfactionScore: Number(c.SatisfactionScore ?? 2),
        WarehouseToHome: Number(c.WarehouseToHome ?? 15),
        PreferedOrderCat: Number(c.PreferedOrderCat ?? 0),
        MaritalStatus: Number(c.MaritalStatus ?? 1),
      };
      const clampedCashback = Math.min(400, Math.max(0, normalized.CashbackAmount));
      const clampedDays = Math.min(30, Math.max(0, normalized.DaySinceLastOrder));

      setSelectedIdx(idx);
      setBaseCustomer(normalized);
      setComplain(normalized.Complain);
      setCashback(clampedCashback);
      setDaysSinceOrder(clampedDays);

      runPredict({
        ...normalized,
        Complain: normalized.Complain,
        CashbackAmount: clampedCashback,
        DaySinceLastOrder: clampedDays,
      });
    },
    [runPredict]
  );

  useEffect(() => {
    let active = true;

    async function loadCustomers() {
      try {
        const res = await fetch(`${API_BASE}/customers?limit=20`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (!active) return;

        setCustomers(data);
        if (data.length > 0) {
          applyCustomer(data[0], 0);
        }
        setStatusText(`Connected (${data.length} high-risk customers loaded)`);
      } catch (err) {
        if (!active) return;
        setStatusText(`Backend offline or unreachable: ${err.message}`);
      }
    }

    loadCustomers();

    return () => {
      active = false;
      clearTimeout(predictTimerRef.current);
      if (predictControllerRef.current) {
        predictControllerRef.current.abort();
      }
    };
  }, [applyCustomer]);

  function handleCustomerChange(e) {
    const idx = Number(e.target.value);
    if (customers[idx]) {
      applyCustomer(customers[idx], idx);
    }
  }

  function handleComplainChange(e) {
    const nextVal = Number(e.target.value);
    setComplain(nextVal);
    runPredict(buildPayload({ Complain: nextVal }));
  }

  function handleCashbackChange(e) {
    const nextVal = Number(e.target.value);
    setCashback(nextVal);
    schedulePredict(buildPayload({ CashbackAmount: nextVal }));
  }

  function handleDaysChange(e) {
    const nextVal = Number(e.target.value);
    setDaysSinceOrder(nextVal);
    schedulePredict(buildPayload({ DaySinceLastOrder: nextVal }));
  }

  async function handleCounterfactuals() {
    setIsGeneratingCf(true);
    setCfError(false);
    setCfOptions([]);
    setCfMessage("Generating counterfactual recommendations...");

    try {
      const res = await fetch(`${API_BASE}/counterfactuals`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer: buildPayload(),
          total_cfs: 3,
          desired_class: 0,
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (!data.options || data.options.length === 0) {
        setCfMessage("No counterfactual options returned.");
        return;
      }
      setCfOptions(data.options);
      setCfMessage("");
      setStatusText(
        `Retention options updated at ${new Date().toLocaleTimeString()}`
      );
    } catch (err) {
      setCfError(true);
      setCfMessage(`Error: ${err.message}`);
      setStatusText(`Counterfactual failed: ${err.message}`);
    } finally {
      setIsGeneratingCf(false);
    }
  }

  return (
    <main className="main-content">
      <div className="workspace-header">
        <div>
          <span className="eyebrow-tag">Live counterfactual simulator</span>
          <h1 className="workspace-title">
            Customer churn what-if simulator
          </h1>
          <p className="workspace-sub">
            Adjust Complain, CashbackAmount, and DaySinceLastOrder to observe
            live churn risk and counterfactual plans.
          </p>
        </div>
        <Link href="/shop" className="btn-secondary">
          Test demo storefront
        </Link>
      </div>

      <div className="workspace-grid">
        <section className="panel-surface">
          <div className="panel-inner">
            <h2 className="panel-heading">1. Select customer and levers</h2>

            <label htmlFor="customerSelect" className="field-label">
              <span>High-risk customer sample</span>
            </label>
            <select
              id="customerSelect"
              className="field-select"
              value={selectedIdx}
              onChange={handleCustomerChange}
            >
              {customers.map((c, idx) => {
                const id = c.Customer_Id ?? idx + 1;
                const p =
                  c.Churn_Prob !== undefined
                    ? ` (${(Number(c.Churn_Prob) * 100).toFixed(1)}%)`
                    : "";
                return (
                  <option key={id} value={idx}>
                    {`Customer #${id}${p}`}
                  </option>
                );
              })}
            </select>

            <label htmlFor="complainInput" className="field-label">
              <span>Complain (0 = No, 1 = Yes)</span>
            </label>
            <select
              id="complainInput"
              className="field-select"
              value={String(complain)}
              onChange={handleComplainChange}
            >
              <option value="0">0 - No complaint</option>
              <option value="1">1 - Has complaint</option>
            </select>

            <label htmlFor="cashbackInput" className="field-label">
              <span>CashbackAmount</span>
              <span className="field-value">
                {formatCashbackLabel(cashback)}
              </span>
            </label>
            <input
              id="cashbackInput"
              className="field-range"
              type="range"
              min="0"
              max="400"
              step="0.01"
              value={cashback}
              onChange={handleCashbackChange}
            />

            <label htmlFor="daysInput" className="field-label">
              <span>DaySinceLastOrder</span>
              <span className="field-value">{daysSinceOrder}</span>
            </label>
            <input
              id="daysInput"
              className="field-range"
              type="range"
              min="0"
              max="30"
              step="1"
              value={daysSinceOrder}
              onChange={handleDaysChange}
            />

            <div className="control-actions">
              <button
                type="button"
                className="btn-primary"
                onClick={() => runPredict(buildPayload())}
              >
                {isPredicting ? "Predicting..." : "Predict churn probability"}
              </button>
              <button
                type="button"
                className="btn-secondary"
                disabled={isGeneratingCf}
                onClick={handleCounterfactuals}
              >
                {isGeneratingCf
                  ? "Generating..."
                  : "Generate retention options"}
              </button>
            </div>

            <div className="status-line">{statusText}</div>
          </div>
        </section>

        <section className="panel-surface">
          <div className="panel-inner">
            <h2 className="panel-heading">
              2. Live risk and counterfactual plans
            </h2>

            <div className="prob-panel">
              <div className="prob-caption">Predicted churn probability</div>
              <div className="prob-readout">
                <span className="prob-number">{probDisplay}</span>
                <span className={getRiskBadgeClass(riskLevel)}>{riskLevel}</span>
              </div>
            </div>

            <div className="section-title">Recommended action plans</div>
            <div className="cf-list">
              {cfOptions.length > 0 ? (
                cfOptions.map((o, i) => (
                  <div className="cf-item" key={`${o.source}-${i}`}>
                    <div>
                      <strong>Option {i + 1}</strong> ({o.source}), New risk:{" "}
                      <strong className="mono">
                        {(Number(o.New_Churn_Prob) * 100).toFixed(1)}%
                      </strong>{" "}
                      (Reduction:{" "}
                      <span className="mono">
                        {(Number(o.Risk_Reduction) * 100).toFixed(1)}%
                      </span>
                      )
                    </div>
                    <div className="cf-item-meta">
                      Complain: {o.Complain} | Cashback: {o.CashbackAmount} |
                      Days since order: {o.DaySinceLastOrder}
                    </div>
                  </div>
                ))
              ) : (
                <div className={cfError ? "error-note" : "empty-note"}>
                  {cfMessage}
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
