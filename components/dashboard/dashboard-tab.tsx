"use client"

import { useState, useCallback, useMemo, useEffect } from "react"
import { NeuCard } from "@/components/ui/neu-card"
import { NeuButton } from "@/components/ui/neu-button"
import {
  TrendingUp,
  Upload,
  FileCheck,
  X,
  AlertCircle,
  AlertTriangle,
  Info,
  RefreshCw,
  Database,
  Cpu,
  ShieldCheck,
  Rocket,
} from "lucide-react"
import { cn } from "@/lib/utils"
import {
  parseCSV,
  validateCSV,
  getDataSummary,
  MIN_XGBOOST_HISTORY_SAMPLES,
  type CSVParseResult,
} from "@/lib/utils/csv-parser"
import {
  usePlantSessionStore,
  calculateInferenceMetrics,
} from "@/lib/store/plant-session-store"
import {
  fetchAvailableRegions,
  uploadCSVToBackend,
  fetchPersistedForecast,
  fetchForecast,
  ForecastApiError,
  type RegionInfoDTO,
} from "@/lib/services/forecast-service"
import { useModelStore, getTimezoneForRegion } from "@/lib/store/model-store"
import { UploadFeedbackPanel } from "@/components/data/upload-feedback-panel"
import { DataQualityIndicator } from "@/components/data/data-quality-indicator"
import { SystemIntelligenceStatus } from "@/components/dashboard/system-intelligence-status"
import { useNavigationStore } from "@/lib/store/navigation-store"

interface DashboardTabProps {
  onNavigateToForecasts: () => void
}

const FALLBACK_REGIONS = ["SOUTH_TN_TNEB"]

export function DashboardTab({ onNavigateToForecasts }: DashboardTabProps) {
  const [datasetLabel, setDatasetLabel] = useState("")
  const [selectedRegion, setSelectedRegion] = useState("SOUTH_TN_TNEB")
  const [availableRegions, setAvailableRegions] = useState<RegionInfoDTO[]>([])
  const [regionDiscoveryError, setRegionDiscoveryError] = useState<string | null>(null)
  const [databaseConnected, setDatabaseConnected] = useState<boolean | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [parseResult, setParseResult] = useState<CSVParseResult | null>(null)
  const [validationErrors, setValidationErrors] = useState<string[]>([])
  const [validationWarnings, setValidationWarnings] = useState<string[]>([])
  const [meetsMinHistory, setMeetsMinHistory] = useState(false)
  const [isInitializing, setIsInitializing] = useState(false)
  const [pipelineStage, setPipelineStage] = useState<string | null>(null)
  const [pipelineError, setPipelineError] = useState<{ code: string; message: string } | null>(null)
  const [hydrated, setHydrated] = useState(false)

  const store = usePlantSessionStore()
  const { setActiveTab } = useNavigationStore()
  const {
    setActiveRegion,
    setModelStatus,
    setDataQuality,
    setUploadFeedback,
    detectRegionFromCode,
  } = useModelStore()

  useEffect(() => {
    usePlantSessionStore.persist.rehydrate()
    setHydrated(true)
  }, [])

  // Query backend health (for Supabase availability) and model registry on mount
  useEffect(() => {
    let active = true

    fetch("/api/forecast")
      .then((r) => r.json())
      .then((data) => {
        if (!active) return
        setDatabaseConnected(data?.health?.database_connected ?? false)
      })
      .catch(() => {
        if (!active) return
        setDatabaseConnected(false)
      })

    fetchAvailableRegions()
      .then((res) => {
        if (!active) return
        setAvailableRegions(res.regions || [])
        setRegionDiscoveryError(null)
        const matching = (res.regions || []).find((r) => r.region_code === selectedRegion)
        if (matching) {
          setModelStatus(
            matching.status === "loaded" || matching.status === "available"
              ? "loaded"
              : matching.status === "invalid"
                ? "invalid"
                : "not_found"
          )
        } else if ((res.regions || []).length > 0) {
          setModelStatus("not_found")
        }
      })
      .catch((err) => {
        if (!active) return
        setRegionDiscoveryError(err instanceof Error ? err.message : "Backend unavailable")
        setModelStatus("unavailable")
      })

    return () => {
      active = false
    }
  }, [selectedRegion, setModelStatus])

  const {
    forecastInitialized,
    setPlantConfig,
    setRegionCode,
    uploadCSV,
    initializeForecast,
    clearSession,
    plantName: storedDatasetLabel,
    regionCode: storedRegionCode,
    forecastMetadata,
    inferenceMetrics,
  } = store

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(e.type === "dragenter" || e.type === "dragover")
  }, [])

  const processFile = async (selectedFile: File) => {
    setFile(selectedFile)
    setValidationErrors([])
    setValidationWarnings([])
    setPipelineError(null)
    if (!datasetLabel) {
      setDatasetLabel(selectedFile.name.replace(/\.csv$/i, "").replace(/_/g, " "))
    }

    const result = await parseCSV(selectedFile)
    setParseResult(result)

    const validation = validateCSV(result, "solar")
    setValidationErrors(validation.errors)
    // Suppress noisy warnings for optional weather columns not required by the regional load model
    const filteredWarnings = validation.warnings.filter(
      (w) => !/^optional column\b/i.test(w.trim())
    )
    setValidationWarnings(filteredWarnings)
    setMeetsMinHistory(validation.meetsMinHistory)

    // Detect region_code from CSV if present — reject mixed regions cleanly
    let effectiveRegion = selectedRegion
    if (result.data.length > 0 && result.columns.includes("region_code")) {
      const uniqueRegions = Array.from(
        new Set(
          result.data
            .map((r) => String(r.region_code ?? "").trim().toUpperCase())
            .filter(Boolean)
        )
      )
      if (uniqueRegions.length > 1) {
        setValidationErrors((prev) => [
          ...prev,
          `CSV contains multiple region codes (${uniqueRegions.join(", ")}). Upload one region per file.`,
        ])
      } else if (uniqueRegions.length === 1) {
        effectiveRegion = uniqueRegions[0]
        setSelectedRegion(uniqueRegions[0])
      }
    }

    const regionInfo = detectRegionFromCode(effectiveRegion)
    const knownInBackend = availableRegions.some((r) => r.region_code === effectiveRegion)
    setActiveRegion({
      ...regionInfo,
      timezone: getTimezoneForRegion(effectiveRegion),
    })
    setModelStatus(
      regionDiscoveryError
        ? "unavailable"
        : knownInBackend
          ? "loaded"
          : "not_found"
    )
    setUploadFeedback({
      detectedRegionCode: effectiveRegion,
      mappedTimezone: getTimezoneForRegion(effectiveRegion),
      pipelineSelected: knownInBackend ? "forecast" : "training",
      isNewRegion: !knownInBackend,
    })

    const totalCells = Math.max(1, result.data.length * Math.max(1, result.columns.length))
    const missingCells = result.data.reduce((acc, row) => {
      return acc + Object.values(row).filter((v) => v === null || v === undefined || v === "").length
    }, 0)
    const completeness = ((totalCells - missingCells) / totalCells) * 100

    setDataQuality({
      status:
        validation.missingIntervals === 0 && completeness >= 99
          ? "clean"
          : validation.missingIntervals > 0
            ? "minor_gaps_fixed"
            : "major_gaps_detected",
      completeness,
      missingValues: {},
      irregularIntervals: validation.missingIntervals,
      message: "",
    })
  }

  const handleDrop = useCallback(
    async (e: React.DragEvent) => {
      e.preventDefault()
      e.stopPropagation()
      setIsDragging(false)
      const droppedFile = e.dataTransfer.files[0]
      if (droppedFile?.name.toLowerCase().endsWith(".csv")) await processFile(droppedFile)
      else setValidationErrors(["Please upload a CSV file"])
    },
    [datasetLabel, selectedRegion, availableRegions, regionDiscoveryError]
  )

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0]
    if (selectedFile?.name.toLowerCase().endsWith(".csv")) await processFile(selectedFile)
    else if (selectedFile) setValidationErrors(["Please upload a CSV file"])
  }

  const clearFile = () => {
    setFile(null)
    setParseResult(null)
    setValidationErrors([])
    setValidationWarnings([])
    setPipelineError(null)
    setMeetsMinHistory(false)
  }

  /**
   * Primary action: direct 96-step XGBoost inference (no Supabase required).
   */
  const handleRunDirectXGBoost = async () => {
    if (!file || !parseResult || validationErrors.length > 0 || !meetsMinHistory) return
    const label = datasetLabel.trim() || file.name.replace(/\.csv$/i, "")

    setIsInitializing(true)
    setPipelineError(null)

    try {
      setPipelineStage(`Running direct XGBoost inference for ${selectedRegion}...`)
      const historicalPayload = parseResult.data.map((row) => ({
        timestamp: String(row.timestamp),
        output_mw: Number(row.output_mw),
      }))
      const forecastResp = await fetchForecast(
        "load",
        1,
        24,
        historicalPayload,
        selectedRegion
      )

      setPlantConfig("thermal", label, 1)
      setRegionCode(selectedRegion)
      uploadCSV(parseResult.data, file.name)

      const metrics = calculateInferenceMetrics(forecastResp.forecast, 1, forecastResp.metadata)
      setModelStatus("loaded")
      initializeForecast(forecastResp.forecast, metrics, forecastResp.metadata, null)
      onNavigateToForecasts()
    } catch (err) {
      if (err instanceof ForecastApiError) {
        setPipelineError({ code: err.code, message: err.message })
        if (err.code === "model_not_found") setModelStatus("not_found")
        if (err.code === "model_invalid") setModelStatus("invalid")
        if (err.code === "backend_unavailable") setModelStatus("unavailable")
      } else {
        setPipelineError({
          code: "direct_inference_failed",
          message: err instanceof Error ? err.message : "Direct XGBoost inference failed.",
        })
      }
    } finally {
      setPipelineStage(null)
      setIsInitializing(false)
    }
  }

  /**
   * Secondary action (only shown when Supabase DB is configured): upload, persist, and forecast.
   */
  const handleUploadAndPersist = async () => {
    if (!file || !parseResult || validationErrors.length > 0) return
    const label = datasetLabel.trim() || file.name.replace(/\.csv$/i, "")

    setIsInitializing(true)
    setPipelineError(null)

    try {
      setPipelineStage("Uploading & persisting CSV to Supabase via FastAPI...")
      const uploadResp = await uploadCSVToBackend(file, selectedRegion)

      setPipelineStage(`Running XGBoost load forecast (${selectedRegion})...`)
      const forecastResp = await fetchPersistedForecast(selectedRegion, 24)

      setPlantConfig("thermal", label, 1)
      setRegionCode(selectedRegion)
      uploadCSV(parseResult.data, file.name)

      const metrics = calculateInferenceMetrics(forecastResp.forecast, 1, forecastResp.metadata)
      setModelStatus("loaded")
      initializeForecast(forecastResp.forecast, metrics, forecastResp.metadata, uploadResp.id)
      onNavigateToForecasts()
    } catch (err) {
      if (err instanceof ForecastApiError) {
        setPipelineError({ code: err.code, message: err.message })
      } else {
        setPipelineError({
          code: "unexpected_error",
          message: err instanceof Error ? err.message : "Forecast pipeline failed.",
        })
      }
    } finally {
      setPipelineStage(null)
      setIsInitializing(false)
    }
  }

  const handleClearSession = () => {
    clearSession()
    setFile(null)
    setParseResult(null)
    setDatasetLabel("")
    setValidationErrors([])
    setValidationWarnings([])
    setPipelineError(null)
    setMeetsMinHistory(false)
  }

  const summary = parseResult ? getDataSummary(parseResult.data) : null
  const missingOptionalFeatures = useMemo(() => {
    if (!parseResult || parseResult.columns.length === 0) return []
    const cols = new Set(parseResult.columns.map((c) => c.trim().toLowerCase()))
    return ["temperature", "humidity", "cloud_cover", "wind_speed", "irradiance"].filter(
      (f) => !cols.has(f)
    )
  }, [parseResult])
  const isReadyToPredict = Boolean(
    file && parseResult && validationErrors.length === 0 && meetsMinHistory
  )
  const showPersistButton = databaseConnected === true

  const regionOptions = useMemo(() => {
    const codes = new Set<string>(FALLBACK_REGIONS)
    availableRegions.forEach((r) => codes.add(r.region_code))
    if (selectedRegion) codes.add(selectedRegion)
    return Array.from(codes)
  }, [availableRegions, selectedRegion])

  if (!hydrated) {
    return (
      <div className="h-[80vh] flex items-center justify-center text-(--text-muted)">
        Loading...
      </div>
    )
  }

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-(--text-primary)">
            {forecastInitialized ? "Forecast Session Active" : "Upload & Predict"}
          </h2>
          <p className="text-[10px] font-black uppercase tracking-widest text-(--text-muted)">
            {forecastInitialized
              ? `${storedDatasetLabel} · ${storedRegionCode} · ${forecastMetadata?.persisted ? "PERSISTED" : "DIRECT CSV"}`
              : "Select a grid region model and upload 672 consecutive 15-min observations (7 days)"}
          </p>
        </div>
        {forecastInitialized && (
          <NeuButton variant="ghost" size="sm" onClick={handleClearSession}>
            <RefreshCw className="w-4 h-4 mr-1" /> New Forecast
          </NeuButton>
        )}
      </div>

      {/* Backend connectivity notice */}
      {regionDiscoveryError && !forecastInitialized && (
        <div className="p-3 border border-(--accent-warning) bg-(--accent-warning)/10 flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-(--text-primary)">
          <AlertTriangle className="w-4 h-4 text-(--accent-warning) shrink-0" />
          <span>Backend unavailable: {regionDiscoveryError}. Real XGBoost inference requires FastAPI running.</span>
        </div>
      )}

      {/* Config + Upload */}
      {!forecastInitialized && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Region & Run Label */}
          <NeuCard variant="raised" padding="md" className="lg:col-span-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-(--border-default) pb-2.5">
              <Cpu className="w-4 h-4 text-(--accent-primary)" />
              <span className="text-[10px] font-black uppercase tracking-widest text-(--text-primary)">
                Model Configuration
              </span>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="grid-region"
                className="flex items-center justify-between text-[9px] font-black uppercase tracking-widest text-(--text-muted)"
              >
                <span>Grid Region / XGBoost Model</span>
                <span
                  className={cn(
                    availableRegions.some((r) => r.region_code === selectedRegion)
                      ? "text-(--grid-nominal)"
                      : "text-(--accent-warning)"
                  )}
                >
                  {regionDiscoveryError
                    ? "UNVERIFIED"
                    : availableRegions.some((r) => r.region_code === selectedRegion)
                      ? "MODEL AVAILABLE"
                      : "NO MODEL"}
                </span>
              </label>
              <select
                id="grid-region"
                name="gridRegion"
                value={selectedRegion}
                onChange={(e) => setSelectedRegion(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg bg-[rgba(16,31,46,0.78)] border border-[rgba(45,212,191,0.16)] text-[10px] font-black uppercase tracking-widest text-(--text-primary) focus:outline-none focus:border-[rgba(52,211,153,0.42)]"
              >
                {regionOptions.map((code) => {
                  const found = availableRegions.find((r) => r.region_code === code)
                  return (
                    <option key={code} value={code} className="bg-(--surface) text-(--text-primary)">
                      {code}
                      {found?.is_default ? " (default)" : ""}
                    </option>
                  )
                })}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="dataset-label"
                className="text-[9px] font-black uppercase tracking-widest text-(--text-muted) block"
              >
                Run / Dataset Label (optional)
              </label>
              <input
                id="dataset-label"
                name="datasetLabel"
                type="text"
                value={datasetLabel}
                onChange={(e) => setDatasetLabel(e.target.value)}
                placeholder="Auto-filled from CSV filename"
                className="w-full px-3 py-2.5 rounded-lg bg-[rgba(16,31,46,0.78)] border border-[rgba(45,212,191,0.16)] text-[10px] font-black uppercase tracking-widest text-(--text-primary) placeholder:text-(--text-subtle) focus:outline-none focus:border-[rgba(52,211,153,0.42)]"
              />
            </div>

            <div className="p-3 border border-(--border-default) bg-(--surface-elevated) space-y-1.5 text-[9px] text-(--text-muted) rounded-lg">
              <p className="font-black uppercase tracking-widest text-(--text-primary)">
                Expected CSV Schema
              </p>
              <p className="font-mono text-(--text-secondary)">timestamp, output_mw</p>
              <p className="text-[9px] text-(--text-muted)">
                Optional column: <span className="font-mono">region_code</span>
              </p>
              <p>
                Minimum <span className="text-(--text-primary) font-bold">{MIN_XGBOOST_HISTORY_SAMPLES}</span>{" "}
                consecutive 15-minute observations (7 days). Invalid or short files are explicitly rejected with HTTP 400.
              </p>
            </div>
          </NeuCard>

          {/* CSV Upload */}
          <NeuCard variant="raised" padding="md" className="lg:col-span-7 flex flex-col justify-between space-y-3">
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Upload className="w-4 h-4 text-(--accent-primary)" />
                  <span className="text-[10px] font-black uppercase tracking-widest text-(--text-primary)">
                    Upload Historical CSV
                  </span>
                </div>
                <span className="text-[9px] font-black uppercase tracking-widest text-(--text-muted)">
                  Min {MIN_XGBOOST_HISTORY_SAMPLES} rows (15-min)
                </span>
              </div>

              <div
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
                className={cn(
                  "relative border-2 border-dashed rounded-xl p-8 text-center transition-all cursor-pointer bg-[rgba(16,31,46,0.45)]",
                  isDragging
                    ? "border-[#22d3ee] bg-[rgba(6,182,212,0.10)]"
                    : "border-[rgba(45,212,191,0.22)] hover:border-[rgba(52,211,153,0.42)]"
                )}
              >
                <input
                  id="historical-csv-upload"
                  name="historicalCsv"
                  type="file"
                  aria-label="Upload historical CSV file"
                  accept=".csv"
                  onChange={handleFileSelect}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
                {file ? (
                  <div className="flex items-center justify-center gap-3">
                    <FileCheck className="w-6 h-6 text-(--accent-primary)" />
                    <div className="text-left">
                      <p className="text-[11px] font-black uppercase tracking-widest text-(--text-primary)">
                        {file.name}
                      </p>
                      <p className="text-[9px] font-black uppercase tracking-widest text-(--text-muted)">
                        {parseResult?.rowCount.toLocaleString()} rows ·{" "}
                        {meetsMinHistory
                          ? "XGBoost-ready"
                          : `Need ${MIN_XGBOOST_HISTORY_SAMPLES}+ for forecast`}
                      </p>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        clearFile()
                      }}
                      className="p-1.5 glass-panel border border-(--border-default) rounded-none"
                      aria-label="Clear selected CSV"
                    >
                      <X className="w-3.5 h-3.5 text-(--text-muted)" />
                    </button>
                  </div>
                ) : (
                  <div>
                    <Upload className="w-7 h-7 mx-auto mb-2 text-(--text-muted)" />
                    <p className="text-[10px] font-black uppercase tracking-widest text-(--text-muted)">
                      Drop CSV (timestamp, output_mw) or click to browse
                    </p>
                  </div>
                )}
              </div>

              {validationErrors.length > 0 && (
                <div className="mt-3 p-2.5 border border-(--accent-danger) bg-(--accent-danger)/10 text-[9px] font-black uppercase tracking-widest space-y-1">
                  {validationErrors.map((e, i) => (
                    <div key={i} className="flex items-start gap-1.5">
                      <AlertCircle className="w-3 h-3 text-(--accent-danger) shrink-0 mt-0.5" />
                      <span>{e}</span>
                    </div>
                  ))}
                </div>
              )}

              {validationWarnings.length > 0 && validationErrors.length === 0 && (
                <div className="mt-3 p-2.5 rounded-lg border border-[rgba(245,158,11,0.35)] bg-[rgba(245,158,11,0.12)] text-[9px] font-black uppercase tracking-widest space-y-1 text-[#f59e0b]">
                  {validationWarnings.slice(0, 3).map((w, i) => (
                    <div key={i} className="flex items-start gap-1.5">
                      <AlertTriangle className="w-3 h-3 text-(--accent-warning) shrink-0 mt-0.5" />
                      <span>{w}</span>
                    </div>
                  ))}
                </div>
              )}

              {summary && summary.rowCount > 0 && validationErrors.length === 0 && (
                <div className="mt-3 p-3 rounded-lg border border-[rgba(45,212,191,0.16)] bg-[rgba(16,31,46,0.78)] text-[9px] font-black uppercase tracking-widest text-(--text-muted) grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <span>Rows: <strong className="text-(--text-primary)">{summary.rowCount.toLocaleString()}</strong></span>
                  <span>Avg: <strong className="text-(--text-primary)">{summary.avgOutput.toFixed(0)} MW</strong></span>
                  <span>Min: <strong className="text-(--text-primary)">{summary.minOutput.toFixed(0)} MW</strong></span>
                  <span>Max: <strong className="text-(--text-primary)">{summary.maxOutput.toFixed(0)} MW</strong></span>
                </div>
              )}

              {parseResult && validationErrors.length === 0 && missingOptionalFeatures.length > 0 && (
                <div className="mt-3 p-3 rounded-lg border border-[rgba(45,212,191,0.16)] bg-[rgba(6,182,212,0.06)] space-y-2">
                  <div className="flex items-center gap-2 text-[9px] font-black uppercase tracking-widest text-[#22d3ee]">
                    <Info className="w-3.5 h-3.5 shrink-0" />
                    <span>Optional Features — Suggestion (Not Required)</span>
                  </div>
                  <p className="text-[10px] text-(--text-secondary) leading-relaxed">
                    Your CSV is ready as-is. Optionally include these columns for richer weather-aware analysis:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {missingOptionalFeatures.map((col) => (
                      <span
                        key={col}
                        className="px-2 py-0.5 rounded-md border border-[rgba(45,212,191,0.22)] bg-[rgba(11,22,33,0.72)] text-[9px] font-mono text-(--text-secondary)"
                      >
                        {col}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <p className="text-[9px] font-medium text-(--text-muted)">
              Forecasts regional electrical <span className="text-(--text-primary) font-bold">load</span> for 24 hours (96 × 15-min steps) with nominal 90% Q10–Q90 conformal intervals.
            </p>
          </NeuCard>

          <UploadFeedbackPanel className="lg:col-span-12" />
          <DataQualityIndicator className="lg:col-span-12" showDetails />
        </div>
      )}

      {/* Pipeline Progress */}
      {pipelineStage && (
        <div className="p-3 border border-(--accent-primary) bg-(--accent-primary)/10 text-[10px] font-black uppercase tracking-widest text-(--text-primary) flex items-center gap-2">
          <RefreshCw className="w-4 h-4 animate-spin text-(--accent-primary)" />
          <span>{pipelineStage}</span>
        </div>
      )}

      {/* Pipeline Error Banner */}
      {pipelineError && !forecastInitialized && (
        <div className="p-4 border border-(--accent-danger) bg-(--accent-danger)/10">
          <div className="flex items-start gap-2 text-[10px] font-black uppercase tracking-widest text-(--text-primary)">
            <AlertCircle className="w-4 h-4 text-(--accent-danger) shrink-0 mt-0.5" />
            <div>
              <p>Pipeline Failed ({pipelineError.code})</p>
              <p className="text-(--text-secondary) mt-1 normal-case font-medium">
                {pipelineError.message}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* System Intelligence Status when initialized */}
      {forecastInitialized && <SystemIntelligenceStatus className="mb-3" />}

      {/* Action Buttons */}
      {!forecastInitialized && (
        <div className="space-y-2">
          <NeuButton
            variant="primary"
            size="md"
            onClick={handleRunDirectXGBoost}
            loading={isInitializing}
            disabled={!isReadyToPredict || isInitializing}
            className="w-full"
          >
            <Rocket className="w-4 h-4 mr-2" />
            Run Direct XGBoost Forecast ({selectedRegion})
          </NeuButton>

          {showPersistButton && (
            <NeuButton
              variant="ghost"
              size="sm"
              onClick={handleUploadAndPersist}
              disabled={!file || !parseResult || validationErrors.length > 0 || isInitializing}
              className="w-full border border-(--border-default)"
            >
              <Database className="w-3.5 h-3.5 mr-1.5" />
              Upload &amp; Persist to Supabase, Then Forecast
            </NeuButton>
          )}
        </div>
      )}

      {/* Quick Actions when active */}
      {forecastInitialized && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <NeuCard
            variant="raised"
            padding="md"
            className="cursor-pointer hover:scale-[1.01] transition-transform"
            onClick={onNavigateToForecasts}
          >
            <div className="flex items-center gap-3">
              <TrendingUp className="w-6 h-6 text-(--accent-primary)" />
              <div>
                <p className="font-semibold text-(--text-primary)">View 24-Hour Forecast</p>
                <p className="text-[10px] font-medium text-(--text-muted)">
                  Peak {inferenceMetrics?.peakOutput?.toLocaleString() ?? "—"} MW · 96-step XGBoost load forecast with Q10–Q90 bounds
                </p>
              </div>
            </div>
          </NeuCard>
          <NeuCard
            variant="raised"
            padding="md"
            className="cursor-pointer hover:scale-[1.01] transition-transform"
            onClick={() => setActiveTab("command-center")}
          >
            <div className="flex items-center gap-3">
              <ShieldCheck className="w-6 h-6 text-(--grid-nominal)" />
              <div>
                <p className="font-semibold text-(--text-primary)">System Overview &amp; Health</p>
                <p className="text-[10px] font-medium text-(--text-muted)">
                  Live FastAPI health, model registry, and OpenWeather telemetry
                </p>
              </div>
            </div>
          </NeuCard>
        </div>
      )}
    </div>
  )
}
