import json
import os
import re
import struct
import tempfile
from typing import Any, Dict, List

from dotenv import load_dotenv
import joblib
import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sklearn.compose import ColumnTransformer
import sklearn.compose._column_transformer as _ct_module
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
import xgboost as xgb
from xgboost import XGBClassifier
import xgboost.core as _xgb_core

try:
    import dice_ml
    DICE_AVAILABLE = True
except ImportError:
    dice_ml = None
    DICE_AVAILABLE = False

try:
    from groq import Groq
    GROQ_AVAILABLE = True
except ImportError:
    Groq = None
    GROQ_AVAILABLE = False

from schemas import (
    AgentChatRequest,
    AgentChatResponse,
    CounterfactualOption,
    CounterfactualRequest,
    CounterfactualResponse,
    ParseWhatIfRequest,
    ParseWhatIfResponse,
    PredictRequest,
    RetentionBriefRequest,
    RetentionBriefResponse,
)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
load_dotenv(os.path.join(BASE_DIR, ".env"))

MODEL_PATH = os.getenv("MODEL_PATH", os.path.join(BASE_DIR, "artifacts", "churn_pipeline.joblib"))
CUSTOMERS_PATH = os.getenv("CUSTOMERS_PATH", os.path.join(BASE_DIR, "artifacts", "high_risk_customers.csv"))
GROQ_MODEL = os.getenv("GROQ_MODEL", "openai/gpt-oss-20b")

FEATURE_COLS = [
    "Complain",
    "CashbackAmount",
    "DaySinceLastOrder",
    "Tenure",
    "SatisfactionScore",
    "WarehouseToHome",
    "PreferedOrderCat",
    "MaritalStatus",
]
ACTIONABLE_COLS = ["Complain", "CashbackAmount", "DaySinceLastOrder"]
CAT_COLS = ["PreferedOrderCat", "MaritalStatus", "Complain", "SatisfactionScore"]
NUM_COLS = [c for c in FEATURE_COLS if c not in CAT_COLS]

app = FastAPI(title="Churn Causal & What-If API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

pipeline = None
customers_df = pd.DataFrame()
dice_exp = None
model_source = "none"


def _read_ubj_int(buf: bytes, pos: int) -> tuple[int, int]:
    lt = buf[pos : pos + 1]
    pos += 1
    if lt == b"L":
        return struct.unpack(">q", buf[pos : pos + 8])[0], pos + 8
    if lt == b"l":
        return struct.unpack(">i", buf[pos : pos + 4])[0], pos + 4
    if lt == b"I":
        return struct.unpack(">h", buf[pos : pos + 2])[0], pos + 2
    if lt in (b"i", b"U"):
        return buf[pos], pos + 1
    raise ValueError(f"Unsupported UBJSON length tag: {lt!r}")


def _skip_ubj_value(buf: bytes, pos: int) -> int:
    t = buf[pos : pos + 1]
    pos += 1
    if t in (b"Z", b"N", b"T", b"F"):
        return pos
    if t in (b"i", b"U", b"C"):
        return pos + 1
    if t == b"I":
        return pos + 2
    if t in (b"l", b"d"):
        return pos + 4
    if t in (b"L", b"D"):
        return pos + 8
    if t == b"S":
        n, pos = _read_ubj_int(buf, pos)
        return pos + n
    if t == b"[":
        if buf[pos : pos + 1] == b"$":
            elem_t = buf[pos + 1 : pos + 2]
            pos += 2
            if buf[pos : pos + 1] != b"#":
                raise ValueError("Expected '#' after UBJSON typed array marker")
            n, pos = _read_ubj_int(buf, pos + 1)
            sizes = {b"i": 1, b"U": 1, b"I": 2, b"l": 4, b"L": 8, b"d": 4, b"D": 8}
            return pos + n * sizes[elem_t]
        if buf[pos : pos + 1] == b"#":
            n, pos = _read_ubj_int(buf, pos + 1)
            for _ in range(n):
                pos = _skip_ubj_value(buf, pos)
            return pos
        while buf[pos : pos + 1] != b"]":
            pos = _skip_ubj_value(buf, pos)
        return pos + 1
    if t == b"{":
        while buf[pos : pos + 1] != b"}":
            klen, pos = _read_ubj_int(buf, pos)
            pos = _skip_ubj_value(buf, pos + klen)
        return pos + 1
    raise ValueError(f"Unsupported UBJSON type tag: {t!r}")


def _extract_ubj_top_key(buf: bytes, target_key: bytes) -> bytes | None:
    if not buf.startswith(b"{"):
        return None
    pos = 1
    while pos < len(buf) and buf[pos : pos + 1] != b"}":
        klen, pos = _read_ubj_int(buf, pos)
        key = buf[pos : pos + klen]
        v_start = pos + klen
        v_end = _skip_ubj_value(buf, v_start)
        if key == target_key:
            return buf[v_start:v_end]
        pos = v_end
    return None


def _load_artifact_pipeline(model_path: str) -> Pipeline:
    try:
        return joblib.load(model_path)
    except Exception:
        # Cross-version compatibility shim for scikit-learn (<1.7) and xgboost (<3.4) pickles.
        if not hasattr(_ct_module, "_RemainderColsList"):
            class _RemainderColsList(list):
                pass
            _ct_module._RemainderColsList = _RemainderColsList

        captured: Dict[str, Any] = {}
        orig_setstate = _xgb_core.Booster.__setstate__

        def _capture_setstate(self, state: Dict[str, Any]) -> None:
            captured["handle"] = state.get("handle")
            self.handle = None

        _xgb_core.Booster.__setstate__ = _capture_setstate
        try:
            loaded = joblib.load(model_path)
        finally:
            _xgb_core.Booster.__setstate__ = orig_setstate

        raw_handle = captured.get("handle")
        if not raw_handle:
            raise ValueError("Missing serialized XGBoost booster handle in artifact")

        model_ubj = _extract_ubj_top_key(bytes(raw_handle), b"Model")
        if not model_ubj:
            raise ValueError("Could not extract 'Model' UBJSON subtree from artifact")

        tmp_path = None
        try:
            with tempfile.NamedTemporaryFile(suffix=".ubj", delete=False) as tmp:
                tmp.write(model_ubj)
                tmp_path = tmp.name
            booster = xgb.Booster()
            booster.load_model(tmp_path)
        finally:
            if tmp_path and os.path.exists(tmp_path):
                os.remove(tmp_path)

        model_step = loaded.named_steps.get("model") if hasattr(loaded, "named_steps") else None
        if model_step is None:
            raise ValueError("Loaded pipeline does not contain a 'model' step")
        model_step._Booster = booster
        return loaded


def _build_local_fallback_pipeline(df: pd.DataFrame) -> Pipeline | None:
    if df.empty or not all(c in df.columns for c in FEATURE_COLS):
        return None

    X = df[FEATURE_COLS].copy()
    for col in ["Complain", "CashbackAmount", "DaySinceLastOrder", "Tenure", "SatisfactionScore", "WarehouseToHome"]:
        X[col] = pd.to_numeric(X[col], errors="coerce").fillna(0.0)

    rows = []
    for _, r in X.iterrows():
        base = r.to_dict()

        # High-risk profile: complaint present, lower cashback, longer gap since last order
        r_high = dict(base)
        r_high["Complain"] = 1
        r_high["CashbackAmount"] = min(float(base["CashbackAmount"]), 120.0)
        r_high["DaySinceLastOrder"] = max(float(base["DaySinceLastOrder"]), 14.0)
        rows.append((r_high, 1))

        # Low-risk profile: no complaint, higher cashback, recent order
        r_low = dict(base)
        r_low["Complain"] = 0
        r_low["CashbackAmount"] = max(float(base["CashbackAmount"]) + 120.0, 260.0)
        r_low["DaySinceLastOrder"] = min(float(base["DaySinceLastOrder"]), 3.0)
        rows.append((r_low, 0))

    aug_df = pd.DataFrame([x[0] for x in rows])
    y_aug = pd.Series([x[1] for x in rows], dtype=int)

    preprocessor = ColumnTransformer(
        transformers=[
            ("num", StandardScaler(), NUM_COLS),
            ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False), CAT_COLS),
        ],
        remainder="drop",
    )

    local_model = Pipeline(
        steps=[
            ("preprocessor", preprocessor),
            (
                "model",
                XGBClassifier(
                    n_estimators=80,
                    max_depth=4,
                    learning_rate=0.12,
                    eval_metric="logloss",
                    random_state=42,
                ),
            ),
        ]
    )
    local_model.fit(aug_df[FEATURE_COLS], y_aug)
    return local_model


@app.on_event("startup")
def load_assets() -> None:
    global pipeline, customers_df, dice_exp, model_source
    dice_exp = None
    model_source = "none"

    if os.path.exists(CUSTOMERS_PATH):
        raw_customers = pd.read_csv(CUSTOMERS_PATH)
        for col in ["Complain", "CashbackAmount", "DaySinceLastOrder", "Tenure", "SatisfactionScore", "WarehouseToHome"]:
            if col in raw_customers.columns:
                raw_customers[col] = pd.to_numeric(raw_customers[col], errors="coerce").fillna(0.0)
        if "Churn_Prob" in raw_customers.columns:
            raw_customers["Churn_Prob"] = pd.to_numeric(raw_customers["Churn_Prob"], errors="coerce").fillna(0.0)
        if "Churn_Actual" in raw_customers.columns:
            raw_customers["Churn_Actual"] = pd.to_numeric(raw_customers["Churn_Actual"], errors="coerce").fillna(0).astype(int)
        if "Customer_Id" in raw_customers.columns:
            raw_customers["Customer_Id"] = pd.to_numeric(raw_customers["Customer_Id"], errors="coerce").fillna(0).astype(int)
        customers_df = raw_customers.replace([np.inf, -np.inf], np.nan).fillna(0)

    if os.path.exists(MODEL_PATH):
        try:
            pipeline = _load_artifact_pipeline(MODEL_PATH)
            model_source = "artifact_joblib"
        except Exception as exc:
            print(f"Artifact load skipped ({exc}); building local fallback model.")
            pipeline = _build_local_fallback_pipeline(customers_df)
            if pipeline is not None:
                model_source = "local_fallback_xgb"
    elif not customers_df.empty:
        pipeline = _build_local_fallback_pipeline(customers_df)
        if pipeline is not None:
            model_source = "local_fallback_xgb"

    if DICE_AVAILABLE and dice_ml is not None and pipeline is not None and not customers_df.empty:
        available_cols = [c for c in FEATURE_COLS if c in customers_df.columns]
        if len(available_cols) == len(FEATURE_COLS):
            dice_bg = customers_df[FEATURE_COLS].copy()
            dice_bg["Churn"] = (
                customers_df["Churn_Actual"].astype(int)
                if "Churn_Actual" in customers_df.columns
                else (pipeline.predict(dice_bg) >= 0.5).astype(int)
            )
            if dice_bg["Churn"].nunique() >= 2:
                try:
                    dice_data = dice_ml.Data(
                        dataframe=dice_bg,
                        continuous_features=["CashbackAmount", "DaySinceLastOrder"],
                        outcome_name="Churn",
                    )
                    dice_model = dice_ml.Model(
                        model=pipeline,
                        backend="sklearn",
                        model_type="classifier",
                    )
                    dice_exp = dice_ml.Dice(dice_data, dice_model, method="random")
                except Exception:
                    dice_exp = None


def _predict_prob(row_dict: Dict[str, Any]) -> float:
    if pipeline is None:
        raise HTTPException(status_code=503, detail="Model pipeline not loaded.")
    df = pd.DataFrame([{col: row_dict[col] for col in FEATURE_COLS}])
    return float(pipeline.predict_proba(df)[:, 1][0])


def _get_groq_api_key() -> str:
    key = os.getenv("GROQ_API_KEY", "").strip()
    if not key or key.startswith("your_"):
        return ""
    return key


def _sanitize_editorial_text(text: str) -> str:
    cleaned = str(text or "").replace("\u2014", ", ").replace("—", ", ").replace("!", ".")
    return re.sub(r"\s+", " ", cleaned).strip()


def _select_cost_effective_index(customer: Dict[str, Any], counterfactuals: List[Dict[str, Any]]) -> int:
    if not counterfactuals:
        return 0
    base_comp = int(round(float(customer.get("Complain", 0))))
    base_cb = float(customer.get("CashbackAmount", 0.0))

    def _score_option(idx: int) -> tuple:
        opt = counterfactuals[idx]
        opt_comp = int(round(float(opt.get("Complain", base_comp))))
        opt_cb = float(opt.get("CashbackAmount", base_cb))
        new_prob = float(opt.get("New_Churn_Prob", 1.0))
        # Prioritize resolving open complaint without excess cashback burn.
        unresolved_penalty = 1 if (base_comp == 1 and opt_comp == 1) else 0
        extra_cashback = max(0.0, opt_cb - base_cb)
        return (unresolved_penalty, round(new_prob, 2), extra_cashback, new_prob)

    return min(range(len(counterfactuals)), key=_score_option)


def _fallback_retention_brief(
    customer: Dict[str, Any],
    current_churn_prob: float,
    counterfactuals: List[Dict[str, Any]],
    complaint_note: str | None = None,
) -> RetentionBriefResponse:
    idx = _select_cost_effective_index(customer, counterfactuals)
    base_pct = round(current_churn_prob * 100, 1)
    base_comp = int(round(float(customer.get("Complain", 0))))

    if not counterfactuals:
        action_label = (
            "Resolve complaint on priority"
            if base_comp == 1
            else "Review customer levers"
        )
        return RetentionBriefResponse(
            recommended_option_index=0,
            merchant_brief=(
                f"Current churn probability is {base_pct}%. "
                "Generate counterfactual options to identify the smallest retention intervention."
            ),
            shopper_message=(
                "Your support ticket has been flagged for priority resolution by our care team."
                if base_comp == 1
                else "Thank you for shopping with us. Your loyalty account is active."
            ),
            action_label=action_label,
            agent_source="deterministic_fallback",
        )

    opt = counterfactuals[idx]
    opt_comp = int(round(float(opt.get("Complain", base_comp))))
    opt_cb = round(float(opt.get("CashbackAmount", customer.get("CashbackAmount", 0.0))), 2)
    new_pct = round(float(opt.get("New_Churn_Prob", current_churn_prob)) * 100, 1)
    drop_pct = round(float(opt.get("Risk_Reduction", 0.0)) * 100, 1)

    resolves_complaint = base_comp == 1 and opt_comp == 0
    if resolves_complaint:
        action_label = "Resolve complaint on priority"
        note_clause = f" regarding {complaint_note.strip()}" if complaint_note and complaint_note.strip() else ""
        shopper_message = (
            f"We have prioritized your open support issue{note_clause} for immediate resolution "
            f"while keeping your cashback balance at ₹{opt_cb:.2f}."
        )
        merchant_brief = (
            f"Prioritizing complaint resolution cuts churn risk from {base_pct}% to {new_pct}% "
            f"({drop_pct} percentage points lower). "
            f"Closing the open complaint prevents unnecessary discount burn beyond ₹{opt_cb:.2f}."
        )
    else:
        cb_display = int(round(opt_cb)) if abs(opt_cb - round(opt_cb)) < 0.01 else round(opt_cb, 2)
        action_label = f"Apply ₹{cb_display} retention cashback"
        shopper_message = (
            f"We have unlocked a ₹{cb_display} loyalty cashback balance on your next order "
            "to keep your account active."
        )
        merchant_brief = (
            f"Option {idx + 1} adjusts CashbackAmount to ₹{opt_cb:.2f} with DaySinceLastOrder at "
            f"{opt.get('DaySinceLastOrder', customer.get('DaySinceLastOrder', 0))}, reducing churn risk "
            f"from {base_pct}% to {new_pct}% ({drop_pct} percentage points lower). "
            "This targets the smallest incentive change needed for retention."
        )

    return RetentionBriefResponse(
        recommended_option_index=idx,
        merchant_brief=_sanitize_editorial_text(merchant_brief),
        shopper_message=_sanitize_editorial_text(shopper_message),
        action_label=_sanitize_editorial_text(action_label),
        agent_source="deterministic_fallback",
    )


def _clamp_customer_levers(raw_cust: Dict[str, Any], updates: Dict[str, Any]) -> Dict[str, Any]:
    merged = {col: raw_cust.get(col, 0) for col in FEATURE_COLS}
    merged["Complain"] = int(max(0, min(1, round(float(updates.get("Complain", merged["Complain"]))))))
    merged["CashbackAmount"] = round(float(max(0.0, min(500.0, float(updates.get("CashbackAmount", merged["CashbackAmount"]))))), 2)
    merged["DaySinceLastOrder"] = round(float(max(0.0, min(30.0, float(updates.get("DaySinceLastOrder", merged["DaySinceLastOrder"]))))), 1)
    merged["SatisfactionScore"] = int(max(1, min(5, round(float(updates.get("SatisfactionScore", merged.get("SatisfactionScore", 3) or 3))))))
    for col in ["Tenure", "WarehouseToHome"]:
        merged[col] = float(merged.get(col, 0) or 0)
    for col in ["PreferedOrderCat", "MaritalStatus"]:
        merged[col] = int(round(float(merged.get(col, 0) or 0)))
    return merged


def _fallback_parse_whatif(query: str, current_customer: Dict[str, Any]) -> Dict[str, Any]:
    q = query.lower()
    updates: Dict[str, Any] = {
        "Complain": current_customer.get("Complain", 0),
        "CashbackAmount": float(current_customer.get("CashbackAmount", 150.0)),
        "DaySinceLastOrder": float(current_customer.get("DaySinceLastOrder", 10.0)),
        "SatisfactionScore": int(current_customer.get("SatisfactionScore", 3) or 3),
    }

    if re.search(r"\b(?:resolve|close|clear|fix|remove|no|without)\b(?:\s+\w+){0,2}\s+complain(?:t)?\b", q) or re.search(r"\bcomplain\s*(?:=|to|at|is)?\s*0\b", q):
        updates["Complain"] = 0
    elif re.search(r"\b(?:raise|add|log|open|file|has)\b(?:\s+\w+){0,2}\s+complain(?:t)?\b", q) or re.search(r"\bcomplain\s*(?:=|to|at|is)?\s*1\b", q):
        updates["Complain"] = 1

    cb_delta = re.search(r"(?:add|increase|boost|plus|\+)\s*(?:rs\.?|inr|₹)?\s*(\d+(?:\.\d+)?)\s*(?:to\s*)?cashback|cashback\s*(?:up|by|\+)\s*(?:rs\.?|inr|₹)?\s*(\d+(?:\.\d+)?)", q)
    cb_set = re.search(r"cashback(?:\s*amount)?\s*(?:to|=|at|is|of)?\s*(?:rs\.?|inr|₹)?\s*(\d+(?:\.\d+)?)", q)
    if cb_delta:
        amt = float(cb_delta.group(1) or cb_delta.group(2))
        updates["CashbackAmount"] = updates["CashbackAmount"] + amt
    elif cb_set:
        updates["CashbackAmount"] = float(cb_set.group(1))

    days_set = re.search(r"(?:days?\s*since\s*last\s*order|recency|days?)\s*(?:to|=|at|is)?\s*(\d+(?:\.\d+)?)", q)
    if days_set:
        updates["DaySinceLastOrder"] = float(days_set.group(1))
    elif "order today" in q or "just ordered" in q or "placed order" in q:
        updates["DaySinceLastOrder"] = 0.0

    sat_set = re.search(r"satisfaction(?:\s*score)?\s*(?:to|=|at|is)?\s*([1-5])", q)
    if sat_set:
        updates["SatisfactionScore"] = int(sat_set.group(1))

    return updates


@app.get("/health")
def health_check() -> Dict[str, Any]:
    return {
        "status": "ok",
        "model_loaded": pipeline is not None,
        "model_source": model_source,
        "customers_loaded": len(customers_df),
        "dice_available": DICE_AVAILABLE,
        "dice_ready": dice_exp is not None,
    }


@app.get("/customers")
def get_customers(limit: int = 20) -> List[Dict[str, Any]]:
    if customers_df.empty:
        raise HTTPException(status_code=404, detail="high_risk_customers.csv not found.")
    safe_df = customers_df.head(max(1, min(limit, 100))).replace([np.inf, -np.inf], np.nan).fillna(0)
    return safe_df.to_dict(orient="records")


@app.post("/predict")
def predict_churn(payload: PredictRequest) -> Dict[str, Any]:
    data = payload.model_dump()
    prob = _predict_prob(data)
    risk_level = "High" if prob >= 0.65 else ("Medium" if prob >= 0.35 else "Low")
    return {
        "churn_probability": round(prob, 4),
        "churn_prediction": int(prob >= 0.5),
        "risk_level": risk_level,
    }


@app.post("/counterfactuals", response_model=CounterfactualResponse)
def generate_counterfactuals(payload: CounterfactualRequest) -> CounterfactualResponse:
    base_data = payload.customer.model_dump()
    base_prob = _predict_prob(base_data)
    options: List[CounterfactualOption] = []
    note = None

    if DICE_AVAILABLE and dice_exp is not None:
        try:
            query_df = pd.DataFrame([{col: base_data[col] for col in FEATURE_COLS}])
            cf = dice_exp.generate_counterfactuals(
                query_df,
                total_CFs=payload.total_cfs,
                desired_class=payload.desired_class,
                features_to_vary=ACTIONABLE_COLS,
                permitted_range={
                    "CashbackAmount": [0.0, 500.0],
                    "DaySinceLastOrder": [0.0, 30.0],
                },
            )
            cf_df = cf.cf_examples_list[0].final_cfs_df
            if cf_df is not None and not cf_df.empty:
                for _, r in cf_df.head(payload.total_cfs).iterrows():
                    cand = dict(base_data)
                    for col in ACTIONABLE_COLS:
                        if col in r:
                            cand[col] = float(r[col]) if col != "Complain" else int(round(float(r[col])))
                    new_prob = _predict_prob(cand)
                    options.append(
                        CounterfactualOption(
                            Complain=int(cand["Complain"]),
                            CashbackAmount=round(float(cand["CashbackAmount"]), 2),
                            DaySinceLastOrder=round(float(cand["DaySinceLastOrder"]), 1),
                            New_Churn_Prob=round(new_prob, 4),
                            Risk_Reduction=round(base_prob - new_prob, 4),
                            source="dice",
                        )
                    )
        except Exception as exc:
            note = f"What-If fallback used: {exc}"

    if not options:
        for extra_cb in [50.0, 100.0, 150.0]:
            cand = dict(base_data)
            cand["Complain"] = 0
            cand["CashbackAmount"] = round(float(base_data["CashbackAmount"]) + extra_cb, 2)
            cand["DaySinceLastOrder"] = min(float(base_data["DaySinceLastOrder"]), 7.0)
            new_prob = _predict_prob(cand)
            options.append(
                CounterfactualOption(
                    Complain=int(cand["Complain"]),
                    CashbackAmount=float(cand["CashbackAmount"]),
                    DaySinceLastOrder=float(cand["DaySinceLastOrder"]),
                    New_Churn_Prob=round(new_prob, 4),
                    Risk_Reduction=round(base_prob - new_prob, 4),
                    source="what-if-fallback",
                )
            )
        options.sort(key=lambda x: x.New_Churn_Prob)
        options = options[: payload.total_cfs]

    return CounterfactualResponse(
        base_churn_prob=round(base_prob, 4),
        options=options,
        note=note,
    )


@app.post("/agent/retention-brief", response_model=RetentionBriefResponse)
def generate_retention_brief(payload: RetentionBriefRequest) -> RetentionBriefResponse:
    api_key = _get_groq_api_key()
    fallback = _fallback_retention_brief(
        payload.customer,
        payload.current_churn_prob,
        payload.counterfactuals,
        payload.complaint_note,
    )

    if not GROQ_AVAILABLE or Groq is None or not api_key or not payload.counterfactuals:
        return fallback

    prompt_data = {
        "context": payload.context,
        "current_churn_prob": round(float(payload.current_churn_prob), 4),
        "customer": {
            "Complain": payload.customer.get("Complain"),
            "CashbackAmount": payload.customer.get("CashbackAmount"),
            "DaySinceLastOrder": payload.customer.get("DaySinceLastOrder"),
            "Tenure": payload.customer.get("Tenure"),
            "SatisfactionScore": payload.customer.get("SatisfactionScore"),
        },
        "complaint_note": payload.complaint_note,
        "counterfactuals": [
            {
                "index": i,
                "Complain": opt.get("Complain"),
                "CashbackAmount": opt.get("CashbackAmount"),
                "DaySinceLastOrder": opt.get("DaySinceLastOrder"),
                "New_Churn_Prob": opt.get("New_Churn_Prob"),
                "Risk_Reduction": opt.get("Risk_Reduction"),
                "source": opt.get("source"),
            }
            for i, opt in enumerate(payload.counterfactuals)
        ],
    }

    system_prompt = (
        "You are a retention analyst writing grounded counterfactual summaries. "
        "Use ONLY exact numbers from the JSON input; never invent metrics, percentages, or amounts. "
        "Choose recommended_option_index balancing risk reduction and minimal extra cashback burn, "
        "prioritizing resolving Complain 1 -> 0. "
        "Capitalize the first letter of every sentence (proper sentence case, not all-lowercase), "
        "with zero em dashes and zero exclamation marks. Return valid JSON with keys: "
        "recommended_option_index (int), "
        "merchant_brief (2 concise sentences for the merchant operator explaining the ROI: baseline vs new churn probability and cashback cost), "
        "shopper_message (1 calm sentence addressed to the shopper), "
        "action_label (specific button label such as 'Resolve complaint on priority' or 'Apply ₹285.64 retention cashback')."
    )

    try:
        client = Groq(api_key=api_key, timeout=8.0)
        completion = client.chat.completions.create(
            model=GROQ_MODEL,
            temperature=0.1,
            max_tokens=800,
            response_format={"type": "json_object"},
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": json.dumps(prompt_data)},
            ],
        )
        raw_content = completion.choices[0].message.content or "{}"
        parsed = json.loads(raw_content)

        idx = int(parsed.get("recommended_option_index", fallback.recommended_option_index))
        if idx < 0 or idx >= len(payload.counterfactuals):
            idx = fallback.recommended_option_index

        merchant_brief = _sanitize_editorial_text(parsed.get("merchant_brief", "")) or fallback.merchant_brief
        shopper_message = _sanitize_editorial_text(parsed.get("shopper_message", "")) or fallback.shopper_message
        action_label = _sanitize_editorial_text(parsed.get("action_label", "")) or fallback.action_label

        return RetentionBriefResponse(
            recommended_option_index=idx,
            merchant_brief=merchant_brief,
            shopper_message=shopper_message,
            action_label=action_label,
            agent_source="groq",
        )
    except Exception as exc:
        print(f"Groq retention-brief fallback: {exc}")
        return fallback


@app.post("/agent/parse-whatif", response_model=ParseWhatIfResponse)
def parse_whatif_scenario(payload: ParseWhatIfRequest) -> ParseWhatIfResponse:
    api_key = _get_groq_api_key()
    agent_source = "deterministic_fallback"
    raw_updates = _fallback_parse_whatif(payload.query, payload.current_customer)

    if GROQ_AVAILABLE and Groq is not None and api_key:
        system_prompt = (
            "Translate the user's what-if customer scenario into updated numeric levers. "
            "Only modify fields mentioned or implied by the query; preserve current values for "
            "all other fields. Valid ranges: Complain (0 or 1), CashbackAmount (0 to 500), "
            "DaySinceLastOrder (0 to 30), SatisfactionScore (1 to 5). "
            "Return JSON only with keys: Complain, CashbackAmount, DaySinceLastOrder, SatisfactionScore."
        )
        user_payload = {
            "query": payload.query,
            "current_customer": {
                "Complain": payload.current_customer.get("Complain", 0),
                "CashbackAmount": payload.current_customer.get("CashbackAmount", 150),
                "DaySinceLastOrder": payload.current_customer.get("DaySinceLastOrder", 10),
                "SatisfactionScore": payload.current_customer.get("SatisfactionScore", 3),
            },
        }
        try:
            client = Groq(api_key=api_key, timeout=8.0)
            completion = client.chat.completions.create(
                model=GROQ_MODEL,
                temperature=0.0,
                max_tokens=800,
                response_format={"type": "json_object"},
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": json.dumps(user_payload)},
                ],
            )
            parsed = json.loads(completion.choices[0].message.content or "{}")
            if isinstance(parsed, dict) and parsed:
                raw_updates = parsed
                agent_source = "groq"
        except Exception as exc:
            print(f"Groq parse-whatif fallback: {exc}")
            agent_source = "deterministic_fallback"

    clamped = _clamp_customer_levers(payload.current_customer, raw_updates)
    prob = _predict_prob(clamped)
    risk_level = "High" if prob >= 0.65 else ("Medium" if prob >= 0.35 else "Low")
    prediction = {
        "churn_probability": round(prob, 4),
        "churn_prediction": int(prob >= 0.5),
        "risk_level": risk_level,
    }
    parsed_levers = {
        "Complain": clamped["Complain"],
        "CashbackAmount": clamped["CashbackAmount"],
        "DaySinceLastOrder": clamped["DaySinceLastOrder"],
        "SatisfactionScore": clamped["SatisfactionScore"],
    }
    summary = (
        f"Updated Complain={parsed_levers['Complain']}, "
        f"CashbackAmount={parsed_levers['CashbackAmount']}, "
        f"DaySinceLastOrder={parsed_levers['DaySinceLastOrder']}, "
        f"SatisfactionScore={parsed_levers['SatisfactionScore']} "
        f"({round(prob * 100, 1)}% {risk_level} risk)."
    )

    return ParseWhatIfResponse(
        parsed_levers=parsed_levers,
        prediction=prediction,
        agent_source=agent_source,
        summary=summary,
    )


def _sanitize_chat_text(text: str) -> str:
    cleaned = str(text or "").replace("\u2014", ", ").replace("—", ", ").replace("!", ".")
    cleaned = re.sub(r"[ \t]+", " ", cleaned)
    cleaned = re.sub(r"\n{3,}", "\n\n", cleaned)
    return cleaned.strip()


def _fallback_chat_reply(
    messages: List[Any],
    page_context: str | None = None,
    live_metrics: Dict[str, Any] | None = None,
) -> str:
    last_user = ""
    for msg in reversed(messages):
        if msg.role == "user":
            last_user = msg.content.lower()
            break

    metrics_note = ""
    if live_metrics and live_metrics.get("churn_probability") is not None:
        prob_pct = round(float(live_metrics["churn_probability"]) * 100, 1)
        metrics_note = (
            f" On your current view ({page_context or '/'}), the active session shows "
            f"{prob_pct}% churn risk (Complain={live_metrics.get('Complain')}, "
            f"CashbackAmount=₹{live_metrics.get('CashbackAmount')}, "
            f"DaySinceLastOrder={live_metrics.get('DaySinceLastOrder')})."
        )

    if "campaign" in last_user or "broad" in last_user or "compare" in last_user or "different" in last_user:
        return (
            "Broad campaign tools rely on static segments and blanket discount journeys, "
            "whereas Causal Churn Lab computes the smallest per-customer counterfactual change "
            "across Complain, CashbackAmount, and DaySinceLastOrder before any credit is issued. "
            "In our dataset, resolving Complain from 1 to 0 lowers churn rate from 32.5% to 11.0% "
            "without adding blanket discounts." + metrics_note
        )
    if "margin" in last_user or "discount" in last_user or "counterfactual" in last_user:
        return (
            "DiCE counterfactual search keeps customer demographics fixed and searches only the "
            "three actionable levers to find the cheapest flip below churn threshold, prioritizing "
            "complaint resolution (Complain 1 to 0) ahead of extra cashback spend. "
            "For example, Customer #2244 drops from 93.6% to 8.5% risk by resolving Complain "
            "alone with CashbackAmount unchanged at 145.90." + metrics_note
        )
    if "data" in last_user or "start" in last_user or "schema" in last_user:
        return (
            "You need eight fields per customer record: Complain, CashbackAmount, "
            "DaySinceLastOrder, Tenure, SatisfactionScore, WarehouseToHome, PreferedOrderCat, "
            "and MaritalStatus. You can test the workflow immediately in /simulator or book "
            "implementation support via /demo." + metrics_note
        )
    if "price" in last_user or "pricing" in last_user or "plan" in last_user or "cost" in last_user:
        return (
            "Causal Churn Lab offers three transparent D2C tiers: Starter at ₹4,999/mo, "
            "Growth at ₹14,999/mo, and Scale at ₹39,999/mo. Book a walkthrough at /demo to "
            "review volume fit for your store." + metrics_note
        )

    return (
        "Causal Churn Lab combines XGBoost churn probability scoring, DiCE minimum-cost "
        "counterfactual interventions, and Groq retention briefs across /simulator, /shop, "
        "and /demo. Plans start at ₹4,999/mo (Starter), ₹14,999/mo (Growth), and "
        "₹39,999/mo (Scale)." + metrics_note
    )


@app.post("/agent/chat", response_model=AgentChatResponse)
def agent_chat(payload: AgentChatRequest) -> AgentChatResponse:
    recent_messages = payload.messages[-10:]
    fallback_reply = _fallback_chat_reply(
        recent_messages,
        payload.page_context,
        payload.live_metrics,
    )

    api_key = _get_groq_api_key()
    if not GROQ_AVAILABLE or Groq is None or not api_key:
        return AgentChatResponse(reply=fallback_reply, agent_source="deterministic_fallback")

    metrics_context = (
        json.dumps(payload.live_metrics)
        if payload.live_metrics
        else "None active on this route."
    )

    system_prompt = (
        "You are the product and retention assistant for Causal Churn Lab, a counterfactual "
        "customer retention engine for D2C e-commerce teams.\n"
        "Strict grounding facts:\n"
        "- Core scoring: XGBoost churn probability classifier over Complain, CashbackAmount, "
        "DaySinceLastOrder, Tenure, SatisfactionScore, WarehouseToHome, PreferedOrderCat, and MaritalStatus.\n"
        "- Intervention engine: DiCE counterfactual search (with deterministic what-if fallback) that "
        "prioritizes resolving Complain 1 -> 0 before recommending cashback spend.\n"
        "- Verified dataset benchmarks: customers with Complain=1 churn at 32.5% vs 11.0% for Complain=0; "
        "Customer #2244 drops from 93.6% to 8.5% churn risk when Complain changes from 1 to 0 at 145.90 cashback.\n"
        "- Product surfaces: /simulator (what-if workbench and natural-language parser), /shop "
        "(live storefront retention intervention demo), /demo (walkthrough booking), /privacy (privacy policy).\n"
        "- Pricing: Starter ₹4,999/mo, Growth ₹14,999/mo, Scale ₹39,999/mo.\n"
        f"- Visitor current route: {payload.page_context or '/'}\n"
        f"- Live page metrics: {metrics_context}\n"
        "Rules: Reference live_metrics exact numbers when provided. Never invent customer testimonials, "
        "fake case studies, or unverified metrics. Keep replies concise (2 to 4 sentences), direct, "
        "in proper sentence case, with zero em dashes, zero exclamation marks, and no marketing hype."
    )

    groq_messages = [{"role": "system", "content": system_prompt}]
    for m in recent_messages:
        groq_messages.append({"role": m.role, "content": m.content})

    try:
        client = Groq(api_key=api_key, timeout=10.0)
        completion = client.chat.completions.create(
            model=GROQ_MODEL,
            temperature=0.2,
            max_tokens=700,
            messages=groq_messages,
        )
        raw_reply = completion.choices[0].message.content or ""
        cleaned = _sanitize_chat_text(raw_reply)
        if not cleaned:
            return AgentChatResponse(reply=fallback_reply, agent_source="deterministic_fallback")
        return AgentChatResponse(reply=cleaned, agent_source="groq")
    except Exception as exc:
        print(f"Groq agent-chat fallback: {exc}")
        return AgentChatResponse(reply=fallback_reply, agent_source="deterministic_fallback")
