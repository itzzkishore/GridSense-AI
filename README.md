# GridSense AI

A focused, interview-ready electricity load forecasting platform for **Tamil Nadu (`SOUTH_TN_TNEB`)** highlighting four real, end-to-end working components:

1. **Overview** — Live FastAPI health reporting, XGBoost model discovery, **OpenWeather** integration (Chennai, Madurai, Coimbatore), pipeline architecture, and honest ML benchmark table.
2. **Upload & Predict** — Validated 15-minute CSV ingestion running direct **XGBoost** inference (`SOUTH_TN_TNEB`).
3. **Forecasts** — Direct **96-step (24-hour)** electricity load forecast with **Q10–Q90 conformal uncertainty intervals** and CSV export.
4. **AI Grid Assistant** — Floating chat (`>_`) powered by **Groq** (`openai/gpt-oss-120b`).

---

## How the ML Pipeline Works

```text
672 consecutive 15-min observations (7 days: timestamp, output_mw)
  → Strict validation (ordering, duplicates, gaps, NaN/Inf, ISO-8601 UTC timestamps)
  → 21 engineered lag, rolling, and calendar features
  → 96 direct XGBoost regressors (1 per 15-min step across 24 hours)
  → Split conformal Q10–Q90 uncertainty interval margins
  → FastAPI JSON response → Interactive Next.js waveform chart
```

- **Region supported:** `SOUTH_TN_TNEB` (`Asia/Kolkata`, `xgboost_model_SOUTH_TN_TNEB.joblib.bak`, 78.93 MB via Git LFS)
- **Zero silent mock fallbacks:** Short or invalid CSVs return explicit HTTP `400`/`422` errors.

---

## Honest ML Evaluation Summary

Evaluated on a recovered, **unverified** 6-month Tamil Nadu dataset (`17,472` rows, strict chronological splits with 96-step purge gaps, held-out test `n = 2,464`):

| Method | MAPE (%) | MAE (MW) | RMSE (MW) | Q90 Coverage |
|---|---:|---:|---:|---:|
| Persistence baseline | `19.61%` | `2,455.7` | `3,024.7` | — |
| **Seasonal naive (24h)** | **`2.12%`** | **`265.6`** | **`331.6`** | — |
| Existing `SOUTH_TN_TNEB.joblib.bak` | `2.54%` | `329.8` | `402.4` | `77.3%` |
| Diagnostic V2 Residual XGBoost + Weather | `2.12%` | `266.3` | `332.6` | `90.9%` |

- Residual learning cut MAE by **19.2%** vs the original artifact and achieved well-calibrated **90.9%** empirical Q90 coverage (and beat the 24h baseline at the 15-minute horizon: `1.75%` vs `2.11%`).

---

## Sample Test CSVs

Two clearly labeled synthetic CSVs are included in `sample_test_data/` for quick UI testing:

- `SYNTHETIC_SOUTH_TN_TNEB_672rows_TEST.csv` — valid 7-day curve (`Asia/Kolkata`)
- `SYNTHETIC_SHORT_INVALID_100rows_TEST.csv` — intentionally too short (verifies HTTP `400` rejection)

*(Synthetic CSVs verify pipeline execution, not real-world forecast accuracy.)*

---

## Local Setup

```powershell
# 1. Frontend
npm.cmd ci
npm.cmd run dev

# 2. Backend (Python 3.10)
cd backend
py -3.10 -m venv venv
.\venv\Scripts\pip.exe install -r requirements.txt
.\venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Open `http://localhost:3000`.

### Deployment (Vercel + Railway)
- **Backend (Railway):** Build from repo root using `backend/Dockerfile`. Set `OPENWEATHER_API_KEY`, `GROQ_API_KEY`, `GROQ_MODEL=openai/gpt-oss-120b`, and `CORS_ORIGINS=["https://<your-vercel-domain>"]`. Verify Git LFS pulled the full `78.93 MB` model binary.
- **Frontend (Vercel):** Set `NEXT_PUBLIC_API_URL`, `GROQ_API_KEY`, `GROQ_MODEL=openai/gpt-oss-120b`, and either Supabase keys **or** `NEXT_PUBLIC_PUBLIC_DEMO_MODE=true` for a stateless public recruiter demo.
