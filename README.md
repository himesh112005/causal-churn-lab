# Customer Churn Causal & What-If Simulator (`causal-churn-lab`)

An end-to-end customer churn prediction, causal/counterfactual retention simulation, and exploratory data analysis project designed for a lightweight, low-storage local setup with a FastAPI backend and a minimal Next.js (App Router) + React frontend using plain global CSS.

---

## 1. Dataset Overview & Schema

This project uses the **E-Commerce Customer Churn Analysis** dataset from Kaggle (`shriyashjagtap/e-commerce-customer-churn-analysis`, [Kaggle Dataset](https://www.kaggle.com/datasets/shriyashjagtap/e-commerce-customer-churn-analysis)), with `Churn` / `Churn_Actual` as the churn target and `Customer_Id` for customer lookup. High-risk customer samples are stored in `backend/artifacts/high_risk_customers.csv` alongside model artifacts in `backend/artifacts/`.

### Key Features & Actionable Levers
- **Actionable What-If / Counterfactual Levers:**
  - `Complain` (`0` = No complaint, `1` = Has complaint)
  - `CashbackAmount` (cashback value offered/received)
  - `DaySinceLastOrder` (days elapsed since the customer's most recent order)
- **Customer & Behavioral Context Features:**
  - `Tenure` (customer relationship duration)
  - `SatisfactionScore` (customer satisfaction rating)
  - `WarehouseToHome` (distance between warehouse and customer)
  - `PreferedOrderCat` (preferred order category)
  - `MaritalStatus` (customer marital status)
  - `NumberOfDeviceRegistered` & `NumberOfAddress` (present in exploratory numeric correlation views)

### Low-Storage & Version-Mismatch Resilience
- A `scikit-learn` (`1.6.1` vs `1.9.0`) and `xgboost` cross-version serialization mismatch is handled cleanly on the backend without touching Colab or downgrading local packages: `_load_artifact_pipeline` extracts and loads the saved XGBoost model from `churn_pipeline.joblib` (`artifact_joblib`), and automatically falls back to a local pipeline (`local_fallback_xgb`) from `high_risk_customers.csv` if the artifact is unavailable.
- DiCE (`dice-ml`) generates counterfactual retention options across the actionable levers (`Complain`, `CashbackAmount`, `DaySinceLastOrder`), with a deterministic what-if fallback when needed.

---

## 2. Exploratory & Training Graphs Breakdown

### A. Correlation Heatmap (`Churn` vs. Numeric Features)
Shows linear relationships across numeric columns and correlation with `Churn`:
- **`Tenure` vs. `Churn` (`-0.35`):** Longer tenure is associated with lower churn risk—newer customers are more vulnerable to churning early.
- **`Complain` vs. `Churn` (`+0.26`):** Complaints correlate positively with churn—unresolved or occurring complaints raise churn likelihood.
- **`CashbackAmount` vs. `Churn` (`-0.16`) & `DaySinceLastOrder` vs. `Churn` (`-0.16`):** Both show mild negative linear correlation with churn in the correlation matrix, indicating non-linear / segment effects beyond simple linear correlation.
- **`Tenure` vs. `CashbackAmount` (`+0.45`):** Longer-tenured customers tend to see higher cashback values.

![Correlation Heatmap (Target: Churn)](graph%20image%20of%20dataset/download%20%284%29.png)

### B. Pattern Graphs (Actionable Levers by Churn)
- **`Complain` Churn Rate:** Customers with `Complain = 1` exhibit roughly **3x** the churn rate (~`32.5%`) of customers with `Complain = 0` (~`11%`), making complaint resolution a primary retention lever.

![Pattern: Churn Rate by Complain](graph%20image%20of%20dataset/download%20%283%29.png)

- **`CashbackAmount` by Churn (`0` vs. `1`):** Boxplot comparison shows churned customers (`1`) generally have a slightly lower median cashback than non-churned customers (`0`), supporting targeted cashback incentives in what-if simulations.

![Pattern: CashbackAmount by Churn](graph%20image%20of%20dataset/download%20%282%29.png)

- **`DaySinceLastOrder` by Churn (`0` vs. `1`):** Boxplot comparison highlights differences in spread and upper-tail outliers across churn groups, reinforcing why non-linear tree models and counterfactual search are used alongside linear checks.

![Pattern: DaySinceLastOrder by Churn](graph%20image%20of%20dataset/download%20%281%29.png)

### C. XGBoost Training Curve (Train vs. Validation LogLoss)
- **Fit Assessment:** Both training (~`0.43` down to ~`0.18`) and validation (~`0.43` down to ~`0.23`) log-loss decrease across boosting rounds without validation loss curving upward, indicating no severe underfitting or runaway overfitting.
- **Tuning Takeaway:** A modest train–validation gap emerges in later rounds (~60–100 iterations), so keeping tree counts moderate (`~60–80` estimators) helps maintain balanced generalization.

![XGBoost Training vs Validation LogLoss](graph%20image%20of%20dataset/download.png)

---

## 3. Project Structure & Running Locally

```text
churn-causal-whatif/
├── backend/
│   ├── .env.example
│   ├── Dockerfile
│   ├── main.py
│   ├── requirements.txt
│   ├── schemas.py
│   └── artifacts/
│       ├── churn_pipeline.joblib
│       └── high_risk_customers.csv
├── frontend/
│   ├── app/
│   │   ├── components/
│   │   │   ├── DemoRequestForm.js
│   │   │   ├── LandingClient.js
│   │   │   ├── ShopClient.js
│   │   │   └── SimulatorClient.js
│   │   ├── demo/
│   │   │   └── page.js
│   │   ├── docs/
│   │   │   └── page.js
│   │   ├── guides/
│   │   │   └── page.js
│   │   ├── privacy/
│   │   │   └── page.js
│   │   ├── shop/
│   │   │   └── page.js
│   │   ├── simulator/
│   │   │   └── page.js
│   │   ├── globals.css
│   │   ├── layout.js
│   │   ├── page.js
│   │   ├── robots.js
│   │   └── sitemap.js
│   ├── components/
│   │   ├── CausalAssistant.js
│   │   └── Navbar.js
│   ├── .env.example
│   ├── eslint.config.mjs
│   ├── next.config.mjs
│   ├── package-lock.json
│   └── package.json
├── graph image of dataset/
│   ├── download.png
│   ├── download (1).png
│   ├── download (2).png
│   ├── download (3).png
│   └── download (4).png
└── README.md
```

### Start the Backend API
```bash
cd backend
uvicorn main:app --reload
```
- Health check: `http://127.0.0.1:8000/health`
- Endpoints: `/customers`, `/predict`, `/counterfactuals`, `/agent/retention-brief`, `/agent/parse-whatif`, `/agent/chat`

### Start the Next.js Frontend
```bash
cd frontend
npm install
npm run dev
```
- Open `http://localhost:3000` in your web browser while the FastAPI backend is running (`NEXT_PUBLIC_API_URL` defaults to `http://127.0.0.1:8000`).
- Routes:
  - `/` — **Causal Churn Lab** product landing page with live `/health` API inspection and counterfactual case overview.
  - `/simulator` — Interactive what-if simulator to select high-risk customers, adjust `Complain`, `CashbackAmount`, and `DaySinceLastOrder`, compute live churn probability (`/predict`), and view retention counterfactuals (`/counterfactuals`).
  - `/shop` — Demo e-commerce storefront preview showing live churn risk updates when resolving support complaints or simulating reorders.
  - `/docs` — API reference, storefront integration guide, and dataset methodology.
  - `/guides` — D2C retention playbook covering complaint resolution, minimum viable cashback, and holdout measurement.
  - `/demo` — Walkthrough scheduling page with validated demo request form (also embedded on `/`).
  - `/privacy` — Privacy policy detailing walkthrough inquiry handling, simulator telemetry, retention, and contact information.
