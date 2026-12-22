import type { ComponentType, CSSProperties, MouseEvent } from "react"
import { AlertTriangle, Globe, X } from "lucide-react"
import {
  MessengerIcon,
  SpotifyIcon,
  TiktokIcon,
  YoutubeIcon,
  ZaloIcon,
} from "./BrandIcons"
import { APP_CATALOG, type SelectedAppTab } from "../data/appCatalog"
import { useTranslation } from "../utils/i18n"

export type Provider = "messenger" | "zalo" | "custom"
export type CustomTab = SelectedAppTab

export const defaultMeta = {
  messenger: {
    name: "Messenger",
    Icon: MessengerIcon,
    color: "var(--messenger)",
    url: "https://www.messenger.com",
  },
  zalo: {
    name: "Zalo",
    Icon: ZaloIcon,
    color: "var(--zalo)",
    url: "https://chat.zalo.me",
  },
} as const

type PresetIconProps = {
  className?: string
  size?: number
  style?: CSSProperties
}

export type Preset = {
  name: string
  url: string
  color: string
  Icon?: ComponentType<PresetIconProps>
}

export const ENTERTAINMENT_PRESETS: Preset[] = APP_CATALOG.filter((item) =>
  ["youtube", "tiktok", "spotify"].includes(item.id),
).map((item) => ({
  name: item.name,
  url: item.url,
  color: item.color,
  Icon: getCustomTabIcon(item.name, item.url),
}))

export const CHAT_PRESETS: Preset[] = APP_CATALOG.filter((item) =>
  ["telegram", "whatsapp", "discord", "chatgpt", "slack"].includes(item.id),
).map((item) => ({
  name: item.name,
  url: item.url,
  color: item.color,
}))

export function getCustomTabIcon(name?: string, url?: string) {
  const target = `${name || ""} ${url || ""}`.toLowerCase()
  if (target.includes("youtube") || target.includes("youtu.be"))
    return YoutubeIcon
  if (target.includes("tiktok")) return TiktokIcon
  if (target.includes("spotify")) return SpotifyIcon
  return Globe
}

export function ProviderTab({
  provider,
  active,
  unread = 0,
  customName,
  customColor,
  compact = false,
  onClick,
  onRemove,
  onContextMenu,
}: {
  provider: Provider
  active: boolean
  unread?: number
  customName?: string
  customColor?: string
  compact?: boolean
  onClick: () => void
  onRemove?: () => void
  onContextMenu?: (e: MouseEvent) => void
}) {
  const isCustom = provider === "custom"
  const name = isCustom ? customName || "Custom" : defaultMeta[provider].name
  const Icon = isCustom
    ? getCustomTabIcon(customName)
    : defaultMeta[provider].Icon
  const color = isCustom
    ? customColor || "var(--primary)"
    : defaultMeta[provider].color

  const showLabel = !compact || active
  const { t } = useTranslation()

  return (
    <div
      onClick={onClick}
      onContextMenu={onContextMenu}
      role="button"
      tabIndex={0}
      aria-pressed={active}
      title={name}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()
          onClick()
        }
      }}
      className={`group relative flex shrink-0 cursor-pointer items-center transition-all duration-150 outline-none select-none focus-visible:ring-1.5 focus-visible:ring-ring/50 ${
        compact
          ? "gap-1 px-1.5 py-0.5 text-[10.5px]"
          : "gap-1.5 px-2 py-0.5 text-[11.5px]"
      } font-medium rounded-md ${
        active
          ? "bg-card text-card-foreground shadow-xs font-semibold"
          : "text-muted-foreground hover:bg-card/70 hover:text-foreground"
      }`}
    >
      <Icon
        size={13}
        className="shrink-0 transition-transform duration-150 group-hover:scale-105"
        style={{ color: isCustom ? color : undefined }}
      />
      {showLabel && (
        <span
          className={`truncate transition-all duration-150 ${
            compact ? "max-w-[55px]" : "max-w-[80px]"
          }`}
        >
          {name}
        </span>
      )}
      {unread > 0 && (
        <span
          className={`flex items-center justify-center rounded-full font-bold text-white shadow-xs select-none leading-none ${
            unread > 9
              ? "h-3 min-w-3 px-0.5 text-[7.5px]"
              : "h-3 w-3 text-[8px]"
          }`}
          style={{ background: "var(--danger)" }}
        >
          {unread > 99 ? "99+" : unread}
        </span>
      )}
      {onRemove && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onRemove()
          }}
          title={t("removeThisTab")}
          aria-label={t("removeThisTab")}
          className="ml-0.5 -mr-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full text-muted-foreground/50 opacity-0 transition-all group-hover:opacity-100 hover:bg-danger/15 hover:text-danger"
        >
          <X size={9} />
        </button>
      )}
      {active && (
        <span
          className="absolute -bottom-[2px] left-1/2 h-[1.5px] w-3 -translate-x-1/2 rounded-full transition-all duration-200"
          style={{ background: color }}
        />
      )}
    </div>
  )
}

export function FailedState({ onReload }: { onReload: () => void }) {
  const { t } = useTranslation()
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 px-5 text-center sm:px-10">
      <div
        className="grid h-14 w-14 place-items-center rounded-2xl border border-border"
        style={{
          background: "color-mix(in srgb, var(--muted) 70%, transparent)",
        }}
      >
        <AlertTriangle className="text-danger" size={24} />
      </div>
      <div className="space-y-1.5">
        <h3 className="text-[15px] font-semibold">{t("pageFailed")}</h3>
        <p className="mx-auto max-w-[15rem] text-[12.5px] leading-relaxed text-muted-foreground">
          {t("pageFailedDesc")}
        </p>
      </div>
      <button
        onClick={onReload}
        className="mt-1 rounded-[9px] bg-danger px-4 py-1.5 text-[12.5px] font-medium text-white shadow-e1 transition-transform active:scale-[0.97] cursor-pointer"
      >
        {t("reload")}
      </button>
    </div>
  )
}
