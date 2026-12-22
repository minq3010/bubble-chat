import { useEffect, useState } from "react"
import { RotateCcw } from "lucide-react"
import {
  BubbleIcon,
  bubbleIconNames,
  type BubbleIconName,
} from "../BrandIcons"
import { Group, Segmented } from "./SettingsPrimitives"
import { desktop } from "../../desktop/bridge"
import { withTransitionSuppression } from "../../utils/theme"
import { useTranslation } from "../../utils/i18n"

const DEFAULT_THEME = "System"
const DEFAULT_SIZE = "Medium"
const DEFAULT_OPACITY = 100
const DEFAULT_ICON: BubbleIconName = "default"

const PREVIEW_ICON_SIZES: Record<string, number> = {
  Small: 32,
  Medium: 40,
  Large: 48,
}

export default function AppearancePane() {
  const { t } = useTranslation()
  const [theme, setTheme] = useState(
    () => localStorage.getItem("bubble.theme") || DEFAULT_THEME,
  )
  const [size, setSize] = useState(
    () => localStorage.getItem("bubble.bubbleSize") || DEFAULT_SIZE,
  )
  const [opacity, setOpacity] = useState(() => {
    const value = Number(localStorage.getItem("bubble.bubbleOpacity"))
    return value >= 20 && value <= 100 ? value : DEFAULT_OPACITY
  })
  const [icon, setIcon] = useState<BubbleIconName>(() => {
    const value = localStorage.getItem("bubble.bubbleIcon")
    return bubbleIconNames.includes(value as BubbleIconName)
      ? (value as BubbleIconName)
      : DEFAULT_ICON
  })

  useEffect(() => {
    let active = true
    desktop()
      ?.getSettings()
      .then((settings) => {
        if (!active || !settings) return
        if (settings.theme) setTheme(settings.theme)
        if (settings.bubbleSize) setSize(settings.bubbleSize)
        if (Number.isFinite(settings.bubbleOpacity)) {
          setOpacity(settings.bubbleOpacity)
        }
        if (bubbleIconNames.includes(settings.bubbleIcon as BubbleIconName)) {
          setIcon(settings.bubbleIcon as BubbleIconName)
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const saveTheme = (value: string) => {
    if (value === theme) return
    withTransitionSuppression(() => {
      setTheme(value)
      try {
        localStorage.setItem("bubble.theme", value)
      } catch {}
      desktop()?.setAppearance({ theme: value, bubbleSize: size })
      window.dispatchEvent(
        new CustomEvent("bubble:appearance", {
          detail: { key: "bubble.theme", value },
        }),
      )
    })
  }

  const saveSize = (value: string) => {
    if (value === size) return
    setSize(value)
    try {
      localStorage.setItem("bubble.bubbleSize", value)
    } catch {}
    desktop()?.setAppearance({ theme, bubbleSize: value })
    window.dispatchEvent(
      new CustomEvent("bubble:appearance", {
        detail: { key: "bubble.bubbleSize", value },
      }),
    )
  }

  const saveOpacity = (value: number) => {
    setOpacity(value)
    try {
      localStorage.setItem("bubble.bubbleOpacity", String(value))
    } catch {}
    desktop()?.setAppearance({ bubbleOpacity: value })
    window.dispatchEvent(
      new CustomEvent("bubble:appearance", {
        detail: { key: "bubble.bubbleOpacity", value: String(value) },
      }),
    )
  }

  const saveIcon = (value: BubbleIconName) => {
    setIcon(value)
    try {
      localStorage.setItem("bubble.bubbleIcon", value)
    } catch {}
    desktop()?.setAppearance({ bubbleIcon: value })
    window.dispatchEvent(
      new CustomEvent("bubble:appearance", {
        detail: { key: "bubble.bubbleIcon", value },
      }),
    )
  }

  const isCustomized =
    theme !== DEFAULT_THEME ||
    size !== DEFAULT_SIZE ||
    opacity !== DEFAULT_OPACITY ||
    icon !== DEFAULT_ICON

  const handleResetAppearance = () => {
    saveTheme(DEFAULT_THEME)
    saveSize(DEFAULT_SIZE)
    saveOpacity(DEFAULT_OPACITY)
    saveIcon(DEFAULT_ICON)
  }

  const themeOptions = [
    { id: "System", label: t("themeSystem") },
    { id: "Light", label: t("themeLight") },
    { id: "Dark", label: t("themeDark") },
  ]

  const sizeOptions = [
    { id: "Small", label: t("bubbleSizeSmall") },
    { id: "Medium", label: t("bubbleSizeMedium") },
    { id: "Large", label: t("bubbleSizeLarge") },
  ]

  return (
    <div className="space-y-3.5 animate-fade-in">
      <div className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-card px-3.5 py-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="grid h-14 w-14 shrink-0 place-items-center rounded-xl border border-border/50 bg-muted/50">
            <div
              className="transition-all duration-200"
              style={{ opacity: opacity / 100 }}
            >
              <BubbleIcon
                name={icon}
                size={PREVIEW_ICON_SIZES[size] || PREVIEW_ICON_SIZES.Medium}
              />
            </div>
          </div>
          <div className="min-w-0">
            <div className="text-[12.5px] font-medium text-foreground">
              {t("appearancePreview")}
            </div>
            <div className="mt-0.5 font-mono text-[10.5px] text-muted-foreground">
              {size} • {opacity}%
            </div>
          </div>
        </div>
        {isCustomized && (
          <button
            type="button"
            onClick={handleResetAppearance}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-border/70 bg-muted/60 px-2.5 py-1 text-[11px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground active:scale-95 cursor-pointer"
          >
            <RotateCcw size={11} />
            <span>{t("resetAppearance")}</span>
          </button>
        )}
      </div>

      <Group title={t("themeMode")}>
        <div className="py-2.5">
          <Segmented
            options={themeOptions}
            value={theme}
            onChange={saveTheme}
          />
        </div>
      </Group>

      <Group title={t("bubbleSize")}>
        <div className="py-2.5">
          <Segmented options={sizeOptions} value={size} onChange={saveSize} />
        </div>
      </Group>

      <Group title={t("bubbleIcon")}>
        <div className="grid grid-cols-5 gap-2 py-2.5">
          {bubbleIconNames.map((name) => (
            <button
              key={name}
              type="button"
              aria-label={t(
                `icon${name[0].toUpperCase()}${name.slice(1)}` as "iconDefault",
              )}
              aria-pressed={icon === name}
              onClick={() => saveIcon(name)}
              className={`grid place-items-center rounded-lg border p-2 transition-all cursor-pointer ${
                icon === name
                  ? "border-primary bg-primary/10 ring-2 ring-primary/20 scale-105"
                  : "border-border/70 bg-card hover:bg-muted/60"
              }`}
            >
              <BubbleIcon name={name} size={28} />
            </button>
          ))}
        </div>
      </Group>

      <Group title={t("bubbleOpacity")}>
        <div className="py-2.5">
          <div className="flex items-center justify-between text-[11px] mb-1">
            <span className="text-muted-foreground">
              {t("bubbleOpacityDesc")}
            </span>
            <span className="shrink-0 pl-2 font-mono font-medium text-foreground">
              {opacity}%
            </span>
          </div>
          <input
            type="range"
            min="20"
            max="100"
            step="5"
            value={opacity}
            onChange={(e) => saveOpacity(Number(e.target.value))}
            className="w-full accent-primary cursor-pointer"
          />
        </div>
      </Group>
    </div>
  )
}
