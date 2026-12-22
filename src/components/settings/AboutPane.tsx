import { useState, type ComponentType } from "react"
import {
  Check,
  ChevronDown,
  Copy,
  FileText,
  Lock,
  RotateCcw,
  ShieldCheck,
} from "lucide-react"
import { AppIcon } from "../BrandIcons"
import { Group } from "./SettingsPrimitives"
import { desktop } from "../../desktop/bridge"
import { useAppUpdate } from "../../hooks/useAppUpdate"
import { useTranslation } from "../../utils/i18n"

const COPY_FEEDBACK_MS = 1500

export function formatRemainingDetailed(
  seconds: number,
  lang: "vi" | "en",
): string {
  const safeSec = Math.max(0, Math.floor(seconds))
  const h = Math.floor(safeSec / 3600)
  const m = Math.floor((safeSec % 3600) / 60)
  const s = safeSec % 60

  if (lang === "vi") {
    if (h > 0) return `${h} giờ ${m} phút`
    if (m > 0) return `${m} phút ${s} giây`
    return `${s} giây`
  }
  if (h > 0) return `${h}h ${m}m`
  if (m > 0) return `${m}m ${s}s`
  return `${s}s`
}

function PolicyItem({
  icon: Icon,
  iconColor,
  title,
  content,
}: {
  icon: ComponentType<{
    size?: number
    className?: string
  }>
  iconColor: string
  title: string
  content: string
}) {
  const [open, setOpen] = useState(false)
  return (
    <div className="py-2.5">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2.5 text-left cursor-pointer group"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`grid h-6 w-6 shrink-0 place-items-center rounded-md ${iconColor} bg-muted/60`}
          >
            <Icon size={13} />
          </div>
          <span className="text-[12px] font-medium text-foreground group-hover:text-primary transition-colors">
            {title}
          </span>
        </div>
        <ChevronDown
          size={13}
          className={`shrink-0 text-muted-foreground/60 transition-transform duration-200 ${
            open ? "rotate-180 text-foreground" : ""
          }`}
        />
      </button>
      {open && (
        <div className="mt-2 pl-[34px] pr-1 animate-fade-in text-[11px] leading-relaxed text-muted-foreground">
          {content}
        </div>
      )}
    </div>
  )
}

export default function AboutPane({
  version,
  remainingSeconds,
  updateInfo,
  checkForUpdates,
  installUpdate,
  openUpdateDownload,
}: {
  version: string
  remainingSeconds?: number
  updateInfo: ReturnType<typeof useAppUpdate>["updateInfo"]
  checkForUpdates: () => Promise<void>
  installUpdate: () => Promise<unknown> | undefined
  openUpdateDownload: () => Promise<void> | undefined
}) {
  const { t, lang } = useTranslation()
  const [copied, setCopied] = useState(false)
  const updateInProgress =
    updateInfo.status === "downloading" || updateInfo.status === "installing"

  return (
    <div className="space-y-3.5 animate-fade-in">
      <div className="flex flex-col items-center rounded-xl border border-border/70 bg-card p-4 text-center">
        <AppIcon size={46} round className="shadow-e2" />
        <h3 className="mt-2 font-semibold text-[15px] text-foreground">
          Bubble Chat
        </h3>
        <div className="font-mono text-[11px] text-muted-foreground">
          v{version} • Messenger & Zalo
        </div>

        <button
          type="button"
          onClick={() => void checkForUpdates()}
          disabled={updateInfo.status === "checking" || updateInProgress}
          className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted/60 px-3 py-1.5 font-medium text-[11.5px] text-foreground transition-all hover:bg-muted active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
        >
          <RotateCcw
            size={12}
            className={updateInfo.status === "checking" ? "animate-spin" : ""}
          />
          {updateInfo.status === "checking"
            ? t("checking")
            : updateInfo.status === "downloading"
              ? t("downloadingUpdate")
              : updateInfo.status === "installing"
                ? t("installingUpdate")
                : updateInfo.status === "up-to-date"
                  ? t("upToDate", { version })
                  : t("checkUpdates")}
        </button>

        {updateInfo.status === "available" && (
          <div className="mt-2.5 flex flex-col items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2.5 text-[11.5px] font-medium text-emerald-500">
            <div>
              {t("updateAvailable", {
                version: updateInfo.latestVersion || "",
              })}
            </div>
            <button
              type="button"
              onClick={() =>
                void (updateInfo.downloadUrl
                  ? installUpdate()
                  : openUpdateDownload())
              }
              className="cursor-pointer inline-flex items-center gap-1 rounded-md bg-emerald-600 px-3 py-1 font-semibold text-white shadow-xs hover:bg-emerald-500 active:scale-95"
            >
              {updateInfo.downloadUrl ? t("downloadUpdate") : t("viewRelease")}
            </button>
          </div>
        )}
        {updateInfo.status === "error" && (
          <div className="mt-2 text-[11px] text-danger">{updateInfo.error}</div>
        )}
      </div>

      {typeof remainingSeconds === "number" && (
        <Group title={t("environment")}>
          <div className="flex items-center justify-between py-2.5 text-[12px]">
            <span
              className="text-muted-foreground"
              title={t("sessionRemainingDesc")}
            >
              {t("sessionRemaining")}
            </span>
            <span className="font-mono text-[11px] font-medium text-foreground">
              {formatRemainingDetailed(remainingSeconds, lang)}
            </span>
          </div>
        </Group>
      )}

      <Group title={t("policies")}>
        <PolicyItem
          icon={ShieldCheck}
          iconColor="text-emerald-500"
          title={t("privacyPolicyTitle")}
          content={t("privacyPolicySummary")}
        />
        <PolicyItem
          icon={FileText}
          iconColor="text-blue-500"
          title={t("termsPolicyTitle")}
          content={t("termsPolicySummary")}
        />
        <PolicyItem
          icon={Lock}
          iconColor="text-amber-500"
          title={t("notificationPolicyTitle")}
          content={t("notificationPolicySummary")}
        />
      </Group>

      <Group title={t("developer")}>
        <div className="flex items-center justify-between gap-3 py-2.5">
          <div>
            <div className="text-[12px] font-medium text-foreground">
              Nguyen Minh Quoc
            </div>
            <div className="font-mono text-[11px] text-muted-foreground">
              0866 007 219
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              desktop()?.copyDeveloperPhone()
              setCopied(true)
              window.setTimeout(() => setCopied(false), COPY_FEEDBACK_MS)
            }}
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-2.5 py-1 text-[11px] font-medium text-primary-foreground transition-opacity hover:opacity-90 active:scale-95 cursor-pointer"
          >
            {copied ? <Check size={12} /> : <Copy size={12} />}{" "}
            {copied ? t("copied") : t("copy")}
          </button>
        </div>
      </Group>
    </div>
  )
}
