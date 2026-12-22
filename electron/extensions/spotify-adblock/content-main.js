;(() => {
  if (window.__bubbleSpotifyBlockifyInstalled) return
  window.__bubbleSpotifyBlockifyInstalled = true

  const AD_URL_PATTERNS = [
    /spclient\.wg\.spotify\.com\/ads(\/|$|\?)/i,
    /spclient\.wg\.spotify\.com\/ad-logic(\/|$|\?)/i,
    /spclient\.wg\.spotify\.com\/gabo-receiver-service(\/|$|\?)/i,
    /adeventtracker\.spotify\.com/i,
    /\/melody\/v1\/time\b.*ad/i,
    /audio-ak-spotify-com.*(?:\/ads?\/|advertisement)/i,
    /audio-sp-.*\.spotifycdn\.com\/.*(?:ad|preroll)/i,
  ]

  const SPCLIENT_JSON_PATTERNS = [
    /spclient\.wg\.spotify\.com\/(track-playback|connect-state|bootstrap|pathfinder)/i,
  ]

  const AD_KEYS = new Set(["ad_break", "adSlots", "ad_slots", "ads"])
  const AD_FLAG_KEYS = new Set(["ads", "has_ads", "show_ads"])
  const DISABLE_AD_KEYS = new Set(["disable_ads", "ad_free"])
  const AD_TITLE_REGEX = /\b(advertisement|spotify ad|quảng cáo)\b/i

  let savedMuted = null
  let savedVolume = 1
  let isCurrentlyAdMuted = false
  let bodyObserver = null

  function isAdUrl(url) {
    if (!url) return false
    const value = String(url)
    return AD_URL_PATTERNS.some((pattern) => pattern.test(value))
  }

  function isSpclientJsonUrl(url) {
    if (!url) return false
    const value = String(url)
    return SPCLIENT_JSON_PATTERNS.some((pattern) => pattern.test(value))
  }

  function sanitizeSpotifyPayload(value, depth = 0) {
    if (!value || typeof value !== "object" || depth > 8) return value
    if (Array.isArray(value)) {
      return value.map((item) => sanitizeSpotifyPayload(item, depth + 1))
    }

    const result = value
    const keys = Object.keys(result)
    for (let i = 0; i < keys.length; i += 1) {
      const key = keys[i]
      if (AD_KEYS.has(key) && Array.isArray(result[key])) {
        result[key] = []
        continue
      }
      if (AD_FLAG_KEYS.has(key) && typeof result[key] === "boolean") {
        result[key] = false
        continue
      }
      if (DISABLE_AD_KEYS.has(key) && typeof result[key] === "boolean") {
        result[key] = true
        continue
      }
      if (
        (key === "ad_break" || key === "adSlot") &&
        result[key] &&
        typeof result[key] === "object"
      ) {
        delete result[key]
        continue
      }
      if (result[key] && typeof result[key] === "object") {
        result[key] = sanitizeSpotifyPayload(result[key], depth + 1)
      }
    }
    return result
  }

  function getMediaElements() {
    return Array.from(document.querySelectorAll("audio, video"))
  }

  function muteAndSkipAd() {
    const mediaList = getMediaElements()
    if (!isCurrentlyAdMuted && mediaList.length > 0) {
      savedMuted = mediaList[0].muted
      savedVolume = mediaList[0].volume
      isCurrentlyAdMuted = true
    }

    for (let i = 0; i < mediaList.length; i += 1) {
      const media = mediaList[i]
      if (!media.muted) media.muted = true
      if (Number.isFinite(media.duration) && media.duration > 1 && media.duration <= 65) {
        try {
          if (media.currentTime < media.duration - 0.1) {
            media.currentTime = media.duration - 0.05
          }
        } catch {}
      }
    }

    const skipButton = document.querySelector(
      '[data-testid="control-button-skip-forward"]',
    )
    if (
      skipButton &&
      !skipButton.disabled &&
      skipButton.getAttribute("aria-disabled") !== "true" &&
      typeof skipButton.click === "function"
    ) {
      try {
        skipButton.click()
      } catch {}
    }
  }

  function restoreAudio() {
    if (!isCurrentlyAdMuted) return
    const mediaList = getMediaElements()
    for (let i = 0; i < mediaList.length; i += 1) {
      const media = mediaList[i]
      if (savedMuted !== null) media.muted = savedMuted
      if (Number.isFinite(savedVolume)) media.volume = savedVolume
    }
    savedMuted = null
    isCurrentlyAdMuted = false
  }

  function isDealerAdPayload(rawData) {
    if (typeof rawData !== "string" || rawData.length === 0) return false
    if (
      !rawData.includes("is_advertisement") &&
      !rawData.includes('"type":"ad"') &&
      !rawData.includes('"ad_break"')
    ) {
      return false
    }
    try {
      const parsed = JSON.parse(rawData)
      const payloads = Array.isArray(parsed?.payloads) ? parsed.payloads : [parsed]
      return payloads.some((entry) => {
        if (!entry || typeof entry !== "object") return false
        const track = entry.track || entry.state_ref?.track || entry.item
        const stateType = entry.type || entry.state?.type
        if (stateType === "ad") return true
        if (track?.metadata?.is_advertisement === "true") return true
        if (track?.type === "ad") return true
        return false
      })
    } catch {
      return false
    }
  }

  function inspectNowPlayingDom() {
    try {
      const adSlot = document.querySelector('[data-testid="ad-slot"]')
      const widget = document.querySelector(
        '[data-testid="now-playing-widget"], [data-testid="context-item-info"]',
      )
      const text = widget ? widget.textContent || "" : ""
      const isAd = Boolean(adSlot) || AD_TITLE_REGEX.test(text)
      if (isAd) {
        muteAndSkipAd()
      } else if (isCurrentlyAdMuted) {
        restoreAudio()
      }
    } catch {}
  }

  function installFetchPatch() {
    if (typeof window.fetch !== "function") return
    const originalFetch = window.fetch.bind(window)
    window.fetch = async function patchedSpotifyFetch(input, init) {
      const url = typeof input === "string" ? input : input?.url || ""
      if (isAdUrl(url)) {
        return new Response("{}", {
          status: 200,
          headers: { "content-type": "application/json" },
        })
      }

      const response = await originalFetch(input, init)
      if (!isSpclientJsonUrl(url)) return response

      const contentType = response.headers.get("content-type") || ""
      if (!contentType.includes("application/json")) return response

      try {
        const cloned = response.clone()
        const json = await cloned.json()
        const sanitized = sanitizeSpotifyPayload(json)
        const headers = new Headers(response.headers)
        headers.delete("content-length")
        return new Response(JSON.stringify(sanitized), {
          status: response.status,
          statusText: response.statusText,
          headers,
        })
      } catch {
        return response
      }
    }
  }

  function installXhrPatch() {
    if (typeof window.XMLHttpRequest !== "function") return
    const proto = window.XMLHttpRequest.prototype
    const originalOpen = proto.open
    const originalSend = proto.send

    proto.open = function patchedOpen(method, url) {
      this.__bubbleSpotifyUrl = typeof url === "string" ? url : String(url || "")
      return originalOpen.apply(this, arguments)
    }

    proto.send = function patchedSend() {
      if (isAdUrl(this.__bubbleSpotifyUrl)) {
        try {
          Object.defineProperty(this, "readyState", { value: 4, configurable: true })
          Object.defineProperty(this, "status", { value: 200, configurable: true })
          Object.defineProperty(this, "responseText", { value: "{}", configurable: true })
          Object.defineProperty(this, "response", { value: "{}", configurable: true })
        } catch {}
        queueMicrotask(() => {
          this.dispatchEvent(new Event("readystatechange"))
          this.dispatchEvent(new ProgressEvent("load"))
          this.dispatchEvent(new ProgressEvent("loadend"))
        })
        return
      }
      return originalSend.apply(this, arguments)
    }
  }

  function installWebSocketPatch() {
    if (typeof window.WebSocket !== "function") return
    const OriginalWebSocket = window.WebSocket

    function PatchedWebSocket(url, protocols) {
      const ws =
        protocols !== undefined
          ? new OriginalWebSocket(url, protocols)
          : new OriginalWebSocket(url)

      const urlStr = String(url || "")
      if (urlStr.includes("dealer.spotify.com")) {
        ws.addEventListener("message", (event) => {
          if (isDealerAdPayload(event?.data)) {
            muteAndSkipAd()
          }
        })
      }
      return ws
    }

    PatchedWebSocket.prototype = OriginalWebSocket.prototype
    Object.setPrototypeOf(PatchedWebSocket, OriginalWebSocket)
    PatchedWebSocket.CONNECTING = OriginalWebSocket.CONNECTING
    PatchedWebSocket.OPEN = OriginalWebSocket.OPEN
    PatchedWebSocket.CLOSING = OriginalWebSocket.CLOSING
    PatchedWebSocket.CLOSED = OriginalWebSocket.CLOSED
    window.WebSocket = PatchedWebSocket
  }

  const AD_CHECK_THROTTLE_MS = 250

  function startDomObserver() {
    const attach = () => {
      if (!document.body || bodyObserver) return
      inspectNowPlayingDom()
      let checkTimer = null
      bodyObserver = new MutationObserver(() => {
        if (checkTimer !== null) return
        checkTimer = setTimeout(() => {
          checkTimer = null
          inspectNowPlayingDom()
        }, AD_CHECK_THROTTLE_MS)
      })
      bodyObserver.observe(document.body, {
        childList: true,
        subtree: true,
      })
    }

    if (document.body) {
      attach()
    } else {
      document.addEventListener("DOMContentLoaded", attach, { once: true })
    }
  }

  installFetchPatch()
  installXhrPatch()
  installWebSocketPatch()
  startDomObserver()
})()
