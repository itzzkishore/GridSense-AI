import type React from "react"
import type { Metadata, Viewport } from "next"
import "./globals.css"
import { ThemeProvider } from "@/components/providers/theme-provider"
import { QueryProvider } from "@/components/providers/query-provider"
import { AuthProvider } from "@/components/providers/auth-provider"
import { Header } from "@/components/layout/header"
import { ChatAssistant } from "@/components/chat/chat-assistant"
import { Toaster } from "react-hot-toast"

export const metadata: Metadata = {
  title: "GridSense AI — Electricity Load Forecasting & Grid Analytics",
  description: "Regional 15-minute electricity demand forecasting with XGBoost, conformal uncertainty intervals, and Groq-powered grid analytics.",
  generator: "GridSense AI",
  applicationName: "GridSense AI",
  keywords: ["energy", "grid forecasting", "xgboost", "load prediction", "TNEB", "power management"],
  authors: [{ name: "GridSense AI" }],
  manifest: "/manifest.json",
  icons: { icon: "/icon.svg" },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "GridSense AI",
  },
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#060d14",
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" suppressHydrationWarning className="dark">
      <head>
        <meta charSet="utf-8" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="theme-color" content="#060d14" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="antialiased bg-(--background) text-(--text-primary) font-sans" suppressHydrationWarning>
        <ThemeProvider>
          <QueryProvider>
            <AuthProvider>
              <Header />
              <main className="min-h-screen pt-16">
                {children}
              </main>
              <ChatAssistant />
              <Toaster 
                position="bottom-right"
                toastOptions={{
                  style: {
                    background: 'var(--surface-elevated)',
                    color: 'var(--text-primary)',
                    border: '1px solid var(--border-default)',
                    borderRadius: '4px',
                    fontSize: '12px',
                    fontWeight: '600',
                  },
                }}
              />
            </AuthProvider>
          </QueryProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}

