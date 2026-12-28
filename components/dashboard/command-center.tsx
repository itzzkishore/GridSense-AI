"use client"

import { useState, useEffect, useCallback } from "react"
import {
  Cpu,
  Globe,
  ArrowRight,
  Signal,
  RefreshCw,
  Cloud,
  AlertCircle,
  CheckCircle2,
  Database,
  Layers,
  Activity,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { useNavigationStore } from "@/lib/store/navigation-store"
import { fetchAvailableRegions, type RegionInfoDTO } from "@/lib/services/forecast-service"

interface WeatherPayload {
  temperature: number
  humidity: number
  windSpeed: number
  cloudCover: number
  condition: string
  fetchedAt: string
  source: "openweather" | "simulated_fallback"
  isSimulated: boolean
  warning?: string
}

interface BackendHealthPayload {
  status: string
  backend: string
  health?: {
    model_loaded?: boolean
    database_connected?: boolean | null
    forecast_inference_available?: boolean
    degraded_reasons?: string[]
  } | null
}

const WEATHER_CITIES = [
  { id: "chennai", label: "Chennai (TNEB)", lat: 13.0827, lon: 80.2707 },
  { id: "madurai", label: "Madurai (TNEB)", lat: 9.9252, lon: 78.1198 },
  { id: "coimbatore", label: "Coimbatore (TNEB)", lat: 11.0168, lon: 76.9558 },
]

const STAGE_31_BENCHMARKS = [
  { method: "Persistence baseline", mape: "19.61%", mae: "2,455.7", rmse: "3,024.7", q90: "—" },
  { method: "Seasonal naive (24h)", mape: "2.12%", mae: "265.6", rmse: "331.6", q90: "—", highlight: true },
  { method: "Stored SOUTH_TN_TNEB (.bak)", mape: "2.54%", mae: "329.8", rmse: "402.4", q90: "77.3%" },
  { method: "Diagnostic V2 Residual XGBoost", mape: "2.12%", mae: "266.3", rmse: "332.6", q90: "90.9%" },
]

export function CommandCenter() {
  const { setActiveTab } = useNavigationStore()
  const [loading, setLoading] = useState(true)
  const [backendHealth, setBackendHealth] = useState<BackendHealthPayload | null>(null)
  const [regions, setRegions] = useState<RegionInfoDTO[]>([])
  const [regionsError, setRegionsError] = useState<string | null>(null)
  const [selectedCityId, setSelectedCityId] = useState("chennai")
  const [weather, setWeather] = useState<WeatherPayload | null>(null)
  const [weatherError, setWeatherError] = useState<string | null>(null)
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null)

  const selectedCity = WEATHER_CITIES.find((c) => c.id === selectedCityId) ?? WEATHER_CITIES[0]

  const fetchWeather = useCallback(async (lat: number, lon: number) => {
    setWeatherError(null)
    try {
      const r = await fetch(`/api/weather?lat=${lat}&lon=${lon}`)
      const body = await r.json()
      if (!r.ok) throw new Error(body?.message || `Weather error (${r.status})`)
      setWeather(body as WeatherPayload)
    } catch (err) {
      setWeather(null)
      setWeatherError(err instanceof Error ? err.message : "Weather unavailable.")
    }
  }, [])

  const refreshAll = useCallback(async () => {
    setLoading(true)
    setRegionsError(null)
    setWeatherError(null)

    const [healthRes, regionsRes, weatherRes] = await Promise.allSettled([
      fetch("/api/forecast").then((r) => r.json()),
      fetchAvailableRegions(),
      fetch(`/api/weather?lat=${selectedCity.lat}&lon=${selectedCity.lon}`).then(async (r) => {
        const body = await r.json()
        if (!r.ok) throw new Error(body?.message || `Weather error (${r.status})`)
        return body as WeatherPayload
      }),
    ])

    if (healthRes.status === "fulfilled") {
      setBackendHealth(healthRes.value)
    } else {
      setBackendHealth({ status: "unavailable", backend: "unavailable", health: null })
    }

    if (regionsRes.status === "fulfilled") {
      setRegions(regionsRes.value.regions || [])
    } else {
      setRegions([])
      setRegionsError(
        regionsRes.reason instanceof Error
          ? regionsRes.reason.message
          : "Model discovery endpoint unavailable."
      )
    }

    if (weatherRes.status === "fulfilled") {
      setWeather(weatherRes.value)
    } else {
      setWeather(null)
      setWeatherError(
        weatherRes.reason instanceof Error
          ? weatherRes.reason.message
          : "Weather unavailable."
      )
    }

    setLastSyncedAt(new Date().toISOString())
    setLoading(false)
  }, [selectedCity.lat, selectedCity.lon])

  useEffect(() => {
    refreshAll()
  }, [refreshAll])

  const handleCityChange = (cityId: string) => {
    setSelectedCityId(cityId)
    const city = WEATHER_CITIES.find((c) => c.id === cityId)
    if (city) {
      fetchWeather(city.lat, city.lon)
    }
  }

  const isModelReady = Boolean(backendHealth?.health?.model_loaded || regions.length > 0)
  const isApiOnline = backendHealth?.backend !== "unavailable"
  const apiStatusLabel = !backendHealth
    ? "CHECKING"
    : !isApiOnline
      ? "OFFLINE"
      : isModelReady
        ? "ONLINE"
        : "DEGRADED"

  return (
    <div className="space-y-6 animate-fade-in p-1">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-(--border-default) pb-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl border border-[rgba(45,212,191,0.28)] flex items-center justify-center bg-[rgba(6,182,212,0.10)]">
            <Signal className="w-6 h-6 text-[#22d3ee]" />
          </div>
          <div>
            <h1 className="text-[11px] font-black uppercase tracking-[0.2em] text-(--text-primary) flex items-center gap-2">
              GRIDSENSE_AI //{" "}
              <span
                className={cn(
                  apiStatusLabel === "ONLINE"
                    ? "text-(--grid-nominal)"
                    : apiStatusLabel === "DEGRADED"
                      ? "text-(--accent-warning)"
                      : apiStatusLabel === "OFFLINE"
                        ? "text-(--grid-critical)"
                        : "text-(--text-muted)"
                )}
              >
                API_{apiStatusLabel}
              </span>
            </h1>
            <div className="flex flex-wrap items-center gap-4 text-[9px] font-black text-(--text-muted) uppercase mt-1 tracking-widest">
              <span className="flex items-center gap-1.5">
                <Globe className="w-3 h-3" /> {regions.length} XGBOOST {regions.length === 1 ? "MODEL" : "MODELS"} DISCOVERED
              </span>
              <span>
                LAST_SYNC: {lastSyncedAt ? lastSyncedAt.split("T")[1].split(".")[0] + " UTC" : "—"}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={refreshAll}
            disabled={loading}
            className="px-3 py-2 rounded-lg border border-[rgba(45,212,191,0.16)] bg-[rgba(16,31,46,0.78)] hover:border-[rgba(52,211,153,0.42)] text-[9px] font-black uppercase tracking-widest text-(--text-primary) flex items-center gap-1.5 transition-all"
          >
            <RefreshCw className={cn("w-3 h-3", loading && "animate-spin")} />
            REFRESH
          </button>
          <button
            onClick={() => setActiveTab("dashboard")}
            className="px-4 py-2 rounded-lg aurora-cta text-[9px] font-black uppercase tracking-widest transition-all flex items-center gap-2"
          >
            UPLOAD CSV &amp; FORECAST <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Top Row: Real Backend Health + Live OpenWeather + Discovered Models */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Real Backend Health */}
        <section className="lg:col-span-4 glass-panel rounded-xl border border-[rgba(45,212,191,0.16)] p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-(--border-default) pb-2.5">
            <Activity className="w-4 h-4 text-(--accent-primary)" />
            <h2 className="text-[10px] font-black text-(--text-primary) uppercase tracking-widest">
              Backend Health (Live)
            </h2>
          </div>

          <div className="space-y-3 text-[10px] font-black uppercase tracking-widest">
            <div className="flex items-center justify-between p-2.5 rounded-lg border border-[rgba(45,212,191,0.16)] bg-[rgba(16,31,46,0.78)]">
              <span className="text-(--text-muted)">FastAPI Service</span>
              <span
                className={
                  backendHealth?.backend === "unavailable"
                    ? "text-(--grid-critical)"
                    : "text-(--grid-nominal)"
                }
              >
                {backendHealth?.backend === "unavailable" ? "OFFLINE" : "ONLINE"}
              </span>
            </div>

            <div className="flex items-center justify-between p-2.5 rounded-lg border border-[rgba(45,212,191,0.16)] bg-[rgba(16,31,46,0.78)]">
              <span className="text-(--text-muted)">XGBoost Engine</span>
              <span
                className={
                  backendHealth?.health?.model_loaded || regions.length > 0
                    ? "text-(--grid-nominal)"
                    : "text-(--accent-warning)"
                }
              >
                {backendHealth?.health?.model_loaded
                  ? "LOADED"
                  : regions.length > 0
                    ? "READY"
                    : "UNVERIFIED"}
              </span>
            </div>

            <div className="flex items-center justify-between p-2.5 rounded-lg border border-[rgba(45,212,191,0.16)] bg-[rgba(16,31,46,0.78)]">
              <span className="text-(--text-muted) flex items-center gap-1.5">
                <Database className="w-3 h-3" /> Supabase DB
              </span>
              <span
                className={
                  backendHealth?.health?.database_connected === false
                    ? "text-(--text-muted)"
                    : "text-(--grid-nominal)"
                }
              >
                {backendHealth?.health?.database_connected === false
                  ? "OPTIONAL (OFF)"
                  : backendHealth?.health?.database_connected === null
                    ? "CONFIGURED"
                    : "—"}
              </span>
            </div>
          </div>

          <p className="text-[9px] text-(--text-muted) leading-relaxed">
            Direct CSV inference runs end-to-end without requiring a database. When Supabase is configured, uploads and forecasts persist automatically.
          </p>
        </section>

        {/* Discovered XGBoost Models */}
        <section className="lg:col-span-4 glass-panel rounded-xl border border-[rgba(45,212,191,0.16)] p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-(--border-default) pb-2.5">
            <Cpu className="w-4 h-4 text-(--accent-primary)" />
            <h2 className="text-[10px] font-black text-(--text-primary) uppercase tracking-widest">
              XGBoost Model Registry
            </h2>
          </div>

          {regionsError ? (
            <div className="text-[10px] font-bold text-(--accent-danger) flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{regionsError}</span>
            </div>
          ) : regions.length === 0 ? (
            <p className="text-[10px] font-black uppercase tracking-widest text-(--text-muted)">
              {loading ? "Discovering models..." : "No model artifacts found."}
            </p>
          ) : (
            <div className="space-y-3">
              {regions.map((region) => (
                <div
                  key={region.region_code}
                  className="p-3 border border-(--border-default) bg-(--surface-elevated) space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-black uppercase tracking-widest text-(--text-primary) flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-(--grid-nominal)" />
                      {region.region_code}
                    </span>
                    <span className="px-1.5 py-0.5 rounded-md text-[8px] font-black uppercase bg-[rgba(16,185,129,0.12)] border border-[rgba(16,185,129,0.35)] text-[#10b981]">
                      {region.status}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[9px] font-mono text-(--text-muted)">
                    <span>{region.is_default ? "Default model" : "Regional model"}</span>
                    <span>
                      {typeof region.metrics?.test_mape === "number"
                        ? `Meta MAPE: ${region.metrics.test_mape.toFixed(2)}%`
                        : "96-step direct"}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          <p className="text-[9px] text-(--text-muted) leading-relaxed">
            Each regional artifact runs 96 direct XGBoost regressors (15-min steps across 24 hours) with Q10–Q90 split conformal bounds.
          </p>
        </section>

        {/* Live OpenWeather */}
        <section className="lg:col-span-4 glass-panel rounded-xl border border-[rgba(45,212,191,0.16)] p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-(--border-default) pb-2.5 gap-2">
            <div className="flex items-center gap-2">
              <Cloud className="w-4 h-4 text-(--accent-primary)" />
              <h2 className="text-[10px] font-black text-(--text-primary) uppercase tracking-widest">
                Live Weather
              </h2>
            </div>
            {weather && (
              <span
                className={cn(
                  "px-2 py-0.5 rounded-md text-[8px] font-black uppercase border",
                  weather.isSimulated
                    ? "bg-[rgba(245,158,11,0.12)] border-[rgba(245,158,11,0.35)] text-[#f59e0b]"
                    : "bg-[rgba(16,185,129,0.12)] border-[rgba(16,185,129,0.35)] text-[#10b981]"
                )}
              >
                {weather.isSimulated ? "SIMULATED FALLBACK" : "OPENWEATHER LIVE"}
              </span>
            )}
          </div>

          <div>
            <label htmlFor="overview-weather-city" className="sr-only">
              Select weather city
            </label>
            <select
              id="overview-weather-city"
              name="weatherCity"
              value={selectedCityId}
              onChange={(e) => handleCityChange(e.target.value)}
              className="w-full px-3 py-2 bg-(--surface-elevated) border border-(--border-default) text-[10px] font-black uppercase tracking-widest text-(--text-primary) focus:outline-none"
            >
              {WEATHER_CITIES.map((city) => (
                <option key={city.id} value={city.id} className="bg-(--surface) text-(--text-primary)">
                  {city.label}
                </option>
              ))}
            </select>
          </div>

          {weatherError ? (
            <div className="text-[10px] font-bold text-(--accent-danger) flex items-start gap-1.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{weatherError}</span>
            </div>
          ) : weather ? (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
              <div className="p-2.5 rounded-lg border border-[rgba(45,212,191,0.16)] bg-[rgba(16,31,46,0.78)]">
                  <span className="text-[8px] font-black text-(--text-muted) uppercase">Temp</span>
                  <p className="text-sm font-black text-(--text-primary) data-mono">
                    {weather.temperature}°C
                  </p>
                </div>
              <div className="p-2.5 rounded-lg border border-[rgba(45,212,191,0.16)] bg-[rgba(16,31,46,0.78)]">
                  <span className="text-[8px] font-black text-(--text-muted) uppercase">Cloud</span>
                  <p className="text-sm font-black text-(--text-primary) data-mono">
                    {weather.cloudCover}%
                  </p>
                </div>
              <div className="p-2.5 rounded-lg border border-[rgba(45,212,191,0.16)] bg-[rgba(16,31,46,0.78)]">
                  <span className="text-[8px] font-black text-(--text-muted) uppercase">Humidity</span>
                  <p className="text-sm font-black text-(--text-primary) data-mono">
                    {weather.humidity}%
                  </p>
                </div>
              <div className="p-2.5 rounded-lg border border-[rgba(45,212,191,0.16)] bg-[rgba(16,31,46,0.78)]">
                  <span className="text-[8px] font-black text-(--text-muted) uppercase">Wind</span>
                  <p className="text-sm font-black text-(--text-primary) data-mono">
                    {weather.windSpeed} m/s
                  </p>
                </div>
              </div>
              <p className="text-[9px] font-black uppercase tracking-widest text-(--text-muted)">
                Condition: <span className="text-(--text-primary)">{weather.condition}</span>
              </p>
              {weather.warning && (
                <p className="text-[9px] text-(--accent-warning) font-medium leading-snug">
                  {weather.warning}
                </p>
              )}
            </div>
          ) : (
            <p className="text-[10px] text-(--text-muted) font-black uppercase">Loading weather...</p>
          )}
        </section>
      </div>

      {/* Bottom Row: Pipeline Architecture + Honest ML Benchmark Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 glass-panel border border-(--border-default) p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-(--border-default) pb-2.5">
            <Layers className="w-4 h-4 text-(--accent-primary)" />
            <h2 className="text-[10px] font-black text-(--text-primary) uppercase tracking-widest">
              Forecasting Pipeline
            </h2>
          </div>

          <ol className="space-y-2.5 text-[10px]">
            {[
              { step: "01", title: "Strict CSV Validation", desc: "672 consecutive 15-min rows (7 days), ordering & NaN checks" },
              { step: "02", title: "Feature Engineering", desc: "21 lag, rolling-window, and cyclical calendar features" },
              { step: "03", title: "Direct Multi-Horizon XGBoost", desc: "96 separate regressors (1 per 15-min step across 24 hours)" },
              { step: "04", title: "Conformal Uncertainty Bands", desc: "Split conformal Q10–Q90 prediction intervals rendered interactively" },
            ].map((item) => (
              <li
                key={item.step}
                className="flex items-start gap-3 p-2.5 border border-(--border-default) bg-(--surface-elevated)"
              >
                <span className="font-mono font-black text-(--accent-primary) shrink-0">
                  {item.step}
                </span>
                <div>
                  <p className="font-black uppercase tracking-wider text-(--text-primary)">
                    {item.title}
                  </p>
                  <p className="text-(--text-muted) text-[9px] mt-0.5">{item.desc}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="lg:col-span-7 glass-panel border border-(--border-default) p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-(--border-default) pb-2.5">
            <h2 className="text-[10px] font-black text-(--text-primary) uppercase tracking-widest">
              Honest ML Evaluation (SOUTH_TN_TNEB, Stage 3.1)
            </h2>
            <span className="text-[8px] font-black uppercase tracking-widest text-(--text-muted)">
              n = 2,464 held-out test rows
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[10px] font-mono">
              <thead>
                <tr className="border-b border-(--border-default) text-(--text-muted) uppercase text-[9px]">
                  <th className="py-2 pr-3">Method</th>
                  <th className="py-2 px-3 text-right">MAPE</th>
                  <th className="py-2 px-3 text-right">MAE (MW)</th>
                  <th className="py-2 px-3 text-right">RMSE (MW)</th>
                  <th className="py-2 pl-3 text-right">Q90 Cov.</th>
                </tr>
              </thead>
              <tbody>
                {STAGE_31_BENCHMARKS.map((row) => (
                  <tr
                    key={row.method}
                    className={cn(
                      "border-b border-(--border-default)/50",
                      row.highlight && "bg-(--accent-primary)/5"
                    )}
                  >
                    <td className="py-2.5 pr-3 font-sans font-bold text-(--text-primary)">
                      {row.method}
                    </td>
                    <td className="py-2.5 px-3 text-right text-(--text-primary)">{row.mape}</td>
                    <td className="py-2.5 px-3 text-right text-(--text-muted)">{row.mae}</td>
                    <td className="py-2.5 px-3 text-right text-(--text-muted)">{row.rmse}</td>
                    <td className="py-2.5 pl-3 text-right text-[#22d3ee]">{row.q90}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="text-[9px] text-(--text-muted) leading-relaxed">
            Evaluated on an unverified recovered 6-month Tamil Nadu dataset (17,472 rows, chronological splits with 96-step purge gaps). Residual learning reduced MAE by 19.2% over the stored artifact and calibrated empirical Q90 coverage to 90.9%.
          </p>
        </section>
      </div>
    </div>
  )
}
