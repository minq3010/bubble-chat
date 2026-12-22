import { useEffect, useState } from "react"
import { HardDrive, Info, Languages, Palette, Settings2, X } from "lucide-react"
import { AppIcon } from "./BrandIcons"
import AboutPane, { formatRemainingDetailed } from "./settings/AboutPane"
import AppearancePane from "./settings/AppearancePane"
import GeneralPane from "./settings/GeneralPane"
import StoragePane from "./settings/StoragePane"
import { desktop } from "../desktop/bridge"
import { useAppUpdate } from "../hooks/useAppUpdate"
import { useTranslation } from "../utils/i18n"

export type Section = "general" | "appearance" | "storage" | "about"

const LOCK_POLL_INTERVAL_MS = 10000
const LOCK_TICK_INTERVAL_MS = 1000

export default function SettingsWindow({ onClose }: { onClose: () => void }) {
  const { t, lang, setLanguage } = useTranslation()
  const [activeTab, setActiveTab] = useState<Section>("general")
  const [remainingSeconds, setRemainingSeconds] = useState<number | undefined>()
  const { updateInfo, checkForUpdates, installUpdate, openUpdateDownload } =
    useAppUpdate()
  const version = updateInfo.currentVersion || "…"

  useEffect(() => {
    let active = true
    let timer: ReturnType<typeof setInterval> | null = null
    let tick: ReturnType<typeof setInterval> | null = null
    const stopPolling = () => {
      if (timer !== null) {
        clearInterval(timer)
        timer = null
      }
      if (tick !== null) {
        clearInterval(tick)
        tick = null
      }
    }
    const fetchStatus = () => {
      desktop()
        ?.getLockStatus?.()
        .then((res) => {
          if (active) {
            if (res?.enabled === false) {
              setRemainingSeconds(undefined)
              stopPolling()
            } else if (typeof res?.remainingSeconds === "number") {
              setRemainingSeconds(res.remainingSeconds)
            }
          }
        })
        .catch(() => {})
    }
    fetchStatus()
    timer = setInterval(fetchStatus, LOCK_POLL_INTERVAL_MS)
    tick = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (typeof prev === "number" && prev > 0) {
          return prev - 1
        }
        return prev
      })
    }, LOCK_TICK_INTERVAL_MS)
    const offLock = desktop()?.onLockState?.((status) => {
      if (active) {
        if (typeof status?.remainingSeconds === "number") {
          setRemainingSeconds(status.remainingSeconds)
        } else if (status?.isLocked) {
          setRemainingSeconds(0)
        }
      }
    })
    return () => {
      active = false
      stopPolling()
      offLock?.()
    }
  }, [])

  const tabs: Array<{
    id: Section
    label: string
    icon: typeof Settings2
    badge?: boolean
  }> = [
    {
      id: "general",
      label: t("tabGeneral"),
      icon: Settings2,
    },
    {
      id: "appearance",
      label: t("tabAppearance"),
      icon: Palette,
    },
    {
      id: "storage",
      label: t("tabStorage"),
      icon: HardDrive,
    },
    {
      id: "about",
      label: t("tabAbout"),
      icon: Info,
      badge: updateInfo.status === "available",
    },
  ]

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-panel select-none">
      <header className="flex h-11 shrink-0 items-center justify-between border-b border-border/70 bg-card px-3.5">
        <div className="flex items-center gap-2">
          <AppIcon size={18} />
          <span className="font-semibold text-[13.5px] text-foreground">
            {t("settings")}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setLanguage(lang === "vi" ? "en" : "vi")}
            className="flex items-center gap-1 rounded-lg border border-border/70 bg-muted/60 px-2 py-1 font-mono text-[11px] font-semibold text-foreground/80 hover:bg-muted transition-all active:scale-95 cursor-pointer"
            title={
              lang === "vi" ? "Switch to English" : "Chuyển sang Tiếng Việt"
            }
          >
            <Languages size={13} className="opacity-70" />
            <span>{lang === "vi" ? "VI" : "EN"}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-lg bg-muted/80 text-foreground transition-all hover:bg-border active:scale-95 cursor-pointer"
            aria-label={t("done")}
          >
            <X size={15} />
          </button>
        </div>
      </header>

      <nav className="flex shrink-0 border-b border-border/60 bg-muted/50 p-1.5 gap-1">
        {tabs.map((tab) => {
          const Icon = tab.icon
          const isActive = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`relative flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 px-2 text-[12px] font-medium transition-all duration-150 cursor-pointer ${
                isActive
                  ? "bg-primary text-primary-foreground font-semibold shadow-xs"
                  : "text-muted-foreground hover:bg-card hover:text-foreground"
              }`}
            >
              <Icon
                size={14}
                className={isActive ? "text-primary-foreground" : "opacity-75"}
              />
              <span>{tab.label}</span>
              {tab.badge && (
                <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-danger ring-2 ring-background animate-pulse-dot" />
              )}
            </button>
          )
        })}
      </nav>

      <div className="min-h-0 flex-1 overflow-y-auto px-3.5 py-3">
        {activeTab === "general" && <GeneralPane />}
        {activeTab === "appearance" && <AppearancePane />}
        {activeTab === "storage" && <StoragePane />}
        {activeTab === "about" && (
          <AboutPane
            version={version}
            remainingSeconds={remainingSeconds}
            updateInfo={updateInfo}
            checkForUpdates={checkForUpdates}
            installUpdate={installUpdate}
            openUpdateDownload={openUpdateDownload}
          />
        )}
      </div>

      <footer className="flex shrink-0 items-center justify-between border-t border-border/60 bg-card px-3.5 py-1.5 font-mono text-[10px] text-muted-foreground">
        <span>Bubble Chat v{version}</span>
        {typeof remainingSeconds === "number" && (
          <span
            className="opacity-75 transition-opacity hover:opacity-100 cursor-default"
            title={`${t("sessionRemaining")}: ${formatRemainingDetailed(remainingSeconds, lang)}`}
          >
            {formatRemainingDetailed(remainingSeconds, lang)}
          </span>
        )}
      </footer>
    </div>
  )
}
