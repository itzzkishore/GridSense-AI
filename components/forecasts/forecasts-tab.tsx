"use client"

import { useState, useMemo, useEffect, useCallback } from "react"
import { ForecastChart } from "@/components/charts"
import {
  Download,
  RefreshCw,
  Zap,
  Activity,
  TrendingDown,
  AlertCircle,
  ChevronDown,
  FileText,
  Layers,
  Database,
  Cpu,
} from "lucide-react"
import { cn } from "@/lib/utils"
import {
  usePlantSessionStore,
  calculateInferenceMetrics,
} from "@/lib/store/plant-session-store"
import {
  fetchPersistedForecast,
  fetchForecast,
  ForecastApiError,
} from "@/lib/services/forecast-service"

const HORIZON_OPTIONS = [
  { value: 6, label: "06H" },
  { value: 12, label: "12H" },
  { value: 24, label: "24H" },
]

export function ForecastsTab() {
  const [hydrated, setHydrated] = useState(false)
  const [selectedHorizon, setSelectedHorizon] = useState(24)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [refreshError, setRefreshError] = useState<string | null>(null)
  const [showExportMenu, setShowExportMenu] = useState(false)

  const store = usePlantSessionStore()

  useEffect(() => {
    usePlantSessionStore.persist.rehydrate()
    setHydrated(true)
  }, [])

  const {
    forecastInitialized,
    plantName,
    regionCode,
    forecastData,
    forecastMetadata,
    csvData,
    setForecastHorizon,
    initializeForecast,
    lastUploadId,
  } = store

  const isPersistedXGBoost =
    forecastMetadata?.source === "xgboost" && forecastMetadata?.persisted === true

  const filteredForecastData = useMemo(() => {
    if (!forecastData) return []
    const pointsToShow = selectedHorizon * 4
    return forecastData.slice(0, Math.min(forecastData.length, pointsToShow))
  }, [forecastData, selectedHorizon])

  const loadStats = useMemo(() => {
    if (!filteredForecastData.length) {
      return { peak: 0, avg: 0, min: 0, energyMwh: 0 }
    }
    const values = filteredForecastData.map((p) => p.output_mw)
    const sum = values.reduce((acc, v) => acc + v, 0)
    return {
      peak: Math.round(Math.max(...values)),
      avg: Math.round(sum / values.length),
      min: Math.round(Math.min(...values)),
      energyMwh: Math.round(sum * 0.25),
    }
  }, [filteredForecastData])

  const handleHorizonChange = (hours: number) => {
    setSelectedHorizon(hours)
    setForecastHorizon(hours)
  }

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true)
    setRefreshError(null)

    try {
      const activeRegion = forecastMetadata?.region_code || regionCode || "SOUTH_TN_TNEB"
      const resp = isPersistedXGBoost
        ? await fetchPersistedForecast(activeRegion, 24)
        : csvData && csvData.length > 0
          ? await fetchForecast(
              "load",
              1,
              24,
              csvData.map((r) => ({ timestamp: String(r.timestamp), output_mw: Number(r.output_mw) })),
              activeRegion
            )
          : await fetchPersistedForecast(activeRegion, 24)

      const metrics = calculateInferenceMetrics(resp.forecast, 1, resp.metadata)
      initializeForecast(resp.forecast, metrics, resp.metadata, lastUploadId)
    } catch (err) {
      if (err instanceof ForecastApiError) {
        setRefreshError(`[${err.code}] ${err.message}`)
      } else {
        setRefreshError(err instanceof Error ? err.message : "Failed to refresh forecast.")
      }
    } finally {
      setIsRefreshing(false)
    }
  }, [csvData, forecastMetadata, initializeForecast, isPersistedXGBoost, lastUploadId, regionCode])

  const handleExportCSV = () => {
    if (!filteredForecastData.length) return
    const datasetSlug = (plantName || regionCode || "gridsense").replace(/\s+/g, "_")
    const headers = "timestamp,output_mw,q10,q50,q90\n"
    const rows = filteredForecastData
      .map(
        (row) =>
          `${row.timestamp},${row.output_mw.toFixed(2)},${row.q10.toFixed(2)},${row.q50.toFixed(2)},${row.q90.toFixed(2)}`
      )
      .join("\n")
    const blob = new Blob([headers + rows], { type: "text/csv" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `${datasetSlug}_forecast.csv`
    a.click()
    URL.revokeObjectURL(url)
    setShowExportMenu(false)
  }

  if (!hydrated) return null

  if (!forecastInitialized) {
    return (
      <div className="h-[70vh] flex flex-col items-center justify-center text-center">
        <div className="w-16 h-16 border border-(--border-default) flex items-center justify-center mb-6">
          <Layers className="w-8 h-8 text-(--text-muted)" />
        </div>
        <h2 className="text-[10px] font-black uppercase tracking-widest text-(--text-primary) mb-2">
          NO_ACTIVE_FORECAST
        </h2>
        <p className="text-[10px] text-(--text-muted) max-w-sm uppercase font-black tracking-widest">
          Upload historical CSV data via the Upload &amp; Predict tab to run XGBoost inference.
        </p>
      </div>
    )
  }

  const nominalIntervalLabel =
    forecastMetadata?.interval_label || "Q10–Q90 (nominal 90% conformal)"
  const intervalKpiValue =
    typeof forecastMetadata?.confidence === "number"
      ? `${Math.round(forecastMetadata.confidence * 100)}%`
      : "—"

  return (
    <div className="space-y-6 animate-fade-in p-1">
      {/* Provenance Banner */}
      <div
        className={cn(
          "p-3 border flex flex-wrap items-center justify-between gap-2 text-[10px] font-black uppercase tracking-widest",
          isPersistedXGBoost
            ? "border-(--accent-success) bg-(--accent-success)/10 text-(--text-primary)"
            : "border-(--accent-primary) bg-(--accent-primary)/10 text-(--text-primary)"
        )}
      >
        <div className="flex items-center gap-2">
          {isPersistedXGBoost ? (
            <Database className="w-4 h-4 text-(--accent-success)" />
          ) : (
            <Cpu className="w-4 h-4 text-(--accent-primary)" />
          )}
          <span>
            {isPersistedXGBoost
              ? `REAL XGBOOST LOAD FORECAST · REGION: ${forecastMetadata?.region_code} · PERSISTED IN SUPABASE`
              : `REAL XGBOOST LOAD FORECAST · REGION: ${forecastMetadata?.region_code} · DIRECT CSV (NOT PERSISTED)`}
          </span>
        </div>
        {forecastMetadata?.latest_data_timestamp && (
          <span className="text-[9px] text-(--text-muted)">
            LATEST DATA: {forecastMetadata.latest_data_timestamp}
          </span>
        )}
      </div>

      {/* Refresh Error */}
      {refreshError && (
        <div className="p-3 border border-(--accent-danger) bg-(--accent-danger)/10 flex items-center gap-2 text-[10px] font-black text-(--text-primary)">
          <AlertCircle className="w-4 h-4 text-(--accent-danger) shrink-0" />
          <span>{refreshError}</span>
        </div>
      )}

      {/* Stage 3.1 Model Evaluation Disclaimer */}
      {forecastMetadata?.region_code === "SOUTH_TN_TNEB" && (
        <div className="p-2.5 border border-(--border-default) bg-(--surface-elevated) text-[9px] font-bold text-(--text-muted)">
          Model evaluation note: Stored <span className="text-(--text-primary)">SOUTH_TN_TNEB</span> artifact was trained on an unverified 6-month CSV; independent evaluation measured 2.54% MAPE (vs 2.12% seasonal-naive 24h) and 77.3% empirical Q90 coverage (below nominal 90%). Experimental V2 residual models are not promoted to production.
        </div>
      )}

      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-(--border-default) pb-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 border border-(--accent-primary) flex items-center justify-center bg-(--accent-primary)/5">
            <Cpu className="w-6 h-6 text-(--accent-primary)" />
          </div>
          <div>
            <h2 className="text-[10px] font-black uppercase tracking-widest text-(--text-primary)">
              {forecastMetadata?.model_name || forecastMetadata?.model_type || "XGBOOST"} //{" "}
              {forecastMetadata?.region_code || regionCode}
            </h2>
            <p className="text-[9px] text-(--text-muted) font-black uppercase mt-0.5 tracking-widest">
              DATASET: {plantName || "Uploaded CSV"} · TZ: {forecastMetadata?.timezone || "UTC"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="w-10 h-10 border border-(--border-default) flex items-center justify-center text-(--text-primary) hover:border-(--accent-primary) transition-all"
            aria-label="Refresh forecast"
          >
            <RefreshCw className={cn("w-4 h-4", isRefreshing && "animate-spin text-(--accent-primary)")} />
          </button>

          <div className="relative">
            <button
              onClick={() => setShowExportMenu(!showExportMenu)}
              className="px-4 h-10 border border-(--border-default) bg-(--surface-elevated) flex items-center gap-2 text-[10px] font-black uppercase tracking-widest hover:border-(--text-primary) transition-all"
            >
              <Download className="w-3 h-3" /> EXPORT_CSV <ChevronDown className="w-3 h-3" />
            </button>

            {showExportMenu && (
              <div className="absolute right-0 top-full mt-2 z-50 min-w-[180px] glass-panel border border-(--border-default) overflow-hidden">
                <button
                  onClick={handleExportCSV}
                  className="w-full px-4 py-3 text-left text-[9px] font-black uppercase tracking-widest flex items-center gap-3 hover:bg-(--accent-primary)/10 text-(--text-primary)"
                >
                  <FileText className="w-3.5 h-3.5 text-(--text-muted)" /> DOWNLOAD_CSV
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Control Grid */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 border border-(--border-default) p-1 bg-(--surface-elevated)">
            {HORIZON_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                onClick={() => handleHorizonChange(opt.value)}
                className={cn(
                  "px-3 py-1.5 text-[9px] font-black tracking-widest transition-all",
                  selectedHorizon === opt.value
                    ? "bg-(--accent-primary) text-(--text-inverted)"
                    : "text-(--text-muted) hover:text-(--text-primary)"
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <span className="text-[9px] font-black uppercase tracking-widest text-(--text-muted)">
            {filteredForecastData.length} × 15-min steps
          </span>
        </div>

        <div className="flex items-center gap-6 px-4 py-2 bg-(--surface-elevated) border border-(--border-default)">
          <div className="flex items-center gap-2">
            <Zap className="w-3.5 h-3.5 text-(--accent-warning)" />
            <div>
              <span className="text-[8px] font-black text-(--text-muted) uppercase block">PEAK_LOAD</span>
              <span className="text-[10px] font-black text-(--text-primary) data-mono">
                {loadStats.peak.toLocaleString()} MW
              </span>
            </div>
          </div>
          <div className="w-px h-6 bg-(--border-default)" />
          <div className="flex items-center gap-2">
            <Activity className="w-3.5 h-3.5 text-(--accent-primary)" />
            <div>
              <span className="text-[8px] font-black text-(--text-muted) uppercase block">AVG_LOAD</span>
              <span className="text-[10px] font-black text-(--text-primary) data-mono">
                {loadStats.avg.toLocaleString()} MW
              </span>
            </div>
          </div>
          <div className="w-px h-6 bg-(--border-default)" />
          <div className="flex items-center gap-2">
            <TrendingDown className="w-3.5 h-3.5 text-(--grid-nominal)" />
            <div>
              <span className="text-[8px] font-black text-(--text-muted) uppercase block">MIN_LOAD</span>
              <span className="text-[10px] font-black text-(--text-primary) data-mono">
                {loadStats.min.toLocaleString()} MW
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Forecast Chart */}
      <div className="glass-panel border border-(--border-default) p-6 md:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-(--accent-primary)" />
            <h3 className="text-[10px] font-black text-(--text-primary) uppercase tracking-widest">
              XGBoost_Load_Forecast_Horizon ({selectedHorizon}h)
            </h3>
          </div>
          <div className="flex items-center gap-4 text-[8px] font-black text-(--text-muted) uppercase tracking-widest">
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-1 bg-(--accent-primary) opacity-30" /> {nominalIntervalLabel}
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-1 bg-(--accent-primary)" /> XGBOOST_LOAD_PREDICTION
            </div>
          </div>
        </div>
        {filteredForecastData.length > 0 ? (
          <ForecastChart
            data={filteredForecastData}
            showConfidenceBands={true}
            height={400}
            color="var(--accent-primary)"
            enableBrush={false}
          />
        ) : (
          <div className="h-[400px] flex flex-col items-center justify-center text-center text-(--text-muted)">
            <AlertCircle className="w-8 h-8 mb-2" />
            <p className="text-[10px] font-black uppercase tracking-widest">
              No forecast points loaded in memory. Click refresh to re-run from backend.
            </p>
          </div>
        )}
      </div>

      {/* Summary KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "PEAK_LOAD", value: loadStats.peak.toLocaleString(), unit: "MW", color: "text-(--text-primary)" },
          { label: "MIN_LOAD", value: loadStats.min.toLocaleString(), unit: "MW", color: "text-(--text-primary)" },
          { label: "ENERGY_YIELD", value: loadStats.energyMwh.toLocaleString(), unit: "MWh", color: "text-(--accent-primary)" },
          {
            label: "NOMINAL_CONFORMAL_Q90",
            value: intervalKpiValue,
            unit: "Q10–Q90",
            color: "text-(--grid-nominal)",
          },
        ].map((metric, i) => (
          <div
            key={i}
            className="glass-panel border border-(--border-default) bg-(--surface-elevated) p-5 text-center"
          >
            <p className="text-[9px] font-black text-(--text-muted) uppercase tracking-widest mb-2">
              {metric.label}
            </p>
            <p className={cn("text-xl data-mono font-black tracking-widest mb-1", metric.color)}>
              {metric.value}
            </p>
            <p className="text-[9px] font-black text-(--text-muted) uppercase">{metric.unit}</p>
          </div>
        ))}
      </div>

      {/* Run Metadata */}
      <div className="p-4 border border-(--border-default) bg-(--surface-elevated) grid grid-cols-1 md:grid-cols-3 gap-3 text-[9px] font-black uppercase tracking-widest text-(--text-muted)">
        <div>
          GENERATED: <span className="text-(--text-primary)">{forecastMetadata?.generated_at || "—"}</span>
        </div>
        <div>
          HISTORY SAMPLES:{" "}
          <span className="text-(--text-primary)">{forecastMetadata?.history_samples ?? "—"}</span>
        </div>
        <div>
          PERSISTED:{" "}
          <span className="text-(--text-primary)">
            {forecastMetadata?.persisted ? "YES (SUPABASE)" : "NO"}
          </span>
        </div>
      </div>
    </div>
  )
}
