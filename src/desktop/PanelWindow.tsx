import { lazy, Suspense, useEffect, useState } from "react"
import ChatPanel from "../components/ChatPanel"
import type { Provider } from "../components/ChatPanel"
import { desktop, resetPanelPosition } from "./bridge"
import { withTransitionSuppression } from "../utils/theme"
import ResizeHandles from "../components/ResizeHandles"

const SettingsWindow = lazy(() => import("../components/SettingsWindow"))
const LockScreen = lazy(() => import("../components/LockScreen"))

/** Renderer for the frameless, transparent panel window. */
export default function PanelWindow() {
  const [provider, setProvider] = useState<Provider>("messenger")
  const [view, setView] = useState<"chat" | "settings">("chat")
  const [isLocked, setIsLocked] = useState(false)
  const [theme, setTheme] = useState(
    () => localStorage.getItem("bubble.theme") || "System",
  )
  const [opacity, setOpacity] = useState(() => {
    const value = Number(localStorage.getItem("bubble.bubbleOpacity"))
    return value >= 20 && value <= 100 ? value : 100
  })
  const [systemIsDark, setSystemIsDark] = useState(() =>
    typeof window !== "undefined" && window.matchMedia
      ? window.matchMedia("(prefers-color-scheme: dark)").matches
      : true,
  )

  useEffect(() => {
    document.documentElement.style.background = "transparent"
    document.body.style.background = "transparent"

    desktop()
      ?.getSettings()
      .then((settings) => {
        if (settings?.theme) {
          setTheme((prev) => (prev === settings.theme ? prev : settings.theme))
        }
        if (Number.isFinite(settings?.bubbleOpacity)) {
          setOpacity(settings.bubbleOpacity)
        }
      })
      .catch(() => {})

    try {
      const savedInit = localStorage.getItem("bubble.defaultDockAppliedV8")
      if (!savedInit) {
        localStorage.setItem("bubble.defaultDockAppliedV8", "true")
        resetPanelPosition()
      }
    } catch {}

    const media = window.matchMedia("(prefers-color-scheme: dark)")
    const onMediaChange = (e: MediaQueryListEvent) => {
      withTransitionSuppression(() => {
        setSystemIsDark(e.matches)
      })
    }
    media.addEventListener("change", onMediaChange)

    const offIpc = desktop()?.onAppearance((data) => {
      if (data.theme) {
        withTransitionSuppression(() => {
          setTheme((prev) => (prev === data.theme ? prev : data.theme || prev))
        })
      }
      if (
        typeof data.bubbleOpacity === "number" &&
        Number.isFinite(data.bubbleOpacity)
      ) {
        setOpacity(data.bubbleOpacity)
      }
    })

    type AppearanceEventDetail = {
      key: string
      value: string
    }
    const onAppearance = (event: Event) => {
      const value = (event as CustomEvent<AppearanceEventDetail>).detail
      if (value.key === "bubble.theme") {
        withTransitionSuppression(() => {
          setTheme((prev) => (prev === value.value ? prev : value.value))
        })
      }
      if (value.key === "bubble.bubbleOpacity") {
        const next = Number(value.value)
        if (next >= 20 && next <= 100) setOpacity(next)
      }
    }
    window.addEventListener("bubble:appearance", onAppearance)
    const offNav = desktop()?.onNavigate((which) => {
      if (which === "settings") {
        setView("settings")
      } else if (
        which === "messenger" ||
        which === "zalo" ||
        which === "custom"
      ) {
        setProvider(which)
        setView("chat")
      }
    })
    const offLock = desktop()?.onLockState?.((status) => {
      if (typeof status?.isLocked === "boolean") {
        setIsLocked(status.isLocked)
      }
    })

    void desktop()
      ?.getLockStatus?.()
      .then((status) => {
        if (typeof status?.isLocked === "boolean") {
          setIsLocked(status.isLocked)
        }
      })
      .catch(() => {})

    return () => {
      media.removeEventListener("change", onMediaChange)
      offIpc?.()
      window.removeEventListener("bubble:appearance", onAppearance)
      offNav?.()
      offLock?.()
    }
  }, [])

  const isDark = theme === "Dark" || (theme === "System" && systemIsDark)

  useEffect(() => {
    withTransitionSuppression(() => {
      document.documentElement.classList.toggle("dark", isDark)
    })
  }, [isDark])

  return (
    <div
      className={`${
        isDark ? "dark" : ""
      } h-screen w-screen bg-transparent select-none`}
    >
      <ResizeHandles>
        <div
          className="relative h-full w-full overflow-hidden rounded-[16px] border border-border/80 bg-panel"
          style={{ opacity: opacity / 100 }}
        >
          <div
            className={`h-full w-full ${
              view === "settings" || isLocked
                ? "invisible pointer-events-none"
                : ""
            }`}
          >
            <ChatPanel initialProvider={provider} />
          </div>

          {view === "settings" && !isLocked && (
            <div className="absolute inset-0 z-30 bg-panel">
              <Suspense fallback={null}>
                <SettingsWindow
                  onClose={() => {
                    setView("chat")
                    desktop()?.openProvider(provider)
                  }}
                />
              </Suspense>
            </div>
          )}

          {isLocked && (
            <div className="absolute inset-0 z-40 bg-panel">
              <Suspense fallback={null}>
                <LockScreen onUnlocked={() => setIsLocked(false)} />
              </Suspense>
            </div>
          )}
        </div>
      </ResizeHandles>
    </div>
  )
}
