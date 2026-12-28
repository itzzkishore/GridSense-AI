"use client"

import { useState, useRef, useEffect } from "react"
import { MessageCircle, X, Send, Bot, User, AlertCircle, Loader2, Cpu, Terminal } from "lucide-react"
import { cn } from "@/lib/utils"
import { usePlantSessionStore } from "@/lib/store/plant-session-store"
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase/client"

interface ChatMessage {
  role: "user" | "assistant"
  content: string
}

function renderFormattedText(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g)
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={i} className="font-semibold text-[#f0fdf4]">
          {part.slice(2, -2)}
        </strong>
      )
    }
    return <span key={i}>{part}</span>
  })
}

export function ChatAssistant() {
  const [isOpen, setIsOpen] = useState(false)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [apiConfigured, setApiConfigured] = useState<boolean | null>(null)
  const [error, setError] = useState<string | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  
  const store = usePlantSessionStore()

  useEffect(() => {
    checkApiStatus()
  }, [])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages])

  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus()
    }
  }, [isOpen])

  const checkApiStatus = async () => {
    try {
      const response = await fetch("/api/chat")
      const data = await response.json()
      setApiConfigured(data.apiConfigured)
    } catch {
      setApiConfigured(false)
    }
  }

  const sendMessage = async () => {
    if (!input.trim() || isLoading) return

    const userMessage = input.trim()
    setInput("")
    setError(null)
    
    const newMessages: ChatMessage[] = [...messages, { role: "user", content: userMessage }]
    setMessages(newMessages)
    setIsLoading(true)

    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" }
      if (isSupabaseConfigured) {
        const supabase = getSupabaseClient()
        if (supabase) {
          const { data: { session } } = await supabase.auth.getSession()
          if (session?.access_token) {
            headers["Authorization"] = `Bearer ${session.access_token}`
          }
        }
      }

      const response = await fetch("/api/chat", {
        method: "POST",
        headers,
        body: JSON.stringify({
          message: userMessage,
          history: messages.slice(-10),
          context: {
            plantName: store.plantName,
            plantType: store.plantType,
            capacity: store.capacity,
            location: store.location,
            generatorCount: store.generators.length,
            totalGeneratorCapacity: store.getTotalGeneratorCapacity(),
            forecastInitialized: store.forecastInitialized,
            inferenceMetrics: store.inferenceMetrics,
            csvFileName: store.csvFileName,
            csvRowCount: store.csvRowCount
          }
        })
      })

      const data = await response.json()

      if (!response.ok) {
        if (response.status === 503) {
          setApiConfigured(false)
          setError("GROQ_API_KEY missing in .env.local")
        } else if (response.status === 401) {
          setError("Authentication required: sign in or enable dev demo mode")
        } else {
          setError(data.message || data.error || "STREAM_INTERRUPTION")
        }
        return
      }

      setMessages([...newMessages, { role: "assistant", content: data.response }])
    } catch (err) {
      console.error("Chat fetch error:", err)
      setError("NETWORK_PROTOCOL_ERROR: Check console for details")
    } finally {
      setIsLoading(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }

  return (
    <>
      {/* Floating Chat Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        aria-label={isOpen ? "Close AI chat" : "Open AI chat"}
        className={cn(
          "fixed bottom-8 right-8 z-50 w-14 h-14 rounded-xl flex items-center justify-center transition-all backdrop-blur-md",
          "border border-[rgba(52,211,153,0.48)] bg-[rgba(11,22,33,0.84)] shadow-[0_0_24px_rgba(16,185,129,0.28),0_0_12px_rgba(34,211,238,0.16)]",
          "hover:border-[#22d3ee] hover:shadow-[0_0_32px_rgba(16,185,129,0.45),0_0_16px_rgba(34,211,238,0.3)] hover:scale-105 active:scale-95",
          isOpen && "rotate-180 border-[rgba(248,113,113,0.55)] shadow-[0_0_20px_rgba(248,113,113,0.25)]"
        )}
      >
        {isOpen ? (
          <X className="w-6 h-6 text-(--grid-critical)" />
        ) : (
          <Terminal className="w-6 h-6 text-[#22d3ee]" />
        )}
        
        {/* Subtle teal/emerald corner accents */}
        {!isOpen && (
           <div className="absolute inset-0 pointer-events-none">
              <div className="absolute top-1 left-1 w-2 h-2 border-t-2 border-l-2 border-[#22d3ee]/80 rounded-tl-sm" />
              <div className="absolute top-1 right-1 w-2 h-2 border-t-2 border-r-2 border-[#10b981]/80 rounded-tr-sm" />
              <div className="absolute bottom-1 left-1 w-2 h-2 border-b-2 border-l-2 border-[#10b981]/80 rounded-bl-sm" />
              <div className="absolute bottom-1 right-1 w-2 h-2 border-b-2 border-r-2 border-[#22d3ee]/80 rounded-br-sm" />
           </div>
        )}
      </button>

      {/* Chat Panel */}
      {isOpen && (
        <div className="fixed bottom-28 right-8 z-50 w-[400px] max-w-[calc(100vw-2rem)] flex flex-col rounded-xl glass-panel border border-[rgba(45,212,191,0.24)] shadow-[0_16px_48px_rgba(2,8,16,0.7)] animate-scale-in overflow-hidden">
          {/* Header */}
          <div className="flex items-center gap-3 p-5 border-b border-[rgba(45,212,191,0.16)] bg-[rgba(16,31,46,0.82)]">
            <div className="w-10 h-10 rounded-lg border border-[rgba(45,212,191,0.35)] bg-[rgba(6,182,212,0.10)] flex items-center justify-center shrink-0">
              <Cpu className="w-5 h-5 text-[#22d3ee]" />
            </div>
            <div className="flex-1">
              <h3 className="text-[9px] font-black uppercase tracking-widest text-(--text-primary)">INTEL_CORE_INTERFACE</h3>
              <p className="text-[9px] text-(--text-muted) font-black uppercase mt-0.5 tracking-widest">
                {apiConfigured === false ? "AUTH_STATUS: DISCONNECTED" : "LINK_STATUS: STABLE // ASYNC_MODE"}
              </p>
            </div>
          </div>

          {/* Messages Area */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4 min-h-[350px] max-h-[450px] bg-(--background)/80">
            {apiConfigured === false && (
              <div className="p-4 border border-(--grid-critical) bg-(--grid-critical)/5 text-[9px] font-black text-(--grid-critical) uppercase tracking-widest flex items-start gap-3">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <p>GROQ_API_KEY NOT SET. ADD GROQ_API_KEY TO .ENV.LOCAL TO ENABLE AI CHAT.</p>
              </div>
            )}

            {messages.length === 0 && apiConfigured !== false && (
              <div className="text-center py-12 space-y-4 opacity-40">
                <Terminal className="w-12 h-12 mx-auto text-(--accent-primary)" />
                <p className="text-[10px] font-black uppercase tracking-widest">Awaiting Instruction Stream</p>
              </div>
            )}

            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={cn(
                  "flex flex-col gap-1",
                  msg.role === "user" ? "items-end" : "items-start"
                )}
              >
                <div className="flex items-center gap-2 mb-1 px-1">
                   <span className="text-[8px] font-black text-(--text-muted) uppercase tracking-widest">
                     {msg.role === "user" ? "ADMIN_U" : "INTEL_BOT"}
                   </span>
                </div>
                <div
                  className={cn(
                    "max-w-[90%] px-3.5 py-2.5 rounded-xl text-[12px] leading-relaxed border transition-all whitespace-pre-wrap break-words",
                    msg.role === "user"
                      ? "bg-[rgba(6,182,212,0.12)] border-[rgba(45,212,191,0.32)] text-(--text-primary)"
                      : "bg-[rgba(16,31,46,0.82)] border-[rgba(45,212,191,0.16)] text-[#e2e8f0]"
                  )}
                >
                  {renderFormattedText(msg.content)}
                </div>
              </div>
            ))}

            {isLoading && (
              <div className="flex flex-col items-start gap-1">
                <span className="text-[8px] font-black text-(--text-muted) uppercase tracking-widest px-1">SYSTEM_PROCESSING</span>
                <div className="bg-(--surface-elevated) border border-(--border-default) p-4 flex items-center gap-3">
                  <div className="flex gap-1">
                    <span className="w-1.5 h-1.5 bg-(--accent-primary) animate-pulse" />
                    <span className="w-1.5 h-1.5 bg-(--accent-primary) animate-pulse [animation-delay:200ms]" />
                    <span className="w-1.5 h-1.5 bg-(--accent-primary) animate-pulse [animation-delay:400ms]" />
                  </div>
                </div>
              </div>
            )}

            {error && (
              <div className="p-3 border border-(--grid-critical) text-[9px] font-black text-(--grid-critical) uppercase tracking-widest">
                ERROR: {error}
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input Area */}
          <div className="p-4 border-t border-[rgba(45,212,191,0.16)] bg-[rgba(16,31,46,0.82)]">
            <div className="flex items-center gap-3">
              <input
                ref={inputRef}
                id="chat-command-input"
                name="chatCommand"
                type="text"
                aria-label="AI chat message input"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={apiConfigured === false ? "ENGINE_LOCKED" : "INPUT_COMMAND..."}
                disabled={apiConfigured === false || isLoading}
                className="flex-1 rounded-lg bg-[rgba(6,13,20,0.75)] border border-[rgba(45,212,191,0.16)] px-4 py-3 text-[9px] font-black uppercase tracking-widest text-(--text-primary) placeholder:text-(--text-muted) outline-none focus:border-[rgba(52,211,153,0.42)] disabled:opacity-30 transition-all"
              />
              <button
                onClick={sendMessage}
                disabled={!input.trim() || isLoading || apiConfigured === false}
                className={cn(
                  "w-12 h-12 rounded-lg flex items-center justify-center transition-all border shrink-0",
                  input.trim() && !isLoading && apiConfigured !== false
                    ? "aurora-cta"
                    : "border-[rgba(45,212,191,0.16)] text-(--text-muted)"
                )}
              >
                <Send className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

