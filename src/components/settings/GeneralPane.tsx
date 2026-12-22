import { useState } from "react"
import { Check, ChevronDown, Keyboard, LocateFixed, RotateCcw } from "lucide-react"
import { Group, ToggleRow } from "./SettingsPrimitives"
import {
  desktop,
  resetBubblePosition,
  resetPanelPosition,
  resetPanelSize,
} from "../../desktop/bridge"
import { useTranslation } from "../../utils/i18n"

const FEEDBACK_RESET_MS = 2000
const SHORTCUT_COUNT = 6

export default function GeneralPane() {
  const { t } = useTranslation()
  const [resetPosDone, setResetPosDone] = useState(false)
  const [resetSizeDone, setResetSizeDone] = useState(false)
  const [resetBubbleDone, setResetBubbleDone] = useState(false)
  const [showShortcuts, setShowShortcuts] = useState(false)
  const [notifEnabled, setNotifEnabled] = useState(
    () => localStorage.getItem("bubble.bubbleNotification") !== "false",
  )

  const handleResetPos = () => {
    resetPanelPosition()
    setResetPosDone(true)
    setTimeout(() => setResetPosDone(false), FEEDBACK_RESET_MS)
  }

  const handleResetSize = () => {
    resetPanelSize()
    setResetSizeDone(true)
    setTimeout(() => setResetSizeDone(false), FEEDBACK_RESET_MS)
  }

  const handleResetBubble = () => {
    resetBubblePosition()
    setResetBubbleDone(true)
    setTimeout(() => setResetBubbleDone(false), FEEDBACK_RESET_MS)
  }

  const isMac =
    desktop()?.platform === "darwin" ||
    (typeof navigator !== "undefined" && /Mac/i.test(navigator.userAgent))

  const shortcutItems = [
    {
      label: t("toggleBubblePanel"),
      keys: isMac ? "⌥ ⌘ B" : "Alt + Ctrl + B",
    },
    {
      label: t("bossKeyHideAll"),
      keys: isMac ? "⌥ ⌘ H" : "Alt + Ctrl + H",
    },
    {
      label: t("openMessenger"),
      keys: isMac ? "⌥ ⌘ M" : "Alt + Ctrl + M",
    },
    {
      label: t("openZalo"),
      keys: isMac ? "⌥ ⌘ Z" : "Alt + Ctrl + Z",
    },
    {
      label: t("switchTabShortcut"),
      keys: isMac ? "⌘ 1/2/3 • ⌃ Tab" : "Ctrl + 1/2/3 • Ctrl + Tab",
    },
    {
      label: t("navigateHistoryShortcut"),
      keys: isMac ? "⌘ [ / ] • ⌥ ← / →" : "Alt + ← / →",
    },
  ]

  return (
    <div className="space-y-3.5 animate-fade-in">
      <Group title={t("windowBehavior")}>
        <ToggleRow
          title={t("startAtLogin")}
          settingKey="startAtLogin"
          desc={t("startAtLoginDesc")}
          defaultOn
        />
        <ToggleRow
          title={t("alwaysOnTop")}
          settingKey="alwaysOnTop"
          desc={t("alwaysOnTopDesc")}
          defaultOn
        />
        <ToggleRow
          title={t("snapToEdge")}
          settingKey="snapToEdge"
          desc={t("snapToEdgeDesc")}
          defaultOn
        />
        <ToggleRow
          title={t("closeOnBlur")}
          desc={t("closeOnBlurDesc")}
          settingKey="closeOnBlur"
          defaultOn
        />
      </Group>

      <Group title={t("contentAndAds")}>
        <ToggleRow
          title={t("blockAds")}
          settingKey="adBlock"
          desc={t("blockAdsDesc")}
          defaultOn
        />
      </Group>

      <Group title={t("bubbleNotification")}>
        <ToggleRow
          title={t("bubbleNotification")}
          settingKey="bubbleNotification"
          desc={t("bubbleNotificationDesc")}
          defaultOn
          onValueChange={setNotifEnabled}
        />
        <ToggleRow
          title={t("bubbleShowMessagePreview")}
          settingKey="bubbleShowMessagePreview"
          desc={t("bubbleShowMessagePreviewDesc")}
          defaultOn
          disabled={!notifEnabled}
        />
        <div
          className={`flex items-center justify-between py-2.5 ${
            notifEnabled ? "" : "opacity-55"
          }`}
        >
          <div className="min-w-0 flex-1 pr-2">
            <div className="text-[12.5px] font-medium text-foreground">
              {t("testNotification")}
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={!notifEnabled}
              onClick={() => desktop()?.testNotification?.("messenger")}
              className="rounded-lg border border-border/80 bg-muted/60 px-2.5 py-1 text-[11px] font-medium text-foreground hover:bg-muted active:scale-95 disabled:cursor-not-allowed cursor-pointer"
            >
              Messenger
            </button>
            <button
              type="button"
              disabled={!notifEnabled}
              onClick={() => desktop()?.testNotification?.("zalo")}
              className="rounded-lg border border-border/80 bg-muted/60 px-2.5 py-1 text-[11px] font-medium text-foreground hover:bg-muted active:scale-95 disabled:cursor-not-allowed cursor-pointer"
            >
              Zalo
            </button>
          </div>
        </div>
      </Group>

      <Group title={t("panelResetGroup")}>
        <div className="py-2.5">
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            {t("panelResetDesc")}
          </p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={handleResetBubble}
              className={`flex flex-1 min-w-[96px] items-center justify-center gap-1.5 rounded-lg border py-1.5 px-2 text-[11px] font-medium transition-all active:scale-95 cursor-pointer ${
                resetBubbleDone
                  ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-500 font-semibold"
                  : "border-border/80 bg-muted/60 text-foreground hover:bg-muted"
              }`}
            >
              {resetBubbleDone ? (
                <Check size={13} />
              ) : (
                <LocateFixed size={13} />
              )}
              <span className="truncate">
                {resetBubbleDone ? t("done") : t("resetBubblePosBtn")}
              </span>
            </button>
            <button
              type="button"
              onClick={handleResetPos}
              className={`flex flex-1 min-w-[96px] items-center justify-center gap-1.5 rounded-lg border py-1.5 px-2 text-[11px] font-medium transition-all active:scale-95 cursor-pointer ${
                resetPosDone
                  ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-500 font-semibold"
                  : "border-border/80 bg-muted/60 text-foreground hover:bg-muted"
              }`}
            >
              {resetPosDone ? <Check size={13} /> : <LocateFixed size={13} />}
              <span className="truncate">
                {resetPosDone ? t("done") : t("resetPosBtn")}
              </span>
            </button>
            <button
              type="button"
              onClick={handleResetSize}
              className={`flex flex-1 min-w-[96px] items-center justify-center gap-1.5 rounded-lg border py-1.5 px-2 text-[11px] font-medium transition-all active:scale-95 cursor-pointer ${
                resetSizeDone
                  ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-500 font-semibold"
                  : "border-border/80 bg-muted/60 text-foreground hover:bg-muted"
              }`}
            >
              {resetSizeDone ? <Check size={13} /> : <RotateCcw size={13} />}
              <span className="truncate">
                {resetSizeDone ? t("done") : t("resetSizeBtn")}
              </span>
            </button>
          </div>
        </div>
      </Group>

      <div className="rounded-xl border border-border/70 bg-card overflow-hidden">
        <button
          type="button"
          onClick={() => setShowShortcuts((prev) => !prev)}
          aria-expanded={showShortcuts}
          className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left transition-colors hover:bg-muted/40 cursor-pointer"
        >
          <span className="flex items-center gap-2 text-[12px] font-medium text-foreground">
            <Keyboard size={14} className="text-muted-foreground" />
            <span>{t("shortcuts")}</span>
          </span>
          <span className="flex items-center gap-1.5 text-[10.5px] text-muted-foreground">
            <span>{t("shortcutsSummary", { count: SHORTCUT_COUNT })}</span>
            <ChevronDown
              size={14}
              className={`transition-transform duration-200 ${
                showShortcuts ? "rotate-180" : ""
              }`}
            />
          </span>
        </button>

        {showShortcuts && (
          <div className="border-t border-border/50 divide-y divide-border/40 px-3.5 py-0.5 text-[11.5px] animate-fade-in">
            {shortcutItems.map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between gap-2 py-2"
              >
                <span className="text-muted-foreground">{item.label}</span>
                <kbd className="shrink-0 rounded border border-border bg-muted/60 px-1.5 py-0.5 font-mono text-[10.5px] text-foreground/80">
                  {item.keys}
                </kbd>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
