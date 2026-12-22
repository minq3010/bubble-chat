import { useEffect, useState, type ReactNode } from "react"
import { Trash2 } from "lucide-react"
import { desktop } from "../../desktop/bridge"
import { useTranslation } from "../../utils/i18n"

export function Toggle({
  on,
  onChange,
  label,
  disabled = false,
}: {
  on: boolean
  onChange: () => void
  label: string
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-ring/70 focus-visible:outline-none ${
        disabled ? "cursor-not-allowed opacity-45" : "cursor-pointer"
      } ${on ? "bg-primary" : "bg-muted-foreground/30"}`}
    >
      <span
        className={`pointer-events-none inline-block h-4.5 w-4.5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
          on ? "translate-x-5" : "translate-x-0.5"
        }`}
        style={{
          transitionTimingFunction: "cubic-bezier(0.34, 1.56, 0.64, 1)",
        }}
      />
    </button>
  )
}

function dispatchSettingToMain(settingKey: string, next: boolean) {
  if (settingKey === "startAtLogin") desktop()?.setLoginItem(next)
  else if (settingKey === "alwaysOnTop") desktop()?.setAlwaysOnTop(next)
  else if (settingKey === "closeOnBlur") desktop()?.setCloseOnBlur(next)
  else if (settingKey === "showBubbleOnStartup")
    desktop()?.setShowBubbleOnStartup(next)
  else if (settingKey === "rememberPosition")
    desktop()?.setRememberPosition(next)
  else if (settingKey === "snapToEdge") desktop()?.setSnapToEdge(next)
  else if (settingKey === "adBlock") desktop()?.setAdBlock?.(next)
  else if (settingKey === "bubbleNotification")
    desktop()?.setBubbleNotification?.(next)
  else if (settingKey === "bubbleShowMessagePreview")
    desktop()?.setBubbleShowMessagePreview?.(next)
}

export function ToggleRow({
  title,
  desc,
  settingKey,
  defaultOn = false,
  disabled = false,
  onValueChange,
}: {
  title: string
  desc?: string
  settingKey: string
  defaultOn?: boolean
  disabled?: boolean
  onValueChange?: (next: boolean) => void
}) {
  const [on, setOn] = useState(() => {
    const v = localStorage.getItem(`bubble.${settingKey}`)
    return v !== null ? v === "true" : defaultOn
  })

  useEffect(() => {
    let active = true
    desktop()
      ?.getSettings()
      .then((s) => {
        if (active && s && typeof s[settingKey] === "boolean") {
          setOn(s[settingKey])
          onValueChange?.(s[settingKey])
        }
      })
      .catch(() => {})

    const offAdBlock =
      settingKey === "adBlock"
        ? desktop()?.onAdBlockChange?.((enabled) => {
            if (active) {
              setOn(enabled)
              onValueChange?.(enabled)
            }
          })
        : undefined

    return () => {
      active = false
      offAdBlock?.()
    }
  }, [settingKey, onValueChange])

  const handleToggle = () => {
    if (disabled) return
    const next = !on
    setOn(next)
    try {
      localStorage.setItem(`bubble.${settingKey}`, String(next))
    } catch {}
    dispatchSettingToMain(settingKey, next)
    onValueChange?.(next)
  }

  return (
    <div
      className={`flex items-center justify-between gap-3 py-2.5 ${
        disabled ? "opacity-55" : ""
      }`}
    >
      <div className="min-w-0 flex-1 pr-1">
        <div className="text-[12.5px] font-medium leading-tight text-foreground">
          {title}
        </div>
        {desc && (
          <div className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
            {desc}
          </div>
        )}
      </div>
      <Toggle
        on={on}
        onChange={handleToggle}
        label={title}
        disabled={disabled}
      />
    </div>
  )
}

export function Group({
  title,
  children,
}: {
  title: string
  children: ReactNode
}) {
  return (
    <section className="mb-3.5">
      <h3 className="mb-1.5 flex items-center gap-2 px-1 font-mono text-[10.5px] font-semibold tracking-wider text-muted-foreground/70 uppercase">
        <span>{title}</span>
        <span className="flex-1 h-px bg-border/40" />
      </h3>
      <div className="divide-y divide-border/50 rounded-xl border border-border/70 bg-card px-3.5">
        {children}
      </div>
    </section>
  )
}

export function Segmented({
  options,
  value,
  onChange,
}: {
  options: {
    id: string
    label: string
  }[]
  value: string
  onChange: (v: string) => void
}) {
  return (
    <div className="flex w-full items-center rounded-lg bg-muted/80 p-0.5">
      {options.map((opt) => (
        <button
          key={opt.id}
          type="button"
          onClick={() => onChange(opt.id)}
          className={`flex-1 rounded-md py-1.5 text-center font-medium text-[11.5px] transition-all duration-200 cursor-pointer ${
            value === opt.id
              ? "bg-card text-foreground shadow-xs font-semibold"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  )
}

export function InlineConfirmRow({
  label,
  onConfirm,
}: {
  label: string
  onConfirm: () => void
}) {
  const { t } = useTranslation()
  const [confirming, setConfirming] = useState(false)

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="flex w-full items-center gap-2 py-2 text-danger hover:underline cursor-pointer"
      >
        <Trash2 size={13} />
        <span className="truncate">{label}</span>
      </button>
    )
  }

  return (
    <div className="flex items-center justify-between gap-2 py-2 animate-fade-in">
      <span className="truncate text-[11px] font-medium text-danger">
        {label}?
      </span>
      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          onClick={() => setConfirming(false)}
          className="rounded-md border border-border/70 bg-muted/60 px-2 py-1 text-[10.5px] font-medium text-muted-foreground hover:text-foreground cursor-pointer"
        >
          {t("cancel")}
        </button>
        <button
          type="button"
          onClick={() => {
            setConfirming(false)
            onConfirm()
          }}
          className="rounded-md bg-danger px-2 py-1 text-[10.5px] font-semibold text-white hover:opacity-90 active:scale-95 cursor-pointer"
        >
          {t("confirmDelete")}
        </button>
      </div>
    </div>
  )
}
