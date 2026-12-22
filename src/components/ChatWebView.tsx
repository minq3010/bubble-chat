import {
  createElement,
  forwardRef,
  memo,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react"
import { desktop } from "../desktop/bridge"
import {
  AD_BLOCK_CSS,
  MOUSE_NAV_SCRIPT,
  REALTIME_OBSERVER_SCRIPT,
  UNREAD_PROBE,
} from "../desktop/webviewScripts"
import { useWebviewZoom } from "../hooks/useWebviewZoom"
import type { Provider } from "./ChatPanelParts"

export type WebviewNavigationState = {
  canGoBack: boolean
  canGoForward: boolean
}

export type ChatWebViewHandle = {
  goBack: () => void
  goForward: () => void
}

type ElectronWebviewElement = HTMLElement & {
  reload?: () => void
  loadURL?: (targetUrl: string) => void
  insertCSS?: (css: string) => Promise<string>
  removeInsertedCSS?: (key: string) => Promise<void>
  executeJavaScript?: (code: string) => Promise<unknown>
  canGoBack?: () => boolean
  canGoForward?: () => boolean
  goBack?: () => void
  goForward?: () => void
}

type ChatWebViewProps = {
  provider: Provider
  url: string
  onStateChange: (state: "ready" | "failed") => void
  onNavigationStateChange?: (state: WebviewNavigationState) => void
  active: boolean
  resizeToken: string
  reloadToken?: number
}

const NON_CHAT_MEDIA_HOSTS = [
  "spotify.com",
  "youtube.com",
  "youtu.be",
  "tiktok.com",
  "netflix.com",
  "twitch.tv",
  "soundcloud.com",
  "music.apple.com",
  "zingmp3.vn",
  "nhaccuatui.com",
]

function isNonChatMediaUrl(rawUrl: string): boolean {
  try {
    const hostname = new URL(rawUrl).hostname.toLowerCase()
    return NON_CHAT_MEDIA_HOSTS.some(
      (host) => hostname === host || hostname.endsWith(`.${host}`),
    )
  } catch {
    return false
  }
}

const CLEAN_CHROME_UA = (() => {
  const fallback =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36"
  if (typeof navigator === "undefined" || !navigator.userAgent) return fallback
  const cleaned = navigator.userAgent
    .replace(/\(KHTML, like Gecko\)\s+.*?(?=Chrome\/)/i, "(KHTML, like Gecko) ")
    .replace(/\s*Electron\/[^\s]+/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim()
  return cleaned.includes("Chrome/") ? cleaned : fallback
})()

function cleanBidi(text: string): string {
  return String(text || "")
    .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, "")
    .trim()
}

function isGenericLabel(str: string): boolean {
  const s = cleanBidi(str).toLowerCase().trim()
  if (!s) return true
  if (/[:\uFF1A]/.test(s)) return false
  return (
    /^(?:zalo|messenger|facebook|đoạn chat|chat|tin nhắn mới|các tin nhắn mới|tin mới|tin nhắn chưa đọc|các tin nhắn chưa đọc|tin nhắn chưa xem|chưa đọc|new messages?|unread messages?|unseen messages?|unread)(?:[:\uFF1A\s–—\-·•|/()\[\]]*|\s*\d+\+?|\d+\s*)*$/i.test(
      s,
    ) ||
    /^(?:\(?\d+\+?\)?\s*)?(?:unread messages?|new messages?|unseen messages?|unread|tin nhắn chưa đọc|các tin nhắn chưa đọc|tin nhắn chưa xem|tin nhắn mới|các tin nhắn mới|tin mới|chưa đọc)$/i.test(
      s,
    )
  )
}

function cleanNotificationText(text: string, title = ""): string {
  let s = cleanBidi(text)
  if (!s) return ""
  if (isGenericLabel(s)) return ""

  const prefixRegex =
    /^(?:(?:\(?\d+\+?\)?\s*)?(?:unread messages?|new messages?|unseen messages?|unread|tin nhắn chưa đọc|các tin nhắn chưa đọc|tin nhắn chưa xem|tin nhắn mới|các tin nhắn mới|tin mới|chưa đọc)(?:\s+(?:from|từ)\s+[^:\uFF1A–—\-·•\n]+)?(?:[:\uFF1A–—\-·•|/]+|\s+))/i
  const suffixRegex =
    /[:\uFF1A\s–—\-·•|/()\[\]]*(?:\(?\d+\+?\)?\s*)?(?:unread messages?|new messages?|unseen messages?|unread|tin nhắn chưa đọc|các tin nhắn chưa đọc|tin nhắn chưa xem|tin nhắn mới|các tin nhắn mới|tin mới|chưa đọc)$/i
  const bracketedRegex =
    /(?:^|\s)[\(\[\{](?:\(?\d+\+?\)?\s*)?(?:unread messages?|new messages?|unseen messages?|unread|tin nhắn chưa đọc|các tin nhắn chưa đọc|tin nhắn chưa xem|tin nhắn mới|các tin nhắn mới|chưa đọc)[\)\]\}][:\uFF1A\s–—\-·•]*/gi

  for (let i = 0; i < 5; i++) {
    const before = s
    s = s.replace(bracketedRegex, " ").trim()
    s = s.replace(prefixRegex, "").trim()
    s = s.replace(suffixRegex, "").trim()

    if (title) {
      const cleanT = cleanBidi(title).toLowerCase()
      if (cleanT && !isGenericLabel(cleanT)) {
        const sLower = s.toLowerCase()
        if (sLower.startsWith(cleanT)) {
          const rest = s.slice(cleanT.length)
          if (/^[:\uFF1A\s–—\-·•|/]+/.test(rest)) {
            s = rest.replace(/^[:\uFF1A\s–—\-·•|/]+/, "").trim()
          }
        }
      }
    }
    if (s === before) break
  }
  if (isGenericLabel(s)) return ""
  return s
}

interface NotificationResult {
  title: string
  body: string
}

function resolveNotificationTitleAndBody(
  rawTitle: string,
  rawBody: string,
  fallbackProvider = "Messenger",
): NotificationResult {
  let title = cleanNotificationText(rawTitle || "")
  let body = cleanNotificationText(rawBody || "", title)

  if (!title || isGenericLabel(title)) {
    const sepMatch = body.match(
      /^([^:\uFF1A–—\-·•\n]{1,40})[:\uFF1A–—\-·•]\s*(.+)$/,
    )
    if (sepMatch && !isGenericLabel(sepMatch[1])) {
      title = cleanNotificationText(sepMatch[1])
      body = cleanNotificationText(sepMatch[2], title)
    } else {
      title = ""
    }
  }

  if (!body && title) {
    const sepMatch = title.match(
      /^([^:\uFF1A–—\-·•\n]{1,40})[:\uFF1A–—\-·•]\s*(.+)$/,
    )
    if (sepMatch && !isGenericLabel(sepMatch[1])) {
      title = cleanNotificationText(sepMatch[1])
      body = cleanNotificationText(sepMatch[2], title)
    }
  }

  if (isGenericLabel(title)) title = ""
  if (isGenericLabel(body)) body = ""

  return {
    title: title || fallbackProvider,
    body: body,
  }
}

const ChatWebView = forwardRef<ChatWebViewHandle, ChatWebViewProps>(
  function ChatWebView(
    {
      provider,
      url,
      onStateChange,
      onNavigationStateChange,
      active,
      resizeToken,
      reloadToken,
    },
    ref,
  ) {
    const viewRef = useRef<ElectronWebviewElement>(null)
    const prevReloadTokenRef = useRef(reloadToken)
    const cssKeyRef = useRef<string | null>(null)
    const cssSyncPromiseRef = useRef<Promise<void>>(Promise.resolve())
    const onStateChangeRef = useRef(onStateChange)
    const onNavigationStateChangeRef = useRef(onNavigationStateChange)
    const enableChatObservers = provider !== "custom" || !isNonChatMediaUrl(url)

    onStateChangeRef.current = onStateChange
    onNavigationStateChangeRef.current = onNavigationStateChange

    const readNavigationState = useCallback((): WebviewNavigationState => {
      const view = viewRef.current
      if (!view) return { canGoBack: false, canGoForward: false }
      try {
        return {
          canGoBack:
            typeof view.canGoBack === "function" ? view.canGoBack() : false,
          canGoForward:
            typeof view.canGoForward === "function"
              ? view.canGoForward()
              : false,
        }
      } catch {
        return { canGoBack: false, canGoForward: false }
      }
    }, [])

    const emitNavigationState = useCallback(() => {
      onNavigationStateChangeRef.current?.(readNavigationState())
    }, [readNavigationState])

    useImperativeHandle(
      ref,
      () => ({
        goBack: () => {
          const view = viewRef.current
          if (view && typeof view.canGoBack === "function" && view.canGoBack()) {
            view.goBack?.()
          }
        },
        goForward: () => {
          const view = viewRef.current
          if (
            view &&
            typeof view.canGoForward === "function" &&
            view.canGoForward()
          ) {
            view.goForward?.()
          }
        },
      }),
      [],
    )

    useEffect(() => {
      if (reloadToken && reloadToken !== prevReloadTokenRef.current) {
        prevReloadTokenRef.current = reloadToken
        const view = viewRef.current
        if (view && typeof view.reload === "function") {
          try {
            view.reload()
          } catch {
            if (typeof view.loadURL === "function" && url) {
              try {
                view.loadURL(url)
              } catch {}
            }
          }
        }
      }
    }, [reloadToken, url])

    const {
      zoomBadgeVisible,
      formattedZoomPercent,
      bindWebview,
      triggerGuestResize,
    } = useWebviewZoom(provider)

    const syncAdBlockCss = useCallback((enabled: boolean, resetKey = false) => {
      cssSyncPromiseRef.current = cssSyncPromiseRef.current
        .catch(() => {})
        .then(async () => {
          const view = viewRef.current
          if (!view) return
          if (resetKey) {
            cssKeyRef.current = null
          }
          try {
            if (!enabled) {
              if (cssKeyRef.current && typeof view.removeInsertedCSS === "function") {
                await view.removeInsertedCSS(cssKeyRef.current).catch(() => {})
                cssKeyRef.current = null
              }
              return
            }
            if (cssKeyRef.current) return
            if (typeof view.insertCSS === "function") {
              const key = await view.insertCSS(AD_BLOCK_CSS).catch(() => "")
              if (typeof key === "string" && key) {
                cssKeyRef.current = key
              }
            }
          } catch {}
        })
      return cssSyncPromiseRef.current
    }, [])

    const applyAdBlock = useCallback(() => {
      const enabled = localStorage.getItem("bubble.adBlock") !== "false"
      void syncAdBlockCss(enabled)
    }, [syncAdBlockCss])

    const injectScript = useCallback((script: string) => {
      const view = viewRef.current
      if (!view || typeof view.executeJavaScript !== "function") return
      try {
        void view.executeJavaScript(script).catch(() => {})
      } catch {}
    }, [])

    useEffect(() => {
      const offAdBlock = desktop()?.onAdBlockChange?.((enabled) => {
        try {
          localStorage.setItem("bubble.adBlock", String(enabled))
        } catch {}
        void syncAdBlockCss(enabled)
      })
      return () => {
        offAdBlock?.()
      }
    }, [syncAdBlockCss])

  const lastNotifTimeRef = useRef(0)
  const prevUnreadRef = useRef(0)

  const handleReportUnread = useCallback(
    (count: number) => {
      const safeCount = Math.min(Math.max(0, count), 999)
      if (safeCount > prevUnreadRef.current) {
        const view = viewRef.current as HTMLElement & {
          executeJavaScript?: (code: string) => Promise<unknown>
        } | null
        if (view && typeof view.executeJavaScript === "function") {
          void view
            .executeJavaScript(
              "if (window.__bubble_extract_and_send) window.__bubble_extract_and_send();",
            )
            .catch(() => {})
        }
      }
      prevUnreadRef.current = safeCount
      desktop()?.reportUnread(provider, safeCount)
    },
    [provider],
  )

  const pollUnread = useCallback(() => {
    if (!viewRef.current) return
    const view = viewRef.current as HTMLElement & {
      executeJavaScript?: (code: string) => Promise<unknown>
    }
    if (typeof view.executeJavaScript !== "function") return
    try {
      void view
        .executeJavaScript(UNREAD_PROBE)
        .then((value) => {
          const count =
            typeof value === "number" && Number.isFinite(value)
              ? Math.max(0, Math.floor(value))
              : 0
          handleReportUnread(count)
        })
        .catch(() => undefined)
    } catch {
      // The webview is not attached until dom-ready.
    }
  }, [handleReportUnread])

  useEffect(() => triggerGuestResize(), [resizeToken, triggerGuestResize])

  useEffect(() => {
    if (!viewRef.current) return
    const view = viewRef.current
    const unbindZoom = bindWebview(view)

    const handleTitleUpdated = (e: any) => {
      if (!enableChatObservers) return
      const title: string = e.title || ""
      const match =
        title.match(/^[\(\[]\s*(\d+)\+?\s*[\)\]]/) ||
        title.match(
          /[\(\[]\s*(\d+)\+?\s*[\)\]]\s*(?:Zalo|Messenger|Facebook|Đoạn chat|Chat)/i,
        ) ||
        title.match(/[\(\[](\d+)\+?[\)\]]/)
      if (match) {
        const count = parseInt(match[1], 10)
        if (Number.isFinite(count) && count >= 0) {
          if (count > 0) {
            const mFull = title.match(/^[\(\[]\s*\d+\+?\s*[\)\]]\s*(.*?)$/)
            if (mFull && mFull[1]) {
              const clean = mFull[1]
                .replace(/[-–—|•]\s*(?:Zalo|Messenger|Facebook).*$/i, "")
                .trim()
              let titleCand = ""
              let bodyCand = ""
              if (clean.includes(": ")) {
                const parts = clean.split(/:\s+/)
                titleCand = parts[0].trim()
                bodyCand = parts.slice(1).join(": ").trim()
              } else {
                titleCand = clean
              }
              const pName =
                provider === "zalo"
                  ? "Zalo"
                  : provider === "messenger"
                    ? "Messenger"
                    : "Tin nhắn mới"
              const res = resolveNotificationTitleAndBody(
                titleCand,
                bodyCand,
                pName,
              )
              if (res.title || res.body) {
                desktop()?.reportNotification?.({
                  provider,
                  title: res.title || pName,
                  body: res.body,
                  icon: "",
                })
              }
            }
          }
          if (provider === "zalo") {
            // For Zalo, count is strictly per-person/conversation, computed from DOM
            pollUnread()
          } else {
            handleReportUnread(count)
          }
        }
      } else {
        pollUnread()
      }
    }

    const handleConsoleMessage = (e: any) => {
      const msg: string = e.message || ""
      if (msg.startsWith("__BUBBLE_NOTIFICATION_DATA__:")) {
        try {
          const raw = msg.slice("__BUBBLE_NOTIFICATION_DATA__:".length).trim()
          const data = JSON.parse(raw)
          lastNotifTimeRef.current = Date.now()
          const pName =
            provider === "zalo"
              ? "Zalo"
              : provider === "messenger"
                ? "Messenger"
                : "Tin nhắn mới"
          const res = resolveNotificationTitleAndBody(
            data.title || "",
            data.body || "",
            pName,
          )
          desktop()?.reportNotification?.({
            provider,
            title: res.title || pName,
            body: res.body,
            icon: data.icon || "",
          })
        } catch {}
        pollUnread()
      } else if (msg.startsWith("__BUBBLE_UNREAD__:")) {
        const raw = msg.slice("__BUBBLE_UNREAD__:".length).trim()
        const count = parseInt(raw, 10)
        if (Number.isFinite(count) && count >= 0) {
          handleReportUnread(count)
        }
      } else if (msg.startsWith("__BUBBLE_NOTIF__:")) {
        pollUnread()
      }
    }

    const onDomReady = () => {
      applyAdBlock()
      injectScript(MOUSE_NAV_SCRIPT)
      if (enableChatObservers) {
        injectScript(REALTIME_OBSERVER_SCRIPT)
        pollUnread()
      }
      emitNavigationState()
    }

    const onDidNavigate = () => {
      const enabled = localStorage.getItem("bubble.adBlock") !== "false"
      void syncAdBlockCss(enabled, true)
      injectScript(MOUSE_NAV_SCRIPT)
      emitNavigationState()
    }

    const onDidNavigateInPage = () => {
      applyAdBlock()
      injectScript(MOUSE_NAV_SCRIPT)
      emitNavigationState()
    }

    const finish = () => {
      onStateChangeRef.current("ready")
      triggerGuestResize()
      injectScript(MOUSE_NAV_SCRIPT)
      if (enableChatObservers) {
        injectScript(REALTIME_OBSERVER_SCRIPT)
        pollUnread()
      }
      emitNavigationState()
    }
    const fail = () => {
      onStateChangeRef.current("failed")
      if (enableChatObservers) {
        desktop()?.reportUnread(provider, 0)
      }
    }

    view.addEventListener("dom-ready", onDomReady)
    view.addEventListener("did-finish-load", finish)
    view.addEventListener("did-fail-load", fail)
    view.addEventListener("page-title-updated", handleTitleUpdated)
    view.addEventListener("console-message", handleConsoleMessage)
    view.addEventListener("did-navigate", onDidNavigate)
    view.addEventListener("did-navigate-in-page", onDidNavigateInPage)

    return () => {
      unbindZoom()
      view.removeEventListener("dom-ready", onDomReady)
      view.removeEventListener("did-finish-load", finish)
      view.removeEventListener("did-fail-load", fail)
      view.removeEventListener("page-title-updated", handleTitleUpdated)
      view.removeEventListener("console-message", handleConsoleMessage)
      view.removeEventListener("did-navigate", onDidNavigate)
      view.removeEventListener("did-navigate-in-page", onDidNavigateInPage)
    }
  }, [
    provider,
    enableChatObservers,
    bindWebview,
    triggerGuestResize,
    pollUnread,
    applyAdBlock,
    syncAdBlockCss,
    injectScript,
    emitNavigationState,
    handleReportUnread,
  ])

  useEffect(() => {
    if (url === "about:blank" || !enableChatObservers) return
    pollUnread()
    const timer = window.setInterval(pollUnread, active ? 15000 : 45000)
    return () => window.clearInterval(timer)
  }, [active, enableChatObservers, pollUnread, provider, url])

  return (
    <div className="relative flex h-full min-h-0 w-full min-w-0 flex-1 flex-col overflow-hidden">
      {createElement("webview", {
        key: `${provider}-${url}`,
        ref: viewRef,
        src: url,
        partition: `persist:${provider}`,
        allowpopups: "true",
        webpreferences:
          "backgroundThrottling=no,contextIsolation=yes,autoplayPolicy=no-user-gesture-required,plugins=yes",
        useragent: CLEAN_CHROME_UA,
        style: {
          width: "100%",
          height: "100%",
          minWidth: 0,
          minHeight: 0,
          display: "flex",
          flex: "1 1 0%",
          backgroundColor: "var(--panel)",
        },
      })}
      {zoomBadgeVisible && (
        <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-black/80 px-3 py-1 font-mono text-[11px] font-medium text-white shadow-lg backdrop-blur transition-opacity">
          Zoom {formattedZoomPercent}
        </div>
      )}
    </div>
  )
})

export default memo(ChatWebView)
