import { useCallback, useEffect, useState, useMemo, useRef } from "react"
import {
  RotateCw,
  RotateCcw,
  LocateFixed,
  ExternalLink,
  Minus,
  MoreHorizontal,
  Settings2,
  AlertTriangle,
  Globe,
  Plus,
  X,
  Trash2,
  Check,
  ChevronLeft,
  ChevronRight,
  Search,
} from "lucide-react"
import ChatWebView, {
  type ChatWebViewHandle,
  type WebviewNavigationState,
} from "./ChatWebView"
import AppSearchModal from "./AppSearchModal"
import {
  CHAT_PRESETS,
  defaultMeta,
  ENTERTAINMENT_PRESETS,
  FailedState,
  ProviderTab,
  type CustomTab,
  type Preset,
  type Provider,
} from "./ChatPanelParts"
export type { CustomTab, Provider } from "./ChatPanelParts"
import {
  desktop,
  resetPanelPosition,
  resetPanelSize,
  type StorageWarningInfo,
  type DownloadCompleteInfo,
} from "../desktop/bridge"
import { useUnreadCounts } from "../hooks/useUnreadCounts"
import { useAppUpdate } from "../hooks/useAppUpdate"
import { useTranslation } from "../utils/i18n"

type LoadState = "ready" | "failed"

export default function ChatPanel({
  initialProvider = "messenger",
}: {
  initialProvider?: Provider
}) {
  const { t } = useTranslation()
  const [provider, setProvider] = useState<Provider>(initialProvider)
  const [state, setState] = useState<LoadState>("ready")
  const [menuOpen, setMenuOpen] = useState(false)
  const [customTab, setCustomTab] = useState<CustomTab | null>(() => {
    try {
      const raw = localStorage.getItem("bubble.customTab")
      if (!raw) return null
      const parsed = JSON.parse(raw)
      if (
        parsed &&
        typeof parsed.name === "string" &&
        typeof parsed.url === "string"
      ) {
        return parsed
      }
    } catch {}
    return null
  })
  const [addModalOpen, setAddModalOpen] = useState(false)
  const [navStates, setNavStates] = useState<
    Record<Provider, WebviewNavigationState>
  >({
    messenger: { canGoBack: false, canGoForward: false },
    zalo: { canGoBack: false, canGoForward: false },
    custom: { canGoBack: false, canGoForward: false },
  })
  const [tabContextMenu, setTabContextMenu] = useState<{
    x: number
    y: number
    provider: Provider
  } | null>(null)
  const [visitedProviders, setVisitedProviders] = useState<Set<Provider>>(
    () => new Set([initialProvider]),
  )

  const menuContainerRef = useRef<HTMLDivElement>(null)
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const tabContextMenuRef = useRef<HTMLDivElement>(null)
  const webviewRefs = useRef<Partial<Record<Provider, ChatWebViewHandle | null>>>({})

  useEffect(() => {
    if (!menuOpen && !tabContextMenu) return

    const handlePointerDownOutside = (e: PointerEvent | MouseEvent) => {
      const target = e.target as Node | null

      if (menuOpen) {
        if (
          menuContainerRef.current &&
          !menuContainerRef.current.contains(target) &&
          menuButtonRef.current &&
          !menuButtonRef.current.contains(target)
        ) {
          setMenuOpen(false)
        }
      }

      if (tabContextMenu) {
        if (
          tabContextMenuRef.current &&
          !tabContextMenuRef.current.contains(target)
        ) {
          setTabContextMenu(null)
        }
      }
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (menuOpen) setMenuOpen(false)
        if (tabContextMenu) setTabContextMenu(null)
      }
    }

    const handleBlur = () => {
      if (menuOpen) setMenuOpen(false)
      if (tabContextMenu) setTabContextMenu(null)
    }

    window.addEventListener("pointerdown", handlePointerDownOutside, true)
    window.addEventListener("keydown", handleKeyDown)
    window.addEventListener("blur", handleBlur)

    return () => {
      window.removeEventListener("pointerdown", handlePointerDownOutside, true)
      window.removeEventListener("keydown", handleKeyDown)
      window.removeEventListener("blur", handleBlur)
    }
  }, [menuOpen, tabContextMenu])

  const unread = useUnreadCounts()
  const [performanceMode, setPerformanceMode] = useState(
    () => localStorage.getItem("bubble.performanceMode") || "Balanced",
  )

  useEffect(() => {
    desktop()?.reportActiveTab?.(provider)
  }, [provider])
  const [panelSize, setPanelSize] = useState({
    width: typeof window !== "undefined" ? window.innerWidth : 375,
    height: typeof window !== "undefined" ? window.innerHeight : 560,
  })

  useEffect(() => {
    const handleResize = () => {
      setPanelSize({
        width: window.innerWidth,
        height: window.innerHeight,
      })
    }
    window.addEventListener("resize", handleResize)
    return () => window.removeEventListener("resize", handleResize)
  }, [])

  const isCompact = panelSize.width < 340
  const isWide = panelSize.width >= 460
  const resizeToken = `${panelSize.width}x${panelSize.height}`
  const [panelVisible, setPanelVisible] = useState(false)
  const [isPanelDragging, setIsPanelDragging] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const { updateInfo, openUpdateDownload } = useAppUpdate()
  const [storageWarning, setStorageWarning] =
    useState<StorageWarningInfo | null>(null)
  const [warningDismissed, setWarningDismissed] = useState(false)
  const [isCleaningStorage, setIsCleaningStorage] = useState(false)
  const [downloadToast, setDownloadToast] =
    useState<DownloadCompleteInfo | null>(null)

  useEffect(() => {
    const offWarn = desktop()?.onStorageWarning?.((info) => {
      setStorageWarning(info)
      setWarningDismissed(false)
    })
    const offDown = desktop()?.onDownloadComplete?.((info) => {
      setDownloadToast(info)
      setTimeout(() => setDownloadToast(null), 4500)
    })
    return () => {
      offWarn?.()
      offDown?.()
    }
  }, [])

  const handleCleanCache = async () => {
    setIsCleaningStorage(true)
    try {
      await desktop()?.clearCustomCache?.()
      setStorageWarning(null)
    } catch {}
    setIsCleaningStorage(false)
  }

  const handleSwitchPreset = (preset: Preset) => {
    const newTab: CustomTab = {
      name: preset.name,
      url: preset.url,
      color: preset.color,
    }
    localStorage.setItem("bubble.customTab", JSON.stringify(newTab))
    setCustomTab(newTab)
    setNavStates((prev) => ({
      ...prev,
      custom: { canGoBack: false, canGoForward: false },
    }))
    setVisitedProviders((prev) => new Set(prev).add("custom"))
    setProvider("custom")
    setState("ready")
    setReloadKey((k) => k + 1)
    setTabContextMenu(null)
  }

  useEffect(() => {
    setProvider(initialProvider)
    setState("ready")
  }, [initialProvider])

  useEffect(() => {
    const update = (mode: string) => setPerformanceMode(mode)
    const onLocalChange = (event: Event) =>
      update((event as CustomEvent<string>).detail)
    const off = desktop()?.onPerformance(update)
    const offReload = desktop()?.onReloadProvider?.((p) => {
      if (p === provider || p === "all") {
        reload()
      }
    })
    const offVisibility = desktop()?.onPanelVisibility?.(setPanelVisible)
    window.addEventListener("bubble:performance", onLocalChange)
    return () => {
      window.removeEventListener("bubble:performance", onLocalChange)
      off?.()
      offReload?.()
      offVisibility?.()
    }
  }, [provider])

  useEffect(() => {
    if (performanceMode !== "Balanced") return
    const timer = window.setTimeout(() => {
      setVisitedProviders(new Set([provider]))
    }, 60000)
    return () => window.clearTimeout(timer)
  }, [performanceMode, provider])

  const openExternal = (targetProvider: Provider = provider) => {
    const url =
      targetProvider === "messenger"
        ? defaultMeta.messenger.url
        : targetProvider === "zalo"
          ? defaultMeta.zalo.url
          : customTab?.url
    if (url) desktop()?.openExternal(url)
  }

  const reload = (targetProvider: Provider = provider) => {
    if (targetProvider !== provider) {
      selectProvider(targetProvider)
    }
    setState("ready")
    setReloadKey((key) => key + 1)
  }

  const selectProvider = useCallback((next: Provider) => {
    setVisitedProviders((prev) => new Set(prev).add(next))
    setProvider(next)
    setState("ready")
  }, [])

  const handleGoBack = useCallback(() => {
    webviewRefs.current[provider]?.goBack()
  }, [provider])

  const handleGoForward = useCallback(() => {
    webviewRefs.current[provider]?.goForward()
  }, [provider])

  const handleNavigationStateChange = useCallback(
    (targetProvider: Provider, nextState: WebviewNavigationState) => {
      setNavStates((prev) => {
        const current = prev[targetProvider]
        if (
          current.canGoBack === nextState.canGoBack &&
          current.canGoForward === nextState.canGoForward
        ) {
          return prev
        }
        return { ...prev, [targetProvider]: nextState }
      })
    },
    [],
  )

  const activeNavState = navStates[provider]

  const switchTabByShortcut = useCallback(
    (payload: { index?: number; delta?: number }) => {
      const availableTabs: Provider[] = customTab
        ? ["messenger", "zalo", "custom"]
        : ["messenger", "zalo"]

      if (typeof payload.index === "number") {
        if (payload.index === 0) selectProvider("messenger")
        else if (payload.index === 1) selectProvider("zalo")
        else if (payload.index === 2) {
          if (customTab) selectProvider("custom")
          else setAddModalOpen(true)
        }
        return
      }

      if (typeof payload.delta === "number" && availableTabs.length > 0) {
        const currentIndex = availableTabs.indexOf(provider)
        const baseIndex = currentIndex >= 0 ? currentIndex : 0
        const nextIndex =
          (baseIndex + payload.delta + availableTabs.length) %
          availableTabs.length
        selectProvider(availableTabs[nextIndex])
      }
    },
    [customTab, provider, selectProvider],
  )

  useEffect(() => {
    const offShortcut = desktop()?.onPanelShortcut?.((payload) => {
      if (payload.action === "switch-tab") {
        switchTabByShortcut(payload)
      } else if (payload.action === "nav-back") {
        handleGoBack()
      } else if (payload.action === "nav-forward") {
        handleGoForward()
      }
    })
    return () => {
      offShortcut?.()
    }
  }, [switchTabByShortcut, handleGoBack, handleGoForward])

  const handleAddTab = (newTab: CustomTab) => {
    setCustomTab(newTab)
    try {
      localStorage.setItem("bubble.customTab", JSON.stringify(newTab))
    } catch {}
    setNavStates((prev) => ({
      ...prev,
      custom: { canGoBack: false, canGoForward: false },
    }))
    selectProvider("custom")
    setAddModalOpen(false)
  }

  const handleRemoveTab = () => {
    setCustomTab(null)
    try {
      localStorage.removeItem("bubble.customTab")
    } catch {}
    setVisitedProviders((prev) => {
      const next = new Set(prev)
      next.delete("custom")
      return next
    })
    setNavStates((prev) => ({
      ...prev,
      custom: { canGoBack: false, canGoForward: false },
    }))
    desktop()?.reportUnread("custom", 0)
    if (provider === "custom") {
      selectProvider("messenger")
    }
  }

  // Memory optimization strategy:
  // - Low Memory: Only mounts the active tab. All background tabs are destroyed immediately.
  // - Balanced (Default): Lazy-mounts tabs, then unloads inactive tabs after one minute.
  // - Instant Switching: Keeps all visited tabs mounted in background.
  const keepProvidersMounted = performanceMode !== "Low Memory"
  const shouldRenderWebviews = performanceMode !== "Low Memory" || panelVisible

  const mountedProviders: Provider[] = useMemo(() => {
    if (performanceMode === "Low Memory") {
      return [provider]
    }
    if (performanceMode === "Instant Switching") {
      return Array.from(visitedProviders).filter(
        (p) => p !== "custom" || Boolean(customTab),
      )
    }
    // Balanced mode (default):
    return Array.from(visitedProviders).filter((p) => {
      if (p === "custom") {
        return Boolean(customTab) && provider === "custom"
      }
      return true
    })
  }, [performanceMode, visitedProviders, provider, customTab])

  const handleHeaderMouseDown = useCallback((e: React.MouseEvent) => {
    const target = e.target as HTMLElement
    if (
      target.closest("button, [role='button'], input, textarea, a, .no-drag")
    ) {
      return
    }
    if (e.button !== 0) return

    e.preventDefault()

    const startX = window.screenX
    const startY = window.screenY

    const startScreenX = e.screenX
    const startScreenY = e.screenY

    let rafId: number | null = null
    let pendingPosition: [number, number] | null = null

    const flushPosition = () => {
      rafId = null
      if (!pendingPosition) return
      desktop()?.setPanelPosition?.(pendingPosition[0], pendingPosition[1])
      pendingPosition = null
    }

    setIsPanelDragging(true)

    const onMouseMove = (moveEvent: MouseEvent) => {
      const dx = moveEvent.screenX - startScreenX
      const dy = moveEvent.screenY - startScreenY
      const nextX = Math.round(startX + dx)
      const nextY = Math.round(startY + dy)

      pendingPosition = [nextX, nextY]
      if (!rafId) rafId = requestAnimationFrame(flushPosition)
    }

    const onMouseUp = () => {
      if (rafId) cancelAnimationFrame(rafId)
      flushPosition()
      window.removeEventListener("mousemove", onMouseMove)
      window.removeEventListener("mouseup", onMouseUp)
      setIsPanelDragging(false)
    }

    window.addEventListener("mousemove", onMouseMove)
    window.addEventListener("mouseup", onMouseUp)
  }, [])

  return (
    <div className="relative flex h-full w-full min-h-0 max-w-full flex-col overflow-hidden border-border bg-panel text-foreground">
      {/* Header with tabs */}
      <div
        className="flex min-w-0 items-center justify-between gap-1 border-b border-border/70 bg-card px-1.5 py-1 select-none cursor-grab active:cursor-grabbing"
        onContextMenu={(e) => {
          e.preventDefault()
          setMenuOpen((prev) => !prev)
        }}
        onMouseDown={handleHeaderMouseDown}
      >
        <div className="flex min-w-0 flex-1 items-center gap-1 overflow-hidden">
          {/* Always-visible Back / Forward navigation */}
          <div className="flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              onClick={handleGoBack}
              disabled={!activeNavState.canGoBack}
              title={t("navBack")}
              aria-label={t("navBack")}
              className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-all hover:bg-muted hover:text-foreground active:scale-95 disabled:opacity-30 disabled:pointer-events-none cursor-pointer no-drag"
            >
              <ChevronLeft size={13} />
            </button>
            <button
              type="button"
              onClick={handleGoForward}
              disabled={!activeNavState.canGoForward}
              title={t("navForward")}
              aria-label={t("navForward")}
              className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-all hover:bg-muted hover:text-foreground active:scale-95 disabled:opacity-30 disabled:pointer-events-none cursor-pointer no-drag"
            >
              <ChevronRight size={13} />
            </button>
          </div>

          <div className="flex min-w-0 items-center gap-0.5 overflow-hidden rounded-lg bg-muted/70 p-0.5">
            <ProviderTab
              provider="messenger"
              active={provider === "messenger"}
              unread={unread.messenger}
              compact={isCompact}
              onClick={() => selectProvider("messenger")}
              onContextMenu={(e) => {
                e.preventDefault()
                e.stopPropagation()
                setTabContextMenu({
                  x: e.clientX,
                  y: e.clientY,
                  provider: "messenger",
                })
              }}
            />
            <ProviderTab
              provider="zalo"
              active={provider === "zalo"}
              unread={unread.zalo}
              compact={isCompact}
              onClick={() => selectProvider("zalo")}
              onContextMenu={(e) => {
                e.preventDefault()
                e.stopPropagation()
                setTabContextMenu({
                  x: e.clientX,
                  y: e.clientY,
                  provider: "zalo",
                })
              }}
            />
            {customTab && (
              <ProviderTab
                provider="custom"
                active={provider === "custom"}
                unread={unread.custom || 0}
                customName={customTab.name}
                customColor={customTab.color}
                compact={isCompact}
                onClick={() => selectProvider("custom")}
                onRemove={handleRemoveTab}
                onContextMenu={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  setTabContextMenu({
                    x: e.clientX,
                    y: e.clientY,
                    provider: "custom",
                  })
                }}
              />
            )}
            {!customTab && (
              <button
                type="button"
                onClick={() => setAddModalOpen(true)}
                title={t("searchApps")}
                aria-label={t("searchApps")}
                className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-all hover:bg-card hover:text-foreground active:scale-95 cursor-pointer"
              >
                <Plus size={11} />
              </button>
            )}
          </div>
        </div>

        {/* Action Controls & Options */}
        <div className="flex items-center gap-0.5">
          {isWide && (
            <>
              <button
                type="button"
                onClick={() => reload()}
                title={t("reload")}
                aria-label={t("reload")}
                className="flex h-5 w-5 items-center justify-center rounded-md text-muted-foreground transition-all hover:bg-muted hover:text-foreground active:scale-95 cursor-pointer"
              >
                <RotateCw size={12} />
              </button>
              <button
                type="button"
                onClick={() => openExternal()}
                title={t("openInBrowser")}
                aria-label={t("openInBrowser")}
                className="flex h-5 w-5 items-center justify-center rounded-md text-muted-foreground transition-all hover:bg-muted hover:text-foreground active:scale-95 cursor-pointer"
              >
                <ExternalLink size={12} />
              </button>
              <button
                type="button"
                onClick={resetPanelPosition}
                title={t("resetPanelPosition")}
                aria-label={t("resetPanelPosition")}
                className="flex h-5 w-5 items-center justify-center rounded-md text-muted-foreground transition-all hover:bg-muted hover:text-foreground active:scale-95 cursor-pointer"
              >
                <LocateFixed size={12} />
              </button>
              <div className="mx-0.5 h-3 w-px bg-border/40" />
            </>
          )}

          {/* Options menu */}
          <div className="relative">
            <button
              ref={menuButtonRef}
              onClick={() => setMenuOpen((open) => !open)}
              title={t("options")}
              aria-label={t("options")}
              className="flex h-5 w-5 items-center justify-center rounded-md text-muted-foreground transition-all hover:bg-muted hover:text-foreground active:scale-95 cursor-pointer no-drag"
            >
              <MoreHorizontal size={13} />
            </button>
            {menuOpen && (
              <>
                <div
                  className="fixed inset-0 z-20 bg-transparent no-drag"
                  onMouseDown={(e) => {
                    e.stopPropagation()
                    setMenuOpen(false)
                  }}
                  onTouchStart={(e) => {
                    e.stopPropagation()
                    setMenuOpen(false)
                  }}
                  onClick={(e) => {
                    e.stopPropagation()
                    setMenuOpen(false)
                  }}
                />
                <div
                  ref={menuContainerRef}
                  className="absolute right-0 top-8 z-30 w-[200px] rounded-xl border border-border bg-card p-1 shadow-e3 animate-scale-in stagger-children no-drag"
                >
                  <button
                    onClick={() => {
                      reload()
                      setMenuOpen(false)
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] font-medium transition-colors hover:bg-muted cursor-pointer animate-fade-in"
                  >
                    <RotateCw size={15} className="text-muted-foreground" />{" "}
                    {t("reload")}
                  </button>
                  <button
                    onClick={() => {
                      openExternal()
                      setMenuOpen(false)
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] font-medium transition-colors hover:bg-muted cursor-pointer animate-fade-in"
                  >
                    <ExternalLink size={15} className="text-muted-foreground" />{" "}
                    {t("openInBrowser")}
                  </button>
                  {customTab && (
                    <button
                      onClick={() => {
                        setMenuOpen(false)
                        handleRemoveTab()
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] font-medium text-danger transition-colors hover:bg-danger/10 cursor-pointer animate-fade-in"
                    >
                      <Trash2 size={15} />{" "}
                      {t("removeCustomTab", { name: customTab.name })}
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setMenuOpen(false)
                      desktop()?.openProvider("settings")
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] font-medium transition-colors hover:bg-muted cursor-pointer animate-fade-in"
                  >
                    <Settings2 size={15} className="text-muted-foreground" />{" "}
                    {t("openSettings")}
                  </button>
                  <button
                    onClick={() => {
                      setMenuOpen(false)
                      resetPanelPosition()
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] font-medium transition-colors hover:bg-muted cursor-pointer animate-fade-in"
                  >
                    <LocateFixed size={15} className="text-muted-foreground" />{" "}
                    {t("resetPanelPosition")}
                  </button>
                  <button
                    onClick={() => {
                      setMenuOpen(false)
                      resetPanelSize()
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] font-medium transition-colors hover:bg-muted cursor-pointer animate-fade-in"
                  >
                    <RotateCcw size={15} className="text-muted-foreground" />{" "}
                    {t("resetPanelSize")}
                  </button>
                  <div className="my-0.5 mx-2 h-px bg-border/50" />
                  <button
                    onClick={() => {
                      desktop()?.collapsePanel()
                      setMenuOpen(false)
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] font-medium text-danger transition-colors hover:bg-danger/10 cursor-pointer animate-fade-in"
                  >
                    <Minus size={15} /> {t("collapsePanel")}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {updateInfo.status === "available" && (
        <button
          type="button"
          onClick={() => void openUpdateDownload()}
          className="flex items-center justify-between bg-emerald-500/15 px-3 py-1.5 text-left text-[11px] font-medium text-emerald-500 hover:bg-emerald-500/20"
        >
          <span>Update available: {updateInfo.latestVersion}</span>
          <span className="font-semibold underline">
            {updateInfo.downloadUrl ? "Download" : "View release"}
          </span>
        </button>
      )}

      {storageWarning && provider === "custom" && !warningDismissed && (
        <div className="flex items-center justify-between gap-2 border-b border-amber-500/30 bg-amber-500/15 px-2.5 py-1 text-xs text-amber-900 dark:text-amber-200 backdrop-blur-md animate-fade-in select-none">
          <div className="flex items-center gap-1.5 min-w-0">
            <AlertTriangle
              size={13}
              className="text-amber-600 dark:text-amber-400 shrink-0"
            />
            <span className="truncate text-[11px]">
              {t("storageWarningBanner", {
                name: customTab?.name || "Tab 3",
                size: storageWarning.sizeMB,
                threshold: storageWarning.thresholdMB,
              })}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleCleanCache}
              disabled={isCleaningStorage}
              className="rounded bg-amber-500/20 hover:bg-amber-500/35 text-amber-950 dark:text-amber-200 px-1.5 py-0.5 font-medium transition-colors cursor-pointer text-[10px] disabled:opacity-50"
            >
              {isCleaningStorage ? t("cleaning") : t("clearCacheOnly")}
            </button>
            <button
              type="button"
              onClick={() => setWarningDismissed(true)}
              className="text-amber-700 hover:text-amber-950 dark:text-amber-400/70 dark:hover:text-amber-200 transition-colors cursor-pointer p-0.5"
              title={t("dismiss")}
              aria-label={t("dismiss")}
            >
              <X size={12} />
            </button>
          </div>
        </div>
      )}

      {/* main embedded area */}
      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        {!shouldRenderWebviews ? null : state === "ready" &&
          keepProvidersMounted ? (
          <div className="relative h-full w-full flex-1">
            {mountedProviders.map((item) => (
              <div
                key={item === "custom" ? `custom-${customTab?.url}` : item}
                className={`absolute inset-0 ${
                  provider === item ? "" : "invisible pointer-events-none"
                }`}
              >
                <ChatWebView
                  ref={(handle) => {
                    webviewRefs.current[item] = handle
                  }}
                  provider={item}
                  url={
                    item === "custom"
                      ? customTab?.url || "about:blank"
                      : defaultMeta[item].url
                  }
                  active={provider === item}
                  resizeToken={resizeToken}
                  reloadToken={provider === item ? reloadKey : 0}
                  onNavigationStateChange={(nextNav) =>
                    handleNavigationStateChange(item, nextNav)
                  }
                  onStateChange={(nextState) => {
                    if (provider === item) {
                      setState(nextState)
                    }
                  }}
                />
              </div>
            ))}
          </div>
        ) : state === "ready" ? (
          <ChatWebView
            ref={(handle) => {
              webviewRefs.current[provider] = handle
            }}
            key={`${provider}-${reloadKey}-${
              provider === "custom" ? customTab?.url : ""
            }`}
            provider={provider}
            url={
              provider === "custom"
                ? customTab?.url || "about:blank"
                : defaultMeta[provider].url
            }
            active
            resizeToken={resizeToken}
            reloadToken={reloadKey}
            onNavigationStateChange={(nextNav) =>
              handleNavigationStateChange(provider, nextNav)
            }
            onStateChange={setState}
          />
        ) : (
          <FailedState onReload={() => reload()} />
        )}

        {addModalOpen && (
          <AppSearchModal
            onSelect={handleAddTab}
            onClose={() => setAddModalOpen(false)}
          />
        )}

        {/* Context menu for tabs */}
        {tabContextMenu && (
          <>
            <div
              className="fixed inset-0 z-40 bg-transparent no-drag"
              onMouseDown={(e) => {
                e.stopPropagation()
                setTabContextMenu(null)
              }}
              onTouchStart={(e) => {
                e.stopPropagation()
                setTabContextMenu(null)
              }}
              onClick={(e) => {
                e.stopPropagation()
                setTabContextMenu(null)
              }}
              onContextMenu={(e) => {
                e.preventDefault()
                e.stopPropagation()
                setTabContextMenu(null)
              }}
            />
            <div
              ref={tabContextMenuRef}
              style={{
                top: Math.min(
                  tabContextMenu.y + 6,
                  Math.max(10, panelSize.height - 300),
                ),
                left: Math.max(
                  10,
                  Math.min(
                    tabContextMenu.x - 20,
                    Math.max(10, panelSize.width - 240),
                  ),
                ),
              }}
              className="fixed z-50 w-[230px] rounded-xl border border-border bg-card p-1 shadow-e3 text-foreground select-none animate-scale-in stagger-children no-drag"
            >
              {tabContextMenu.provider === "custom" ? (
                <>
                  <div className="px-2.5 py-1.5 text-[10.5px] font-semibold tracking-wider text-muted-foreground/70 uppercase">
                    {t("switchTabQuickly")}
                  </div>

                  {ENTERTAINMENT_PRESETS.map((p) => {
                    const isCurrent = customTab?.url === p.url
                    const Icon = p.Icon || Globe
                    return (
                      <button
                        key={p.name}
                        type="button"
                        onClick={() => handleSwitchPreset(p)}
                        className={`flex w-full items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] font-medium transition-colors hover:bg-muted cursor-pointer animate-fade-in ${
                          isCurrent
                            ? "bg-muted/60 text-foreground"
                            : "text-foreground/90"
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <Icon size={16} style={{ color: p.color }} />
                          <span>{p.name}</span>
                        </div>
                        {isCurrent && (
                          <Check size={15} className="text-primary" />
                        )}
                      </button>
                    )
                  })}

                  <div className="my-0.5 mx-2 border-t border-border/50" />

                  <div className="px-2.5 py-1 text-[10.5px] font-semibold tracking-wider text-muted-foreground/70 uppercase">
                    {t("chatAndAi")}
                  </div>

                  {CHAT_PRESETS.slice(0, 3).map((p) => {
                    const isCurrent = customTab?.url === p.url
                    return (
                      <button
                        key={p.name}
                        type="button"
                        onClick={() => handleSwitchPreset(p)}
                        className={`flex w-full items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] font-medium transition-colors hover:bg-muted cursor-pointer animate-fade-in ${
                          isCurrent
                            ? "bg-muted/60 text-foreground"
                            : "text-foreground/90"
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <Globe size={16} style={{ color: p.color }} />
                          <span>{p.name}</span>
                        </div>
                        {isCurrent && (
                          <Check size={15} className="text-primary" />
                        )}
                      </button>
                    )
                  })}

                  <div className="my-0.5 mx-2 border-t border-border/50" />

                  <button
                    type="button"
                    onClick={() => {
                      setTabContextMenu(null)
                      setAddModalOpen(true)
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] font-medium hover:bg-muted cursor-pointer text-foreground/90 animate-fade-in"
                  >
                    <Search size={15} className="text-muted-foreground" />
                    <span>{t("searchAndSwitchApp")}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setTabContextMenu(null)
                      reload("custom")
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] font-medium hover:bg-muted cursor-pointer text-foreground/90 animate-fade-in"
                  >
                    <RotateCw size={15} className="text-muted-foreground" />
                    <span>{t("reload")}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setTabContextMenu(null)
                      handleRemoveTab()
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] font-medium text-danger hover:bg-danger/10 cursor-pointer animate-fade-in"
                  >
                    <Trash2 size={15} />
                    <span>{t("removeThisTab")}</span>
                  </button>
                </>
              ) : (
                <>
                  <div className="px-2.5 py-1.5 text-[10.5px] font-semibold tracking-wider text-muted-foreground/70 uppercase">
                    {defaultMeta[tabContextMenu.provider]?.name ||
                      tabContextMenu.provider}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const p = tabContextMenu.provider
                      setTabContextMenu(null)
                      reload(p)
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] font-medium hover:bg-muted cursor-pointer text-foreground/90 animate-fade-in"
                  >
                    <RotateCw size={15} className="text-muted-foreground" />
                    <span>{t("reload")}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const p = tabContextMenu.provider
                      setTabContextMenu(null)
                      openExternal(p)
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] font-medium hover:bg-muted cursor-pointer text-foreground/90 animate-fade-in"
                  >
                    <ExternalLink size={15} className="text-muted-foreground" />
                    <span>{t("openInBrowser")}</span>
                  </button>
                </>
              )}
            </div>
          </>
        )}
      </div>

      {downloadToast && (
        <div className="absolute bottom-2.5 left-2.5 right-2.5 z-40 flex items-center justify-between gap-2 rounded-xl border border-emerald-500/40 bg-card/95 px-3 py-2 text-xs text-foreground shadow-xl backdrop-blur-md animate-scale-in">
          <div className="flex items-center gap-2 min-w-0">
            <Check size={14} className="text-emerald-400 shrink-0" />
            <span className="truncate font-medium text-[11px]">
              {t("downloadComplete", { name: downloadToast.fileName })}
            </span>
          </div>
          <button
            type="button"
            onClick={() => desktop()?.openSessionStorage()}
            className="text-[11px] text-primary hover:underline shrink-0 cursor-pointer font-medium"
          >
            {t("openFolder")}
          </button>
        </div>
      )}
      {isPanelDragging && (
        <div className="fixed inset-0 z-[60] cursor-grabbing select-none" />
      )}
    </div>
  )
}
