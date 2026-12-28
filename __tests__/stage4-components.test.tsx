/**
 * Focused GridSense AI frontend honesty & integration tests (mocked fetch).
 */
import { render, screen, waitFor } from "@testing-library/react"
import { CommandCenter } from "@/components/dashboard/command-center"
import { ForecastsTab } from "@/components/forecasts/forecasts-tab"

jest.mock("@/components/charts", () => ({
  ForecastChart: () => <div data-testid="forecast-chart" />,
}))

describe("GridSense AI core components (mocked fetch)", () => {
  const origFetch = global.fetch

  afterEach(() => {
    global.fetch = origFetch
    jest.clearAllMocks()
  })

  it("CommandCenter renders live backend health, discovered models, and OpenWeather status", async () => {
    global.fetch = jest.fn().mockImplementation((url: string) => {
      if (url.includes("/api/forecast")) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            status: "degraded",
            backend: "degraded",
            health: { model_loaded: true, database_connected: false },
          }),
        })
      }
      if (url.includes("/api/v1/forecast/regions")) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            regions: [
              { region_code: "SOUTH_TN_TNEB", status: "loaded", is_default: true, metrics: { test_mape: 2.54 } },
            ],
          }),
        })
      }
      if (url.includes("/api/weather")) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            temperature: 29.5,
            humidity: 68,
            windSpeed: 3.4,
            cloudCover: 25,
            condition: "few clouds",
            fetchedAt: new Date().toISOString(),
            source: "openweather",
            isSimulated: false,
          }),
        })
      }
      return Promise.resolve({ ok: true, json: async () => ({}) })
    }) as unknown as typeof fetch

    render(<CommandCenter />)
    await waitFor(() => {
      expect(screen.getByText(/GRIDSENSE_AI/i)).toBeInTheDocument()
      expect(screen.getByText("SOUTH_TN_TNEB")).toBeInTheDocument()
      expect(screen.getByText("OPENWEATHER LIVE")).toBeInTheDocument()
      expect(screen.getByText("29.5°C")).toBeInTheDocument()
      expect(screen.getByText(/OPTIONAL \(OFF\)/i)).toBeInTheDocument()
    })

    // Ensure removed simulated telemetry is gone
    expect(screen.queryByText(/NO LIVE SCADA OR INDIAN GRID FEED/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/GRID_FREQUENCY/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Reserves/i)).not.toBeInTheDocument()
  })

  it("ForecastsTab renders empty state before a CSV forecast run", () => {
    render(<ForecastsTab />)
    expect(screen.getByText("NO_ACTIVE_FORECAST")).toBeInTheDocument()
    expect(screen.queryByText(/GRID_LOAD_RATIO/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/EFF_RATING/i)).not.toBeInTheDocument()
  })
})
