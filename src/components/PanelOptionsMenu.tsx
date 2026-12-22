import { useEffect, useState, type RefObject } from "react"
import {
  ExternalLink,
  Minus,
  MoreHorizontal,
  RotateCcw,
  RotateCw,
  Search,
  Settings2,
  ShieldCheck,
  Trash2,
} from "lucide-react"
import type { CustomTab } from "./ChatPanelParts"
import { desktop } from "../desktop/bridge"
import { useTranslation } from "../utils/i18n"

type PanelOptionsMenuProps = {
  open: boolean
  onToggle: () => void
  onClose: () => void
  buttonRef: RefObject<HTMLButtonElement | null>
  containerRef: RefObject<HTMLDivElement | null>
  isWide: boolean
  customTab: CustomTab | null
  onReload: () => void
  onOpenExternal: () => void
  onOpenAppSearch: () => void
  onRemoveCustomTab: () => void
  onResetLayout: () => void
  onOpenSettings: () => void
  onCollapse: () => void
}

export default function PanelOptionsMenu({
  open,
  onToggle,
  onClose,
  buttonRef,
  containerRef,
  isWide,
  customTab,
  onReload,
  onOpenExternal,
  onOpenAppSearch,
  onRemoveCustomTab,
  onResetLayout,
  onOpenSettings,
  onCollapse,
}: PanelOptionsMenuProps) {
  const { t } = useTranslation()
  const [adBlockOn, setAdBlockOn] = useState(
    () => localStorage.getItem("bubble.adBlock") !== "false",
  )

  useEffect(() => {
    let active = true
    desktop()
      ?.getSettings()
      .then((settings) => {
        if (active && typeof settings?.adBlock === "boolean") {
          setAdBlockOn(settings.adBlock)
        }
      })
      .catch(() => {})
    const offAdBlock = desktop()?.onAdBlockChange?.((enabled) => {
      if (active) setAdBlockOn(enabled)
    })
    return () => {
      active = false
      offAdBlock?.()
    }
  }, [])

  const handleToggleAdBlock = () => {
    const next = !adBlockOn
    setAdBlockOn(next)
    try {
      localStorage.setItem("bubble.adBlock", String(next))
    } catch {}
    desktop()?.setAdBlock?.(next)
  }

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={onToggle}
        title={t("options")}
        aria-label={t("options")}
        aria-expanded={open}
        className="flex h-5 w-5 items-center justify-center rounded-md text-muted-foreground transition-all hover:bg-muted hover:text-foreground active:scale-95 cursor-pointer no-drag"
      >
        <MoreHorizontal size={13} />
      </button>
      {open && (
        <>
          <div
            className="fixed inset-0 z-20 bg-transparent no-drag"
            onMouseDown={(e) => {
              e.stopPropagation()
              onClose()
            }}
            onTouchStart={(e) => {
              e.stopPropagation()
              onClose()
            }}
            onClick={(e) => {
              e.stopPropagation()
              onClose()
            }}
          />
          <div
            ref={containerRef}
            className="absolute right-0 top-8 z-30 w-[220px] rounded-xl border border-border bg-card p-1 shadow-e3 animate-scale-in stagger-children no-drag"
          >
            <div className="px-2.5 pt-1.5 pb-1 text-[10px] font-semibold tracking-wider text-muted-foreground/70 uppercase">
              {t("menuCurrentPage")}
            </div>
            {!isWide && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onReload()
                    onClose()
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[12.5px] font-medium transition-colors hover:bg-muted cursor-pointer animate-fade-in"
                >
                  <RotateCw size={14} className="text-muted-foreground" />
                  <span>{t("reload")}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onOpenExternal()
                    onClose()
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[12.5px] font-medium transition-colors hover:bg-muted cursor-pointer animate-fade-in"
                >
                  <ExternalLink size={14} className="text-muted-foreground" />
                  <span>{t("openInBrowser")}</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => {
                onClose()
                onOpenAppSearch()
              }}
              className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[12.5px] font-medium transition-colors hover:bg-muted cursor-pointer animate-fade-in"
            >
              <Search size={14} className="text-muted-foreground" />
              <span className="truncate">
                {t(customTab ? "searchAndSwitchApp" : "searchApps")}
              </span>
            </button>
            {customTab && (
              <button
                type="button"
                onClick={() => {
                  onClose()
                  onRemoveCustomTab()
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[12.5px] font-medium text-danger transition-colors hover:bg-danger/10 cursor-pointer animate-fade-in"
              >
                <Trash2 size={14} />
                <span className="truncate">
                  {t("removeCustomTab", { name: customTab.name })}
                </span>
              </button>
            )}

            <div className="my-1 mx-2 h-px bg-border/50" />
            <div className="px-2.5 pt-1 pb-1 text-[10px] font-semibold tracking-wider text-muted-foreground/70 uppercase">
              {t("menuQuickControls")}
            </div>
            <button
              type="button"
              onClick={handleToggleAdBlock}
              aria-pressed={adBlockOn}
              className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-[12.5px] font-medium transition-colors hover:bg-muted cursor-pointer animate-fade-in"
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <ShieldCheck
                  size={14}
                  className={
                    adBlockOn ? "text-emerald-500" : "text-muted-foreground"
                  }
                />
                <span className="truncate">{t("adBlockShort")}</span>
              </span>
              <span
                className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                  adBlockOn
                    ? "bg-emerald-500/15 text-emerald-500"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {t(adBlockOn ? "statusOn" : "statusOff")}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose()
                onResetLayout()
              }}
              className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[12.5px] font-medium transition-colors hover:bg-muted cursor-pointer animate-fade-in"
            >
              <RotateCcw size={14} className="text-muted-foreground" />
              <span>{t("resetPanelLayout")}</span>
            </button>

            <div className="my-1 mx-2 h-px bg-border/50" />
            <button
              type="button"
              onClick={() => {
                onClose()
                onOpenSettings()
              }}
              className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[12.5px] font-medium transition-colors hover:bg-muted cursor-pointer animate-fade-in"
            >
              <Settings2 size={14} className="text-muted-foreground" />
              <span>{t("openSettings")}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onCollapse()
                onClose()
              }}
              className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[12.5px] font-medium text-foreground/90 transition-colors hover:bg-muted cursor-pointer animate-fade-in"
            >
              <Minus size={14} className="text-muted-foreground" />
              <span>{t("collapsePanel")}</span>
            </button>
          </div>
        </>
      )}
    </div>
  )
}
