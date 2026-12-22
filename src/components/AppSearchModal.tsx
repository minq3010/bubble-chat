import { useEffect, useMemo, useRef, useState } from "react"
import { ArrowUpRight, Clock, Globe, Search, X } from "lucide-react"
import {
  APP_CATALOG,
  APP_CATEGORY_ORDER,
  buildGoogleSearchTab,
  getHostname,
  loadRecentApps,
  resolveDirectUrl,
  saveRecentApp,
  searchAppCatalog,
  type AppCategory,
  type SelectedAppTab,
} from "../data/appCatalog"
import { getCustomTabIcon } from "./ChatPanelParts"
import { useTranslation } from "../utils/i18n"

type ModalEntry = {
  key: string
  index: number
  tab: SelectedAppTab
  subtitle: string
  kind: "recent" | "app" | "direct" | "google"
}

type ModalSection = {
  key: string
  title: string
  entries: ModalEntry[]
}

export default function AppSearchModal({
  onSelect,
  onClose,
}: {
  onSelect: (tab: SelectedAppTab) => void
  onClose: () => void
}) {
  const { t } = useTranslation()
  const [query, setQuery] = useState("")
  const [activeIndex, setActiveIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  const recentApps = useMemo(() => loadRecentApps(), [])

  const categoryLabels: Record<AppCategory, string> = useMemo(
    () => ({
      entertainment: t("categoryEntertainment"),
      ai_productivity: t("categoryAiProductivity"),
      chat_social: t("categoryChatSocial"),
      dev_tools: t("categoryDevTools"),
    }),
    [t],
  )

  const trimmedQuery = query.trim()

  const { flatEntries, sections } = useMemo(() => {
    const entries: ModalEntry[] = []
    const grouped: ModalSection[] = []

    const pushEntry = (item: Omit<ModalEntry, "index">): ModalEntry => {
      const entry: ModalEntry = { ...item, index: entries.length }
      entries.push(entry)
      return entry
    }

    if (!trimmedQuery) {
      if (recentApps.length > 0) {
        grouped.push({
          key: "recent",
          title: t("recentApps"),
          entries: recentApps.map((recent) =>
            pushEntry({
              key: `recent-${recent.url}`,
              tab: recent,
              subtitle: getHostname(recent.url),
              kind: "recent",
            }),
          ),
        })
      }

      const itemsByCategory = new Map<AppCategory, typeof APP_CATALOG>()
      for (const item of APP_CATALOG) {
        const list = itemsByCategory.get(item.category) || []
        list.push(item)
        itemsByCategory.set(item.category, list)
      }

      for (const category of APP_CATEGORY_ORDER) {
        const items = itemsByCategory.get(category)
        if (!items || items.length === 0) continue
        grouped.push({
          key: category,
          title: categoryLabels[category],
          entries: items.map((item) =>
            pushEntry({
              key: `app-${item.id}`,
              tab: { name: item.name, url: item.url, color: item.color },
              subtitle: getHostname(item.url),
              kind: "app",
            }),
          ),
        })
      }
      return { flatEntries: entries, sections: grouped }
    }

    const matches = searchAppCatalog(trimmedQuery)
    for (const item of matches) {
      pushEntry({
        key: `match-${item.id}`,
        tab: { name: item.name, url: item.url, color: item.color },
        subtitle: getHostname(item.url),
        kind: "app",
      })
    }

    const directTab = resolveDirectUrl(trimmedQuery)
    if (directTab) {
      pushEntry({
        key: `direct-${directTab.url}`,
        tab: directTab,
        subtitle: directTab.url,
        kind: "direct",
      })
    }

    pushEntry({
      key: `google-${trimmedQuery}`,
      tab: buildGoogleSearchTab(trimmedQuery),
      subtitle: t("searchOnGoogle", { query: trimmedQuery }),
      kind: "google",
    })

    return { flatEntries: entries, sections: grouped }
  }, [recentApps, trimmedQuery, categoryLabels, t])

  useEffect(() => {
    setActiveIndex(0)
  }, [trimmedQuery])

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  useEffect(() => {
    const container = listRef.current
    if (!container) return
    const activeEl = container.querySelector(
      `[data-entry-index="${activeIndex}"]`,
    ) as HTMLElement | null
    if (activeEl) {
      activeEl.scrollIntoView({ block: "nearest" })
    }
  }, [activeIndex])

  const commitSelection = (tab: SelectedAppTab) => {
    saveRecentApp(tab)
    onSelect(tab)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      e.preventDefault()
      onClose()
      return
    }
    if (flatEntries.length === 0) return
    if (e.key === "ArrowDown") {
      e.preventDefault()
      setActiveIndex((prev) => (prev + 1) % flatEntries.length)
      return
    }
    if (e.key === "ArrowUp") {
      e.preventDefault()
      setActiveIndex(
        (prev) => (prev - 1 + flatEntries.length) % flatEntries.length,
      )
      return
    }
    if (e.key === "Enter") {
      e.preventDefault()
      const target = flatEntries[activeIndex] || flatEntries[0]
      if (target) commitSelection(target.tab)
    }
  }

  const renderEntryRow = (entry: ModalEntry) => {
    const isActive = entry.index === activeIndex
    const Icon =
      entry.kind === "google"
        ? Search
        : entry.kind === "direct"
          ? ArrowUpRight
          : getCustomTabIcon(entry.tab.name, entry.tab.url)
    const iconColor = entry.tab.color || "var(--primary)"
    const isBrandGlobe = Icon === Globe

    return (
      <button
        key={entry.key}
        type="button"
        data-entry-index={entry.index}
        onMouseEnter={() => setActiveIndex(entry.index)}
        onClick={() => commitSelection(entry.tab)}
        className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors cursor-pointer ${
          isActive
            ? "bg-primary/12 text-foreground"
            : "text-foreground/90 hover:bg-muted/70"
        }`}
      >
        <span
          className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-border/50 bg-background/70"
          style={
            entry.kind === "app" && isBrandGlobe
              ? { backgroundColor: `${iconColor}18`, borderColor: `${iconColor}40` }
              : undefined
          }
        >
          <Icon size={15} style={{ color: iconColor }} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[12.5px] font-medium leading-tight">
            {entry.kind === "direct"
              ? t("openDirectUrl", { url: entry.tab.name })
              : entry.kind === "google"
                ? t("searchOnGoogle", { query: trimmedQuery })
                : entry.tab.name}
          </div>
          <div className="truncate text-[10.5px] text-muted-foreground">
            {entry.kind === "google" ? "google.com/search" : entry.subtitle}
          </div>
        </div>
        {entry.kind === "recent" && (
          <Clock size={12} className="shrink-0 text-muted-foreground/60" />
        )}
      </button>
    )
  }

  return (
    <div
      className="absolute inset-0 z-40 flex items-start justify-center bg-black/50 p-2.5 pt-6 backdrop-blur-sm animate-fade-in overflow-hidden"
      onClick={onClose}
    >
      <div
        className="flex w-full max-w-[360px] max-h-[85%] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-e3 animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input */}
        <div className="flex items-center gap-2 border-b border-border/70 px-3 py-2.5">
          <Search size={15} className="shrink-0 text-muted-foreground" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={t("appSearchPlaceholder")}
            className="min-w-0 flex-1 bg-transparent text-[13px] text-foreground placeholder:text-muted-foreground/70 outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("")
                inputRef.current?.focus()
              }}
              aria-label={t("clearSearch")}
              className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
            >
              <X size={12} />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label={t("cancel")}
            className="rounded border border-border/70 bg-muted/50 px-1.5 py-0.5 font-mono text-[9.5px] text-muted-foreground hover:text-foreground cursor-pointer"
          >
            ESC
          </button>
        </div>

        {/* Results */}
        <div
          ref={listRef}
          className="flex-1 overflow-y-auto p-1.5 scrollbar-thin"
        >
          {!trimmedQuery ? (
            sections.map((section) => (
              <div key={section.key} className="mb-1.5">
                <div className="px-2 py-1 text-[10px] font-semibold tracking-wider text-muted-foreground/70 uppercase">
                  {section.title}
                </div>
                <div className="space-y-0.5">
                  {section.entries.map((entry) => renderEntryRow(entry))}
                </div>
              </div>
            ))
          ) : (
            <div className="space-y-0.5">
              {flatEntries.map((entry) => renderEntryRow(entry))}
            </div>
          )}
        </div>

        {/* Footer hint */}
        <div className="flex items-center justify-between border-t border-border/50 bg-muted/30 px-3 py-1.5 text-[10px] text-muted-foreground">
          <span>{t("appSearchHint")}</span>
          <span className="font-mono">Enter</span>
        </div>
      </div>
    </div>
  )
}
