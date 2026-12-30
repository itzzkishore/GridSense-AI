<div align="center">

<h1>GridSense AI — Tamil Nadu Short-Term Electricity Load Forecasting</h1>

<p>
  <strong>AI focused, production-minded load forecasting platform for Tamil Nadu (<code>SOUTH_TN_TNEB</code>) built with 96 direct XGBoost regressors, conformal Q10–Q90 uncertainty intervals, FastAPI, Next.js 15, live OpenWeather telemetry, and a Groq LLM grid assistant.</strong>
</p>

<p>
  <sub><em>Portfolio edition streamlined from my published final-year EEE capstone (<a href="https://github.com/itzzkishore/PowerCast-AI">PowerCast AI</a>) — zero mock tabs, zero simulated telemetry, and a single Tamil Nadu model.</em></sub>
</p>

<p>
  <img src="https://img.shields.io/badge/Python-3.10-0C203A?style=for-the-badge&logo=python&logoColor=white" alt="Python 3.10">
  <img src="https://img.shields.io/badge/XGBoost-3.2.0-0F766E?style=for-the-badge" alt="XGBoost 3.2.0">
  <img src="https://img.shields.io/badge/FastAPI-0.115.0-0F766E?style=for-the-badge&logo=fastapi&logoColor=white" alt="FastAPI 0.115.0">
  <img src="https://img.shields.io/badge/Next.js-15.5.31-0C203A?style=for-the-badge&logo=nextdotjs&logoColor=22D3EE" alt="Next.js 15.5.31">
  <img src="https://img.shields.io/badge/TypeScript-5-153052?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/Groq_LLM-gpt--oss--120b-10B981?style=for-the-badge" alt="Groq LLM">
  <img src="https://img.shields.io/badge/Docker-Railway_%2B_Vercel-0C203A?style=for-the-badge&logo=docker&logoColor=22D3EE" alt="Docker">
</p>
<p>
  <a href="https://gridsenseai-three.vercel.app">
    <img src="https://img.shields.io/badge/Live_Demo-gridsenseai--three.vercel.app-10B981?style=for-the-badge&logo=vercel&logoColor=white" alt="Live Demo">
  </a>
</p>

<p>
  <a href="https://gridsenseai-three.vercel.app"><strong>🚀 Live App</strong></a> •
  <a href="#application-screenshots">Screenshots</a> •
  <a href="#project-overview">Overview</a> •
  <a href="#system-architecture">Architecture</a> •
  <a href="#xgboost-model-architecture">XGBoost Details</a> •
  <a href="#model-evaluation-results">ML Results</a> •
  <a href="#sample-test-datasets">Test CSVs</a> •
  <a href="#quick-start">Quick Start</a> •
  <a href="#deployment">Deployment</a> •
  <a href="#limitations">Limitations</a>
</p>

</div>

---

## Application Screenshots

<div align="center">

<img src="assets/screenshots/01-overview.png" alt="GridSense AI Overview Dashboard" width="96%">
<p><em><strong>Overview:</strong> Live FastAPI service health, single-region Tamil Nadu (<code>SOUTH_TN_TNEB</code>) XGBoost model registry, live <strong>OpenWeather</strong> telemetry (Chennai / Madurai / Coimbatore), 4-step pipeline overview, and honest Stage 3.1 ML benchmark table.</em></p>

</div>

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="assets/screenshots/02-upload-predict.png" alt="GridSense AI Upload & Predict CSV dropzone" width="100%">
      <p><sub><strong>Upload &amp; Predict:</strong> Validated 672-row 15-minute CSV dropzone, optional weather feature suggestions, and one-click direct XGBoost inference (zero Supabase dependency required).</sub></p>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="assets/screenshots/03-ai-chat-drawer.png" alt="GridSense AI floating Groq chat drawer" width="100%">
      <p><sub><strong>AI Grid Assistant (<code>&gt;_</code>):</strong> Floating frosted-glass terminal powered by <strong>Groq</strong> (<code>openai/gpt-oss-120b</code>) tailored to GridSense AI's exact 3-tab workflow and Tamil Nadu grid patterns.</sub></p>
    </td>
  </tr>
</table>

---

## Project Overview

**GridSense AI** forecasts Tamil Nadu (`SOUTH_TN_TNEB`, `IST / UTC+5:30`) regional electricity load **24 hours ahead** at **15-minute resolution** (`96` direct forecast steps) from **7 days** (`672` consecutive observations) of historical demand data.

Key engineering highlights:
- **Zero Mock Clutter:** Focused exclusively on 3 real tabs (**Overview**, **Upload & Predict**, **Forecasts**) + the floating **Groq AI Assistant**. All simulated frequency charts, mock plant CRUD, and static scenario catalogs from the original capstone edition were removed.
- **Direct Multi-Horizon ML Pipeline:** 96 horizon-specific XGBoost regressors (`SOUTH_TN_TNEB`) across 21 engineered lag, rolling, and cyclical calendar features (`78.93 MiB` via Git LFS).
- **Strict Validation & Honest Errors:** Rejects missing columns (`HTTP 422`), short windows (`HTTP 400`), duplicates, gaps, and non-finite values with **zero silent mock fallbacks**. Supports both `YYYY-MM-DD HH:MM:SS` and ISO-8601 UTC timestamps with milliseconds (`.000Z`).
- **Conformal Uncertainty Intervals:** Outputs `Q10`–`Q90` uncertainty bounds around every predicted 15-minute step.
- **Live Integrations:** Real **OpenWeather** telemetry (`Chennai`, `Madurai`, `Coimbatore`) and **Groq LLM** (`openai/gpt-oss-120b`) chat.
- **Security-First Auth:** Fails closed in production by default; includes an explicit opt-in `NEXT_PUBLIC_PUBLIC_DEMO_MODE=true` flag for stateless recruiter demos without Supabase.

---

## System Architecture

```mermaid
flowchart LR
    classDef fe fill:#0B1621,stroke:#22D3EE,stroke-width:2px,color:#F0FDF4
    classDef api fill:#0F766E,stroke:#10B981,stroke-width:1.5px,color:#F0FDF4
    classDef ml fill:#0B2545,stroke:#2DD4BF,stroke-width:2px,color:#F0FDF4
    classDef ext fill:#101F2E,stroke:#94A3B8,stroke-width:1.5px,color:#F0FDF4

    UI["Next.js 15 Dashboard<br/>(TypeScript + Recharts)"]:::fe --> API["FastAPI Backend<br/>Validation &amp; Routing"]:::api
    API --> FE["21-Feature Pipeline<br/>(672 × 15-min window)"]:::ml
    FE --> XGB["96 XGBoost Regressors<br/>+ Conformal Q10–Q90"]:::ml
    XGB --> API
    API --> UI
    UI --> GROQ["Groq LLM<br/>(openai/gpt-oss-120b)"]:::ext
    UI --> WX["OpenWeather API<br/>(Live TN Weather)"]:::ext
    API -. "Optional" .-> SB["Supabase<br/>(Postgres + Auth + RLS)"]:::ext
```

---

## XGBoost Model Architecture

Each `SOUTH_TN_TNEB` artifact stores **96 independent XGBoost regressors** (one specialist model per 15-minute horizon `h = 1..96`, covering 24 hours):

| Feature Group | Count | Features |
|---|---:|---|
| **Load Lags** | `4` | `lag_1h` (4 steps), `lag_6h` (24 steps), `lag_24h` (96 steps), `lag_168h` (672 steps) |
| **Rolling Statistics** | `4` | `rolling_mean_24h`, `rolling_std_24h`, `rolling_mean_168h`, `rolling_std_168h` |
| **Cyclical / Calendar** | `8` | `hour_sin`, `hour_cos`, `dow_sin`, `dow_cos`, `month_sin`, `month_cos`, `is_weekend`, `is_peak_hour` |
| **Weather Slots** | `5` | `temperature`, `humidity`, `wind_speed`, `cloud_cover`, `irradiance` *(optional in CSV)* |
| **Total** | **`21`** | Standardized using train-only means/stds (zero-variance features safely zero-centered) |

---

## Model Evaluation Results

Diagnostic benchmark executed in [`backend/ml/experiments/run_stage3_1_diagnostic.py`](backend/ml/experiments/run_stage3_1_diagnostic.py) ([`results.json`](backend/ml/experiments/stage3_1_v2_diagnostic/results.json)) on a recovered, **unverified** 6-month Tamil Nadu dataset (`17,472` consecutive 15-min rows, `2024-01-01` → `2024-06-30`, `16,704` supervised windows).

> **Dataset Provenance Warning:** This diagnostic CSV is **not** verified TANTRANSCO/TNEB utility telemetry. Results are reported strictly for reproducible engineering benchmarking.

### 1. Purged Chronological Splits (`96`-step / 24h Purge Gap)

| Split | Samples | UTC Anchor Start | UTC Anchor End |
|---|---:|---|---|
| `train` | `10,670` | `2024-01-08T00:00Z` | `2024-04-28T03:15Z` |
| `val` | `1,641` | `2024-04-29T03:30Z` | `2024-05-16T05:30Z` |
| `calib` *(conformal only)* | `1,641` | `2024-05-17T05:45Z` | `2024-06-03T07:45Z` |
| **`test` *(held-out once)*** | **`2,464`** | **`2024-06-04T08:00Z`** | **`2024-06-29T23:45Z`** |

### 2. Master Benchmark Comparison (`n = 2,464` Test Windows)

| Method | MAPE (%) | MAE (MW) | RMSE (MW) | Q90 Cov. |
|---|---:|---:|---:|---:|
| Persistence baseline | `19.61%` | `2,455.7` | `3,024.7` | — |
| **Seasonal naive (24h)** | **`2.12%`** | **`265.6`** | **`331.6`** | — |
| Seasonal naive (168h) | `2.16%` | `270.7` | `334.7` | — |
| Existing `SOUTH_TN_TNEB.joblib.bak` | `2.54%` | `329.8` | `402.4` | `77.3%` |
| Diagnostic V2 Residual XGBoost (no wx) | `2.12%` | `266.5` | `332.7` | **`91.0%`** |
| **Diagnostic V2 Residual XGBoost (+ wx)** | **`2.12%`** | **`266.3`** | **`332.6`** | **`90.9%`** |

- Residual learning (`target = load[t+h] - load[t+h-96]`) + split conformal calibration cut MAE by **19.2%** vs. the original artifact, improved `Q90` coverage from **`77.3%` → `90.9%`**, and beat `seasonal_naive_24h` at the `15m` horizon (`1.75%` vs. `2.11%`).

---

## Sample Test Datasets

Clearly labeled synthetic CSVs in `sample_test_data/` for quick UI & pipeline testing *(synthetic curves verify pipeline execution, not real-world forecast accuracy)*:

| File | Schema | Date Range | Avg Load |
|---|---|---|---:|
| `SYNTHETIC_SOUTH_TN_TNEB_672rows_TEST.csv` | Basic (`3` cols) | 7 days (15-min) | — |
| `SYNTHETIC_TN_NORMAL_SUMMER_APR2025_672rows_TEST.csv` | Basic (`3` cols) | `2025-04-07` → `2025-04-13` | `12,722 MW` |
| `SYNTHETIC_TN_NORMAL_MONSOON_NOV2025_672rows_TEST.csv` | Basic (`3` cols) | `2025-11-10` → `2025-11-17` | `10,246 MW` |
| `SYNTHETIC_TN_NORMAL_WINTER_JAN2026_672rows_TEST.csv` | Basic (`3` cols) | `2026-01-12` → `2026-01-19` | `10,939 MW` |
| `SYNTHETIC_TN_WEATHER_SUMMER_MAY2025_672rows_TEST.csv` | Full + Weather (`8` cols) | `2025-05-05` → `2025-05-12` | `13,195 MW` |
| `SYNTHETIC_TN_WEATHER_SWMONSOON_AUG2025_672rows_TEST.csv` | Full + Weather (`8` cols) | `2025-08-18` → `2025-08-25` | `11,151 MW` |
| `SYNTHETIC_TN_WEATHER_SPRING_MAR2026_672rows_TEST.csv` | Full + Weather (`8` cols) | `2026-03-02` → `2026-03-09` | `11,927 MW` |
| `SYNTHETIC_SHORT_INVALID_100rows_TEST.csv` | Intentionally invalid | `100` rows (HTTP `400` test) | — |

---

## Repository Structure

```text
GridSense-AI/
├── app/                         # Next.js 15 App Router pages & API routes (/api/chat, /api/weather, /api/forecast)
├── assets/screenshots/          # README UI screenshots
├── components/
│   ├── charts/                  # Recharts forecast waveform & tooltip
│   ├── chat/                    # Floating Groq AI terminal drawer
│   ├── dashboard/               # Overview & Upload & Predict views
│   ├── data/                    # Upload feedback & data quality indicators
│   ├── forecasts/               # 24h waveform, horizon toggles & CSV export
│   └── layout/                  # Frosted glass navbar & active TN model badge
├── lib/                         # API client, Zustand stores, CSV parser/validator, Supabase helpers
├── sample_test_data/            # 8 clearly labeled synthetic test CSVs
├── __tests__/                   # Frontend Jest suites (19 tests across 5 suites)
├── backend/
│   ├── app/
│   │   ├── api/                 # FastAPI routes
│   │   ├── core/                # Config, JWT/JWKS auth, Supabase client
│   │   ├── models/              # Single SOUTH_TN_TNEB XGBoost .joblib.bak (78.93 MiB, Git LFS)
│   │   └── services/            # Model registry, DataSanitizer, MLInferenceService
│   ├── ml/                      # Training, evaluation & Stage 3.1 diagnostic experiment
│   ├── tests/                   # Backend pytest suites (74 tests)
│   ├── Dockerfile               # FastAPI + XGBoost container ($PORT-aware for Railway)
│   └── requirements.txt         # Pinned Python 3.10 dependencies
├── supabase/                    # Optional SQL schema & RLS security migrations
└── Dockerfile                   # Next.js container (npm ci)
```

---

## Quick Start

### Prerequisites
- **Node.js** 18+
- **Python 3.10**
- **Git LFS** (downloads the `78.93 MiB` `SOUTH_TN_TNEB` model)

```powershell
# 1. Clone with Git LFS
git clone https://github.com/itzzkishore/GridSense-AI.git
cd GridSense-AI
git lfs pull

# 2. Frontend (copy .env.local.example -> .env.local first)
npm.cmd ci
npm.cmd run dev

# 3. Backend (copy backend/.env.example -> backend/.env first)
cd backend
py -3.10 -m venv venv
.\venv\Scripts\pip.exe install -r requirements.txt
.\venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Open **`http://localhost:3000`**.

### Verification Suite
```powershell
npx.cmd tsc --noEmit
npm.cmd test -- --watchAll=false
cd backend; .\venv\Scripts\python.exe -m pytest -q
```

---

## Deployment

### Railway (Backend — `backend/Dockerfile`)
- Build context: repo root · Dockerfile path: `backend/Dockerfile` (binds `${PORT:-8000}` automatically).
- Environment variables: `OPENWEATHER_API_KEY`, `GROQ_API_KEY`, `GROQ_MODEL=openai/gpt-oss-120b`, `CORS_ORIGINS=["https://<your-vercel-domain>"]`.
- Verify in Railway logs that Git LFS pulled the full `78.93 MiB` model binary (not a ~130-byte LFS pointer file).

### Vercel (Frontend)
- Set `NEXT_PUBLIC_API_URL=https://<your-railway-domain>`, `GROQ_API_KEY`, and `GROQ_MODEL=openai/gpt-oss-120b`.
- Set either live **Supabase** keys **or** `NEXT_PUBLIC_PUBLIC_DEMO_MODE=true` for a stateless public recruiter demo (no database or private user data).

---

## Limitations

- **Fixed 24-hour direct horizon (no live 15-min SCADA stream):** Real continuous rolling updates require a live grid telemetry feed; recursive rollouts are intentionally avoided to preserve conformal calibration.
- **Unverified dataset provenance:** The recovered Tamil Nadu diagnostic CSV is not verified TANTRANSCO/TNEB utility telemetry.
- **Default fail-closed production auth:** Unless `NEXT_PUBLIC_PUBLIC_DEMO_MODE=true` is explicitly set, production routes require configured Supabase credentials.

---

<div align="center">
  <sub>Built by <a href="https://github.com/itzzkishore">Kishorekumar S</a> · Portfolio Edition of <a href="https://github.com/itzzkishore/PowerCast-AI">PowerCast AI</a> (2026)</sub>
</div>
