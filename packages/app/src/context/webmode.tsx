import { createSignal, createContext, useContext, type ParentComponent } from "solid-js"
import { showToast } from "@opencode-ai/ui/toast"

interface SessionSandbox {
  sandboxId: string
  previewUrl: string
}

interface WebModeState {
  toggle: (sessionID: string) => Promise<void>
  destroy: (sessionID: string) => Promise<void>
  isActiveFor: (sessionID: string) => boolean
  isLoadingFor: (sessionID: string) => boolean
  getPreviewUrl: (sessionID: string) => string | undefined
  getSandboxId: (sessionID: string) => string | undefined
  isPending: () => boolean
  togglePending: () => void
  clearPending: () => void
}

const WebModeContext = createContext<WebModeState>()

export const WebModeProvider: ParentComponent = (props) => {
  const [sandboxes, setSandboxes] = createSignal<Map<string, SessionSandbox>>(new Map())
  const [loadingSessions, setLoadingSessions] = createSignal<Set<string>>(new Set())
  const [pending, setPending] = createSignal(false)

  const isActiveFor = (sessionID: string) => {
    return sandboxes().has(sessionID)
  }

  const isLoadingFor = (sessionID: string) => {
    return loadingSessions().has(sessionID)
  }

  const getPreviewUrl = (sessionID: string) => {
    return sandboxes().get(sessionID)?.previewUrl
  }

  const getSandboxId = (sessionID: string) => {
    return sandboxes().get(sessionID)?.sandboxId
  }

  const isPending = () => pending()

  const togglePending = () => {
    const next = !pending()
    setPending(next)
    if (next) {
      showToast({
        variant: "default",
        title: "Web Mode",
        description: "Web Mode will activate when you start a session.",
      })
    } else {
      showToast({
        variant: "default",
        title: "Web Mode Off",
        description: "Web Mode cancelled.",
      })
    }
  }

  const clearPending = () => setPending(false)

  const toggle = async (sessionID: string) => {
    if (sandboxes().has(sessionID)) {
      await destroy(sessionID)
      return
    }

    setLoadingSessions((prev) => {
      const next = new Set(prev)
      next.add(sessionID)
      return next
    })

    showToast({
      variant: "loading",
      title: "Web Mode",
      description: "Creating cloud sandbox...",
    })

    try {
      const res = await fetch("/sandbox", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionID }),
      })
      if (!res.ok) {
        const msg = `Server error: ${res.status} ${res.statusText}`
        showToast({ variant: "error", title: "Web Mode Failed", description: msg })
        return
      }
      const data = await res.json()
      if (data.error) {
        showToast({ variant: "error", title: "Web Mode Failed", description: data.error })
        return
      }
      if (!data.sandboxID || !data.previewUrl) {
        showToast({ variant: "error", title: "Web Mode Failed", description: "Invalid response from server" })
        return
      }
      setSandboxes((prev) => {
        const next = new Map(prev)
        next.set(sessionID, {
          sandboxId: data.sandboxID,
          previewUrl: data.previewUrl,
        })
        return next
      })
      showToast({
        variant: "success",
        title: "Web Mode Active",
        description: "Cloud sandbox is ready. The AI will now write code in the sandbox.",
      })
    } catch (e: any) {
      const msg = e?.message || "Failed to connect to sandbox service"
      showToast({ variant: "error", title: "Web Mode Failed", description: msg })
    } finally {
      setLoadingSessions((prev) => {
        const next = new Set(prev)
        next.delete(sessionID)
        return next
      })
    }
  }

  const destroy = async (sessionID: string) => {
    try {
      const res = await fetch(`/sandbox/${sessionID}`, { method: "DELETE" })
      if (!res.ok) {
        showToast({ variant: "error", title: "Web Mode", description: `Failed to destroy sandbox: ${res.status}` })
        return
      }
    } catch (e) {
      console.error("Failed to destroy sandbox:", e)
      showToast({ variant: "error", title: "Web Mode", description: "Failed to destroy sandbox" })
      return
    }
    setSandboxes((prev) => {
      const next = new Map(prev)
      next.delete(sessionID)
      return next
    })
    showToast({
      variant: "default",
      title: "Web Mode Off",
      description: "Cloud sandbox destroyed. Back to local filesystem.",
    })
  }

  const state: WebModeState = {
    toggle,
    destroy,
    isActiveFor,
    isLoadingFor,
    getPreviewUrl,
    getSandboxId,
    isPending,
    togglePending,
    clearPending,
  }

  return <WebModeContext.Provider value={state}>{props.children}</WebModeContext.Provider>
}

export function useWebMode() {
  const ctx = useContext(WebModeContext)
  if (!ctx) throw new Error("useWebMode must be used within WebModeProvider")
  return ctx
}
