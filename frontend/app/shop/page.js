"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000"
).replace(/\/+$/, "");

const CATALOG_ITEMS = [
  {
    sku: "ORD-402",
    name: "Everyday linen overshirt",
    category: "Apparel",
    price: 84,
    cashbackBoost: 25,
  },
  {
    sku: "ORD-419",
    name: "Ceramic pour-over kettle",
    category: "Homeware",
    price: 112,
    cashbackBoost: 45,
  },
  {
    sku: "ORD-431",
    name: "Canvas commuter pack",
    category: "Accessories",
    price: 96,
    cashbackBoost: 35,
  },
];

const FALLBACK_SHOPPER = {
  Customer_Id: 2244,
  Complain: 1,
  CashbackAmount: 145.9,
  DaySinceLastOrder: 1.0,
  Tenure: 1.0,
  SatisfactionScore: 3,
  WarehouseToHome: 9.0,
  PreferedOrderCat: 4,
  MaritalStatus: 2,
};

function getRiskBadgeClass(level) {
  if (level === "High") return "risk-badge risk-badge-high";
  if (level === "Medium") return "risk-badge risk-badge-medium";
  if (level === "Low") return "risk-badge risk-badge-low";
  return "risk-badge";
}

export default function ShopDemoPage() {
  const [shoppers, setShoppers] = useState([FALLBACK_SHOPPER]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [complain, setComplain] = useState(FALLBACK_SHOPPER.Complain);
  const [cashback, setCashback] = useState(FALLBACK_SHOPPER.CashbackAmount);
  const [daysSinceOrder, setDaysSinceOrder] = useState(
    FALLBACK_SHOPPER.DaySinceLastOrder
  );

  const [churnProb, setChurnProb] = useState(null);
  const [riskLevel, setRiskLevel] = useState("--");
  const [apiOnline, setApiOnline] = useState(true);
  const [planOptions, setPlanOptions] = useState([]);
  const [statusMessage, setStatusMessage] = useState(
    "Loading storefront telemetry..."
  );

  const activeShopper = shoppers[selectedIdx] || FALLBACK_SHOPPER;

  const evaluateShopper = useCallback(async (payload) => {
    try {
      const res = await fetch(`${API_BASE}/predict`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setApiOnline(true);
      setChurnProb(Number(data.churn_probability));
      setRiskLevel(data.risk_level);
      setStatusMessage(
        `Storefront event scored at ${new Date().toLocaleTimeString()}`
      );
    } catch (err) {
      setApiOnline(false);
      setChurnProb(null);
      setRiskLevel("Offline");
      setStatusMessage(
        `Backend unreachable (${err.message}). Start uvicorn on port 8000 for live scoring.`
      );
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function initStorefront() {
      try {
        const res = await fetch(`${API_BASE}/customers?limit=10`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (!active || !data.length) return;
        setShoppers(data);
        const first = data[0];
        setSelectedIdx(0);
        setComplain(Number(first.Complain ?? 1));
        setCashback(Number(first.CashbackAmount ?? 150));
        setDaysSinceOrder(Number(first.DaySinceLastOrder ?? 1));
        evaluateShopper({
          Complain: Number(first.Complain ?? 1),
          CashbackAmount: Number(first.CashbackAmount ?? 150),
          DaySinceLastOrder: Number(first.DaySinceLastOrder ?? 1),
          Tenure: Number(first.Tenure ?? 1),
          SatisfactionScore: Number(first.SatisfactionScore ?? 3),
          WarehouseToHome: Number(first.WarehouseToHome ?? 9),
          PreferedOrderCat: Number(first.PreferedOrderCat ?? 4),
          MaritalStatus: Number(first.MaritalStatus ?? 2),
        });
      } catch {
        if (!active) return;
        setApiOnline(false);
        setRiskLevel("Offline");
        setStatusMessage(
          "Running with fallback profile Customer #2244 (backend offline)."
        );
      }
    }

    initStorefront();
    return () => {
      active = false;
    };
  }, [evaluateShopper]);

  function buildPayload(overrides = {}) {
    return {
      Complain: Number(overrides.Complain ?? complain),
      CashbackAmount: Number(overrides.CashbackAmount ?? cashback),
      DaySinceLastOrder: Number(overrides.DaySinceLastOrder ?? daysSinceOrder),
      Tenure: Number(activeShopper.Tenure ?? 1),
      SatisfactionScore: Number(activeShopper.SatisfactionScore ?? 3),
      WarehouseToHome: Number(activeShopper.WarehouseToHome ?? 9),
      PreferedOrderCat: Number(activeShopper.PreferedOrderCat ?? 4),
      MaritalStatus: Number(activeShopper.MaritalStatus ?? 2),
    };
  }

  function handleSelectShopper(e) {
    const idx = Number(e.target.value);
    const chosen = shoppers[idx] || FALLBACK_SHOPPER;
    setSelectedIdx(idx);
    const nextComp = Number(chosen.Complain ?? 1);
    const nextCb = Number(chosen.CashbackAmount ?? 150);
    const nextDays = Number(chosen.DaySinceLastOrder ?? 1);
    setComplain(nextComp);
    setCashback(nextCb);
    setDaysSinceOrder(nextDays);
    setPlanOptions([]);
    evaluateShopper({
      Complain: nextComp,
      CashbackAmount: nextCb,
      DaySinceLastOrder: nextDays,
      Tenure: Number(chosen.Tenure ?? 1),
      SatisfactionScore: Number(chosen.SatisfactionScore ?? 3),
      WarehouseToHome: Number(chosen.WarehouseToHome ?? 9),
      PreferedOrderCat: Number(chosen.PreferedOrderCat ?? 4),
      MaritalStatus: Number(chosen.MaritalStatus ?? 2),
    });
  }

  function handleResolveComplaint() {
    setComplain(0);
    evaluateShopper(buildPayload({ Complain: 0 }));
  }

  function handleRaiseComplaint() {
    setComplain(1);
    evaluateShopper(buildPayload({ Complain: 1 }));
  }

  function handleAddToOrder(boost) {
    const nextCb = Number((Number(cashback) + boost).toFixed(2));
    setCashback(nextCb);
    setDaysSinceOrder(0);
    evaluateShopper(
      buildPayload({ CashbackAmount: nextCb, DaySinceLastOrder: 0 })
    );
  }

  async function handleRequestRetentionPlan() {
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
      setPlanOptions(data.options || []);
      setStatusMessage(
        `Counterfactual interventions computed at ${new Date().toLocaleTimeString()}`
      );
    } catch (err) {
      setStatusMessage(`Counterfactual request failed: ${err.message}`);
    }
  }

  return (
    <main className="main-content">
      <div className="workspace-header">
        <div>
          <p className="eyebrow-label">Demo storefront integration</p>
          <h1 className="workspace-title">
            E-commerce checkout and support retention preview
          </h1>
          <p className="workspace-sub">
            Simulate shopper actions in a storefront and inspect how Causal
            Churn Lab scores churn risk in real time.
          </p>
        </div>
        <Link href="/simulator" className="btn-primary">
          Open live churn simulator
        </Link>
      </div>

      <div className="workspace-grid">
        <section className="panel-surface">
          <div className="panel-inner">
            <h2 className="panel-heading">1. Active shopper session</h2>

            <label htmlFor="shopperSelect" className="field-label">
              <span>Signed-in shopper profile</span>
            </label>
            <select
              id="shopperSelect"
              className="field-select"
              value={selectedIdx}
              onChange={handleSelectShopper}
            >
              {shoppers.map((s, idx) => (
                <option key={s.Customer_Id ?? idx} value={idx}>
                  {`Customer #${s.Customer_Id ?? idx + 1} (Tenure ${s.Tenure})`}
                </option>
              ))}
            </select>

            <div className="control-actions">
              {complain === 1 ? (
                <button
                  type="button"
                  className="btn-primary"
                  onClick={handleResolveComplaint}
                >
                  Resolve open complaint (Complain = 0)
                </button>
              ) : (
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={handleRaiseComplaint}
                >
                  Log support complaint (Complain = 1)
                </button>
              )}
            </div>

            <div className="field-label">
              <span>Storefront catalog actions</span>
              <span className="field-value">
                Cashback: {Number(cashback).toFixed(2)} | Days: {daysSinceOrder}
              </span>
            </div>

            <div className="shop-catalog">
              {CATALOG_ITEMS.map((item) => (
                <div key={item.sku} className="shop-item-row">
                  <div>
                    <p className="shop-item-name">{item.name}</p>
                    <p className="shop-item-meta">
                      {item.category}, ${item.price} (+{item.cashbackBoost}{" "}
                      cashback credit)
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => handleAddToOrder(item.cashbackBoost)}
                  >
                    Simulate reorder
                  </button>
                </div>
              ))}
            </div>

            <div className="status-line">{statusMessage}</div>
          </div>
        </section>

        <section className="panel-surface">
          <div className="panel-inner">
            <h2 className="panel-heading">2. Live retention telemetry</h2>

            <div className="prob-panel">
              <div className="prob-caption">Storefront session churn risk</div>
              <div className="prob-readout">
                <span className="prob-number">
                  {churnProb !== null ? `${(churnProb * 100).toFixed(1)}%` : "--%"}
                </span>
                {apiOnline ? (
                  <span className={getRiskBadgeClass(riskLevel)}>
                    {riskLevel}
                  </span>
                ) : (
                  <span className="quiet-meta mono">Backend offline</span>
                )}
              </div>
            </div>

            <div className="control-actions">
              <button
                type="button"
                className="btn-primary"
                disabled={!apiOnline}
                onClick={handleRequestRetentionPlan}
              >
                Inspect counterfactual interventions
              </button>
            </div>

            <div className="cf-list" style={{ marginTop: "16px" }}>
              {planOptions.length > 0 ? (
                planOptions.map((o, idx) => (
                  <div className="cf-item" key={`${o.source}-${idx}`}>
                    <div>
                      <strong>Plan {idx + 1}</strong> ({o.source}), New risk:{" "}
                      <strong className="mono">
                        {(Number(o.New_Churn_Prob) * 100).toFixed(1)}%
                      </strong>
                    </div>
                    <div className="cf-item-meta">
                      Complain: {o.Complain} | Cashback: {o.CashbackAmount} |
                      Days since order: {o.DaySinceLastOrder}
                    </div>
                  </div>
                ))
              ) : (
                <div className="empty-note">
                  Trigger a support resolution or reorder event, then inspect
                  the minimum counterfactual interventions for this shopper.
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
