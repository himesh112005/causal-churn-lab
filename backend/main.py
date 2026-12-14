import os
import struct
import tempfile
from typing import Any, Dict, List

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

from schemas import (
    CounterfactualOption,
    CounterfactualRequest,
    CounterfactualResponse,
    PredictRequest,
)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH = os.getenv("MODEL_PATH", os.path.join(BASE_DIR, "artifacts", "churn_pipeline.joblib"))
CUSTOMERS_PATH = os.getenv("CUSTOMERS_PATH", os.path.join(BASE_DIR, "artifacts", "high_risk_customers.csv"))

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
