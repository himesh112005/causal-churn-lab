# Customer Churn Causal & What-If Simulator

A lightweight churn prediction and actionable "What-If" retention simulator built for low-storage local setups.

## Architecture
- **Colab / Artifacts**: High-risk customer sample (`high_risk_customers.csv`) and churn pipeline (`churn_pipeline.joblib`) placed in `backend/artifacts/`.
- **Backend (`backend/`)**: FastAPI service (`main.py`, `schemas.py`) with `/health`, `/customers`, `/predict`, and `/counterfactuals` (DiCE counterfactuals + responsive local fallback).
- **Frontend (`frontend/`)**: Zero-bloat static `index.html` simulator connecting to `http://127.0.0.1:8000` to test levers (`Complain`, `CashbackAmount`, `DaySinceLastOrder`).

## Run Locally
1. Start FastAPI backend:
   ```bash
   cd backend
   uvicorn main:app --reload
