import { useCallback, useEffect, useState } from "react"
import {
  Check,
  ChevronDown,
  FolderOpen,
  HardDrive,
  RotateCcw,
  Trash2,
  Zap,
} from "lucide-react"
import { Group, InlineConfirmRow } from "./SettingsPrimitives"
import {
  desktop,
  type MemoryUsageResult,
  type StorageUsageResult,
} from "../../desktop/bridge"
import { useTranslation } from "../../utils/i18n"

const STATS_POLL_INTERVAL_MS = 10000
const CLEAN_FEEDBACK_MS = 2500

function getCustomTabName(): string | null {
  try {
    const raw = localStorage.getItem("bubble.customTab")
    return raw ? JSON.parse(raw)?.name : null
  } catch {
    return null
  }
}

export default function StoragePane() {
  const { t } = useTranslation()
  const [mode, setMode] = useState(
    () => localStorage.getItem("bubble.performanceMode") || "Balanced",
  )
  const [memory, setMemory] = useState<MemoryUsageResult | null>(null)
  const [storageUsage, setStorageUsage] = useState<StorageUsageResult | null>(
    null,
  )
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [cleaning, setCleaning] = useState(false)
  const [cleanDone, setCleanDone] = useState(false)
  const [showAdvanced, setShowAdvanced] = useState(false)
  const customTabName = getCustomTabName()

  const fetchData = useCallback(async () => {
    try {
      const [mem, stor] = await Promise.all([
        desktop()?.getMemoryUsage?.(),
        desktop()?.getStorageUsage?.(),
      ])
      if (mem && typeof mem.totalMB === "number") setMemory(mem)
      if (stor) setStorageUsage(stor)
    } catch {}
  }, [])

  useEffect(() => {
    void fetchData()
    const timer = setInterval(() => void fetchData(), STATS_POLL_INTERVAL_MS)
    return () => clearInterval(timer)
  }, [fetchData])

  const handleRefresh = async () => {
    setIsRefreshing(true)
    await fetchData()
    setIsRefreshing(false)
  }

  const saveMode = (next: string) => {
    setMode(next)
    try {
      localStorage.setItem("bubble.performanceMode", next)
    } catch {}
    desktop()?.setPerformanceMode(next)
    window.dispatchEvent(
      new CustomEvent("bubble:performance", { detail: next }),
    )
  }

  const handleClearCache = async () => {
    setCleaning(true)
    try {
      await desktop()?.clearSession("cache")
      await desktop()?.clearCustomCache?.()
      await fetchData()
      setCleanDone(true)
      setTimeout(() => setCleanDone(false), CLEAN_FEEDBACK_MS)
    } catch {}
    setCleaning(false)
  }

  const modes = [
    {
      id: "Balanced",
      label: t("perfBalanced"),
      desc: t("perfBalancedDesc"),
    },
    {
      id: "Low Memory",
      label: t("perfLowMemory"),
      desc: t("perfLowMemoryDesc"),
    },
    {
      id: "Instant Switching",
      label: t("perfInstant"),
      desc: t("perfInstantDesc"),
    },
  ]

  return (
    <div className="space-y-3.5 animate-fade-in">
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl border border-border/70 bg-card p-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-muted-foreground flex items-center gap-1.5">
              <Zap size={13} className="text-amber-500" />
              {t("ramCurrent")}
            </span>
            <button
              type="button"
              disabled={isRefreshing}
              onClick={handleRefresh}
              className="text-muted-foreground hover:text-foreground active:scale-95 disabled:opacity-40 cursor-pointer"
              title={t("refreshRam")}
              aria-label={t("refreshRam")}
            >
              <RotateCcw
                size={11}
                className={isRefreshing ? "animate-spin" : ""}
              />
            </button>
          </div>
          <div className="mt-1 font-mono text-[16px] font-semibold text-foreground">
            {memory ? `${memory.totalMB} MB` : "---"}
          </div>
        </div>

        <div className="rounded-xl border border-border/70 bg-card p-3">
          <span className="text-[11px] font-medium text-muted-foreground flex items-center gap-1.5">
            <HardDrive size={13} className="text-primary" />
            {t("cacheSize")}
          </span>
          <div className="mt-1 font-mono text-[16px] font-semibold text-foreground">
            {storageUsage ? `${storageUsage.totalMB} MB` : "---"}
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-border/70 bg-card p-3">
        <div className="flex items-center justify-between gap-2.5">
          <div className="min-w-0 flex-1">
            <div className="text-[12.5px] font-medium text-foreground">
              {t("clearCacheOnly")}
            </div>
            <div className="mt-0.5 text-[11px] text-muted-foreground leading-snug">
              {t("clearWebCacheDesc")}
            </div>
          </div>
          <button
            type="button"
            disabled={cleaning}
            onClick={handleClearCache}
            className={`shrink-0 flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11.5px] font-medium transition-all active:scale-95 cursor-pointer ${
              cleanDone
                ? "bg-emerald-500/15 text-emerald-500 border border-emerald-500/40"
                : "bg-primary text-primary-foreground hover:opacity-90 shadow-xs"
            }`}
          >
            {cleanDone ? <Check size={13} /> : <Trash2 size={13} />}
            <span>
              {cleanDone
                ? t("cleanCacheSuccess")
                : cleaning
                  ? t("cleaning")
                  : t("cleanCacheNow")}
            </span>
          </button>
        </div>
      </div>

      <Group title={t("memoryModes")}>
        <div className="py-2 space-y-1.5">
          {modes.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => saveMode(item.id)}
              className={`flex w-full items-start gap-2.5 rounded-lg p-2 text-left transition-all cursor-pointer ${
                mode === item.id
                  ? "bg-primary/10 border border-primary/30"
                  : "hover:bg-muted/40 border border-transparent"
              }`}
            >
              <span
                className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                  mode === item.id
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-muted-foreground/40"
                }`}
              >
                {mode === item.id && (
                  <span className="h-1.5 w-1.5 rounded-full bg-white" />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[12px] font-medium text-foreground">
                  {item.label}
                </span>
                <span className="mt-0.5 block text-[10.5px] leading-tight text-muted-foreground">
                  {item.desc}
                </span>
              </span>
            </button>
          ))}
        </div>
      </Group>

      <div className="rounded-xl border border-border/70 bg-card overflow-hidden">
        <button
          type="button"
          onClick={() => setShowAdvanced((prev) => !prev)}
          aria-expanded={showAdvanced}
          className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-[11.5px] font-medium text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
        >
          <span>{t("advancedStorage")}</span>
          <ChevronDown
            size={14}
            className={`transition-transform duration-200 ${
              showAdvanced ? "rotate-180" : ""
            }`}
          />
        </button>

        {showAdvanced && (
          <div className="border-t border-border/50 divide-y divide-border/40 px-3.5 py-1 text-[11.5px] animate-fade-in">
            <button
              type="button"
              onClick={() => desktop()?.openSessionStorage()}
              className="flex w-full items-center gap-2 py-2 text-foreground/80 hover:text-primary transition-colors cursor-pointer"
            >
              <FolderOpen size={13} className="text-muted-foreground" />
              <span>{t("openSessionFolder")}</span>
            </button>

            <InlineConfirmRow
              label={t("clearMessengerSession")}
              onConfirm={() => {
                desktop()?.clearSession("messenger")
              }}
            />

            <InlineConfirmRow
              label={t("clearZaloSession")}
              onConfirm={() => {
                desktop()?.clearSession("zalo")
              }}
            />

            {customTabName && (
              <InlineConfirmRow
                label={t("clearCustomSession", { name: customTabName })}
                onConfirm={() => {
                  desktop()?.clearSession("custom")
                }}
              />
            )}
          </div>
        )}
      </div>
    </div>
  )
}
