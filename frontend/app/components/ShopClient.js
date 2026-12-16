"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000"
).replace(/\/+$/, "");

const CATALOG_ITEMS = [
  {
    sku: "ORD-402",
    name: "Everyday cotton tee",
    category: "Apparel",
    price: 890,
    cashback: 40,
  },
  {
    sku: "ORD-419",
    name: "Stoneware filter carafe",
    category: "Homeware",
    price: 1650,
    cashback: 75,
  },
  {
    sku: "ORD-431",
    name: "Waxed canvas tote",
    category: "Accessories",
    price: 2490,
    cashback: 120,
  },
  {
    sku: "ORD-448",
    name: "Merino travel overshirt",
    category: "Apparel",
    price: 4200,
    cashback: 180,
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

function publishLiveMetrics(metrics) {
  if (typeof window === "undefined") return;
  window.__cclLiveMetrics = metrics;
  window.dispatchEvent(new CustomEvent("ccl:metrics", { detail: metrics }));
}

function getRiskBadgeClass(level) {
  if (level === "High") return "risk-badge risk-badge-high";
  if (level === "Medium") return "risk-badge risk-badge-medium";
  if (level === "Low") return "risk-badge risk-badge-low";
  return "risk-badge";
}

function describeIntervention(option, currentState) {
  const parts = [];
  if (Number(option.Complain) !== Number(currentState.Complain)) {
    parts.push(
      Number(option.Complain) === 0
        ? "Resolve open complaint (Complain = 0)"
        : "Set Complain = 1"
    );
  }
  if (
    Math.abs(
      Number(option.CashbackAmount) - Number(currentState.CashbackAmount)
    ) >= 0.01
  ) {
    parts.push(
      `Set CashbackAmount to ₹${Number(option.CashbackAmount).toFixed(2)}`
    );
  }
  if (
    Math.abs(
      Number(option.DaySinceLastOrder) - Number(currentState.DaySinceLastOrder)
    ) >= 0.1
  ) {
    parts.push(
      `Target DaySinceLastOrder at ${Number(option.DaySinceLastOrder).toFixed(1)} days`
    );
  }
  return parts.length > 0 ? parts.join(", ") : `Apply plan (${option.source})`;
}

export default function ShopDemoPage() {
  const [shoppers, setShoppers] = useState([FALLBACK_SHOPPER]);
  const [selectedIdx, setSelectedIdx] = useState(0);

  const [complain, setComplain] = useState(FALLBACK_SHOPPER.Complain);
  const [cashback, setCashback] = useState(FALLBACK_SHOPPER.CashbackAmount);
  const [daysSinceOrder, setDaysSinceOrder] = useState(
    FALLBACK_SHOPPER.DaySinceLastOrder
  );
  const [complaintNote, setComplaintNote] = useState("");

  const [cart, setCart] = useState([{ ...CATALOG_ITEMS[0], quantity: 1 }]);
  const [activityLog, setActivityLog] = useState([]);

  const [churnProb, setChurnProb] = useState(null);
  const [riskLevel, setRiskLevel] = useState("--");
  const [apiOnline, setApiOnline] = useState(true);
  const [isScoring, setIsScoring] = useState(false);

  const [cfOptions, setCfOptions] = useState([]);
  const [retentionBrief, setRetentionBrief] = useState(null);
  const [isFetchingCf, setIsFetchingCf] = useState(false);
  const [cfError, setCfError] = useState("");
  const [statusMessage, setStatusMessage] = useState(
    "Connecting to retention scoring API..."
  );

  const evalSeqRef = useRef(0);
  const activeShopper = shoppers[selectedIdx] || FALLBACK_SHOPPER;

  const appendLog = useCallback((action, detail) => {
    setActivityLog((prev) => [
      {
        id: `${Date.now()}-${Math.random().toString(16).slice(2, 7)}`,
        time: new Date().toLocaleTimeString(),
        action,
        detail,
      },
      ...prev.slice(0, 9),
    ]);
  }, []);

  const evaluateShopper = useCallback(async (payload, noteText = "") => {
    const seq = ++evalSeqRef.current;
    setIsScoring(true);
    setCfError("");

    try {
      const predRes = await fetch(`${API_BASE}/predict`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!predRes.ok) throw new Error(`HTTP ${predRes.status}`);
      const predData = await predRes.json();
      if (seq !== evalSeqRef.current) return;

      const prob = Number(predData.churn_probability);
      setApiOnline(true);
      setChurnProb(prob);
      setRiskLevel(predData.risk_level);
      publishLiveMetrics({
        churn_probability: prob,
        risk_level: predData.risk_level,
        Complain: payload.Complain,
        CashbackAmount: payload.CashbackAmount,
        DaySinceLastOrder: payload.DaySinceLastOrder,
      });
      setStatusMessage(
        `Scored via /predict (${predData.risk_level} risk) at ${new Date().toLocaleTimeString()}`
      );

      if (prob >= 0.5) {
        setIsFetchingCf(true);
        try {
          const cfRes = await fetch(`${API_BASE}/counterfactuals`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              customer: payload,
              total_cfs: 3,
              desired_class: 0,
            }),
          });
          if (!cfRes.ok) throw new Error(`HTTP ${cfRes.status}`);
          const cfData = await cfRes.json();
          if (seq !== evalSeqRef.current) return;

          const options = cfData.options || [];
          setCfOptions(options);

          try {
            const briefRes = await fetch(`${API_BASE}/agent/retention-brief`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                customer: payload,
                current_churn_prob: prob,
                counterfactuals: options,
                context: "shop",
                complaint_note: noteText.trim() || undefined,
              }),
            });
            if (briefRes.ok) {
              const briefData = await briefRes.json();
              if (seq === evalSeqRef.current) {
                setRetentionBrief(briefData);
              }
            } else if (seq === evalSeqRef.current) {
              setRetentionBrief(null);
            }
          } catch {
            if (seq === evalSeqRef.current) {
              setRetentionBrief(null);
            }
          }
        } catch (cfErr) {
          if (seq !== evalSeqRef.current) return;
          setCfOptions([]);
          setRetentionBrief(null);
          setCfError(`Counterfactual lookup failed: ${cfErr.message}`);
        } finally {
          if (seq === evalSeqRef.current) {
            setIsFetchingCf(false);
          }
        }
      } else {
        setCfOptions([]);
        setRetentionBrief(null);
        setIsFetchingCf(false);
      }
    } catch (err) {
      if (seq !== evalSeqRef.current) return;
      setApiOnline(false);
      setChurnProb(null);
      setRiskLevel("--");
      setCfOptions([]);
      setRetentionBrief(null);
      setIsFetchingCf(false);
      setStatusMessage(
        `Backend unreachable (${err.message}). Start uvicorn on port 8000 for live scoring.`
      );
    } finally {
      if (seq === evalSeqRef.current) {
        setIsScoring(false);
      }
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function initStorefront() {
      try {
        const res = await fetch(`${API_BASE}/customers?limit=15`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (!active || !data.length) return;

        setShoppers(data);
        const first = data[0];
        const nextComp = Number(first.Complain ?? 1);
        const nextCb = Number(first.CashbackAmount ?? 150);
        const nextDays = Number(first.DaySinceLastOrder ?? 1);

        setSelectedIdx(0);
        setComplain(nextComp);
        setCashback(nextCb);
        setDaysSinceOrder(nextDays);

        evaluateShopper({
          Complain: nextComp,
          CashbackAmount: nextCb,
          DaySinceLastOrder: nextDays,
          Tenure: Number(first.Tenure ?? 1),
          SatisfactionScore: Number(first.SatisfactionScore ?? 3),
          WarehouseToHome: Number(first.WarehouseToHome ?? 9),
          PreferedOrderCat: Number(first.PreferedOrderCat ?? 4),
          MaritalStatus: Number(first.MaritalStatus ?? 2),
        });
      } catch {
        if (!active) return;
        setApiOnline(false);
        setStatusMessage(
          "Running offline with fallback profile Customer #2244. Start FastAPI on port 8000 for live predictions."
        );
      }
    }

    initStorefront();
    return () => {
      active = false;
      publishLiveMetrics(null);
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
    const nextComp = Number(chosen.Complain ?? 1);
    const nextCb = Number(chosen.CashbackAmount ?? 150);
    const nextDays = Number(chosen.DaySinceLastOrder ?? 1);

    setSelectedIdx(idx);
    setComplain(nextComp);
    setCashback(nextCb);
    setDaysSinceOrder(nextDays);
    setComplaintNote("");
    setCfOptions([]);
    setRetentionBrief(null);

    appendLog(
      "Switched shopper",
      `Loaded Customer #${chosen.Customer_Id ?? idx + 1}`
    );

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

  function handleAddToCart(item) {
    setCart((prev) => {
      const existing = prev.find((p) => p.sku === item.sku);
      if (existing) {
        return prev.map((p) =>
          p.sku === item.sku ? { ...p, quantity: p.quantity + 1 } : p
        );
      }
      return [...prev, { ...item, quantity: 1 }];
    });
  }

  function handleUpdateQty(sku, delta) {
    setCart((prev) =>
      prev
        .map((p) =>
          p.sku === sku ? { ...p, quantity: p.quantity + delta } : p
        )
        .filter((p) => p.quantity > 0)
    );
  }

  const cartTotal = cart.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );
  const cartCashback = cart.reduce(
    (sum, item) => sum + item.cashback * item.quantity,
    0
  );

  function handlePlaceOrder() {
    if (cart.length === 0) return;
    const nextCb = Number((Number(cashback) + cartCashback).toFixed(2));
    const itemSummary = cart
      .map((i) => `${i.quantity}x ${i.name}`)
      .join(", ");

    setCashback(nextCb);
    setDaysSinceOrder(0);
    setCart([]);

    appendLog(
      "Order placed",
      `${itemSummary} (₹${cartTotal}, +₹${cartCashback} cashback, DaySinceLastOrder reset to 0)`
    );

    evaluateShopper(
      buildPayload({ CashbackAmount: nextCb, DaySinceLastOrder: 0 }),
      complaintNote
    );
  }

  function handleRaiseComplaint() {
    setComplain(1);
    const reason = complaintNote.trim();
    appendLog(
      "Complaint raised",
      reason
        ? `Customer logged complaint (${reason}, Complain = 1)`
        : "Customer logged a delivery or product complaint (Complain = 1)"
    );
    evaluateShopper(buildPayload({ Complain: 1 }), reason);
  }

  function handleSimulateInactivity() {
    const nextDays = Number(daysSinceOrder) + 7;
    setDaysSinceOrder(nextDays);
    appendLog(
      "Inactivity simulated",
      `Advanced DaySinceLastOrder by +7 to ${nextDays} days`
    );
    evaluateShopper(buildPayload({ DaySinceLastOrder: nextDays }), complaintNote);
  }

  function handleApplyRetentionAction(option) {
    const nextComp = Number(option.Complain);
    const nextCb = Number(option.CashbackAmount);
    const nextDays = Number(option.DaySinceLastOrder);

    setComplain(nextComp);
    setCashback(nextCb);
    setDaysSinceOrder(nextDays);
    if (nextComp === 0) {
      setComplaintNote("");
    }

    appendLog(
      "Applied retention action",
      `Complain=${nextComp}, CashbackAmount=${nextCb}, DaySinceLastOrder=${nextDays}`
    );

    evaluateShopper(
      buildPayload({
        Complain: nextComp,
        CashbackAmount: nextCb,
        DaySinceLastOrder: nextDays,
      }),
      ""
    );
  }

  const showInterventionBanner = churnProb !== null && churnProb >= 0.5;
  const recommendedIdx =
    retentionBrief &&
    retentionBrief.recommended_option_index >= 0 &&
    retentionBrief.recommended_option_index < cfOptions.length
      ? retentionBrief.recommended_option_index
      : 0;
  const topRecommendation =
    cfOptions.length > 0 ? cfOptions[recommendedIdx] : null;

  return (
    <main className="main-content">
      <div className="workspace-header">
        <div>
          <p className="eyebrow-label">Demo storefront integration</p>
          <h1 className="workspace-title">
            E-commerce checkout and live retention store
          </h1>
          <p className="workspace-sub">
            Place orders, log support complaints, or advance order inactivity to
            see live churn scoring and automated counterfactual interventions.
          </p>
        </div>
        <Link href="/simulator" className="btn-secondary">
          Open live churn simulator
        </Link>
      </div>

      {showInterventionBanner ? (
        <section
          className="retention-banner"
          aria-label="Counterfactual retention intervention recommendation"
        >
          <div className="retention-banner-main">
            <div>
              <p className="eyebrow-label">
                Retention intervention (churn risk{" "}
                {(churnProb * 100).toFixed(1)}%)
                {retentionBrief ? ` | ${retentionBrief.agent_source}` : ""}
              </p>
              <h2 className="retention-banner-title">
                {isFetchingCf
                  ? "Computing minimum retention intervention..."
                  : retentionBrief?.shopper_message
                    ? retentionBrief.shopper_message
                    : topRecommendation
                      ? describeIntervention(topRecommendation, {
                          Complain: complain,
                          CashbackAmount: cashback,
                          DaySinceLastOrder: daysSinceOrder,
                        })
                      : cfError ||
                        "High churn risk detected. Preparing counterfactual plan."}
              </h2>
              {topRecommendation ? (
                <p className="retention-banner-meta mono">
                  Projected risk:{" "}
                  {(Number(topRecommendation.New_Churn_Prob) * 100).toFixed(1)}%
                  {" | "}Risk reduction:{" "}
                  {(Number(topRecommendation.Risk_Reduction) * 100).toFixed(1)}%
                  {" | "}Source: {topRecommendation.source}
                </p>
              ) : null}
            </div>

            {topRecommendation ? (
              <button
                type="button"
                className="btn-primary"
                onClick={() => handleApplyRetentionAction(topRecommendation)}
                disabled={isScoring || isFetchingCf}
              >
                {retentionBrief?.action_label || "Apply retention action"}
              </button>
            ) : null}
          </div>
        </section>
      ) : null}

      <div className="workspace-grid">
        <section className="panel-surface">
          <div className="panel-inner">
            <h2 className="panel-heading">1. Storefront catalog and cart</h2>

            <label htmlFor="shopperSelect" className="field-label">
              <span>Active shopper profile</span>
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

            <div className="field-label">
              <span>Store catalog</span>
              <span className="field-value">4 products</span>
            </div>

            <div className="shop-catalog">
              {CATALOG_ITEMS.map((item) => (
                <div key={item.sku} className="shop-item-row">
                  <div>
                    <p className="shop-item-name">{item.name}</p>
                    <p className="shop-item-meta">
                      {item.category}, ₹{item.price.toLocaleString("en-IN")} (+₹
                      {item.cashback} cashback)
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => handleAddToCart(item)}
                  >
                    Add to cart
                  </button>
                </div>
              ))}
            </div>

            <div className="cart-box">
              <div className="cart-header">
                <span className="section-title">Cart summary</span>
                <span className="quiet-meta mono">
                  ₹{cartTotal.toLocaleString("en-IN")} | +₹{cartCashback}{" "}
                  cashback
                </span>
              </div>

              {cart.length > 0 ? (
                <div className="cart-items">
                  {cart.map((item) => (
                    <div key={item.sku} className="cart-item-row">
                      <span>
                        {item.name} (₹{item.price} x {item.quantity})
                      </span>
                      <div className="cart-qty-controls">
                        <button
                          type="button"
                          className="btn-ghost qty-btn"
                          onClick={() => handleUpdateQty(item.sku, -1)}
                          aria-label={`Decrease ${item.name} quantity`}
                        >
                          -
                        </button>
                        <span className="mono">{item.quantity}</span>
                        <button
                          type="button"
                          className="btn-ghost qty-btn"
                          onClick={() => handleUpdateQty(item.sku, 1)}
                          aria-label={`Increase ${item.name} quantity`}
                        >
                          +
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="empty-note">
                  Cart is empty. Add any product above to place a new order.
                </p>
              )}

              <div className="control-actions">
                <button
                  type="button"
                  className="btn-primary"
                  disabled={cart.length === 0 || isScoring}
                  onClick={handlePlaceOrder}
                >
                  Place order (+₹{cartCashback} cashback)
                </button>
              </div>
            </div>

            <label htmlFor="complaintReasonInput" className="field-label">
              <span>Optional complaint reason</span>
            </label>
            <input
              id="complaintReasonInput"
              type="text"
              className="field-input"
              placeholder="Late delivery or damaged item"
              value={complaintNote}
              onChange={(e) => setComplaintNote(e.target.value)}
            />

            <div className="control-actions">
              <button
                type="button"
                className="btn-secondary"
                disabled={isScoring}
                onClick={handleRaiseComplaint}
              >
                Raise delivery or product complaint
              </button>
              <button
                type="button"
                className="btn-ghost"
                disabled={isScoring}
                onClick={handleSimulateInactivity}
              >
                +7 days without order
              </button>
            </div>

            <div className="status-line">{statusMessage}</div>
          </div>
        </section>

        <section className="panel-surface" id="telemetry">
          <div className="panel-inner">
            <h2 className="panel-heading">
              2. Live customer telemetry and order log
            </h2>

            <div className="prob-panel">
              <div className="prob-caption">Storefront session churn risk</div>
              <div className="prob-readout">
                <span className="prob-number">
                  {churnProb !== null
                    ? `${(churnProb * 100).toFixed(1)}%`
                    : "--%"}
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

            <div className="telemetry-ledger">
              <div className="proof-kv">
                <span className="proof-k">Complain</span>
                <span className="proof-v">{complain}</span>
              </div>
              <div className="proof-kv">
                <span className="proof-k">CashbackAmount</span>
                <span className="proof-v">₹{Number(cashback).toFixed(2)}</span>
              </div>
              <div className="proof-kv">
                <span className="proof-k">DaySinceLastOrder</span>
                <span className="proof-v">{daysSinceOrder} days</span>
              </div>
              <div className="proof-kv">
                <span className="proof-k">Tenure</span>
                <span className="proof-v">{activeShopper.Tenure} months</span>
              </div>
            </div>

            {cfOptions.length > 0 ? (
              <div className="shop-cf-section">
                <div className="section-title">
                  Counterfactual options ({cfOptions.length})
                </div>
                <div className="cf-list">
                  {cfOptions.map((o, idx) => (
                    <div
                      className={
                        idx === recommendedIdx
                          ? "cf-item cf-item-recommended"
                          : "cf-item"
                      }
                      key={`${o.source}-${idx}`}
                    >
                      <div className="cf-item-row">
                        <div>
                          <strong>
                            Option {idx + 1}
                            {idx === recommendedIdx ? " (recommended)" : ""}
                          </strong>{" "}
                          ({o.source}), New risk:{" "}
                          <strong className="mono">
                            {(Number(o.New_Churn_Prob) * 100).toFixed(1)}%
                          </strong>{" "}
                          (Reduction:{" "}
                          <span className="mono">
                            {(Number(o.Risk_Reduction) * 100).toFixed(1)}%
                          </span>
                          )
                        </div>
                        <button
                          type="button"
                          className="btn-ghost"
                          disabled={isScoring}
                          onClick={() => handleApplyRetentionAction(o)}
                        >
                          Apply retention action
                        </button>
                      </div>
                      <div className="cf-item-meta">
                        Complain: {o.Complain} | Cashback: ₹{o.CashbackAmount} |
                        Days since order: {o.DaySinceLastOrder}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="shop-log-section">
              <div className="section-title">Order and telemetry log</div>
              {activityLog.length > 0 ? (
                <div className="activity-log">
                  {activityLog.map((entry) => (
                    <div key={entry.id} className="activity-row">
                      <div className="activity-head">
                        <strong>{entry.action}</strong>
                        <span className="quiet-meta mono">{entry.time}</span>
                      </div>
                      <div className="activity-detail">{entry.detail}</div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="empty-note">
                  Place an order, raise a complaint, or simulate inactivity to
                  record storefront events here.
                </p>
              )}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
