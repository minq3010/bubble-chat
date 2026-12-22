;(() => {
  if (window.__bubbleSpotifyBlockifyInstalled) return
  window.__bubbleSpotifyBlockifyInstalled = true

  const SILENT_MP4_DATA_URL = "data:video/mp4;base64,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"
  const SILENT_MP3_DATA_URL = "data:audio/mp3;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjU2LjQwLjEwMQAAAAAAAAAAAAAA//tUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAASW5mbwAAAA8AAAAGAAADAABgYGBgYGBgYGBgYGBgYGBggICAgICAgICAgICAgICAgICgoKCgoKCgoKCgoKCgoKCgwMDAwMDAwMDAwMDAwMDAwMDg4ODg4ODg4ODg4ODg4ODg4P////////////////////8AAAAATGF2YzU2LjYwAAAAAAAAAAAAAAAAJAAAAAAAAAAAAwDNZKlY//sUZAAP8AAAaQAAAAgAAA0gAAABAAABpAAAACAAADSAAAAETEFNRTMuOTkuNVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//sUZB4P8AAAaQAAAAgAAA0gAAABAAABpAAAACAAADSAAAAEVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//sUZDwP8AAAaQAAAAgAAA0gAAABAAABpAAAACAAADSAAAAEVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//sUZFoP8AAAaQAAAAgAAA0gAAABAAABpAAAACAAADSAAAAEVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//sUZHgP8AAAaQAAAAgAAA0gAAABAAABpAAAACAAADSAAAAEVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//sUZJYP8AAAaQAAAAgAAA0gAAABAAABpAAAACAAADSAAAAEVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV"

  const AD_CHECK_THROTTLE_MS = 300
  const MAX_TRACKED_MEDIA = 32
  const MAX_AD_FILE_IDS = 50
  const AD_TITLE_REGEX =
    /^(advertisement|quảng cáo)(\s*[•–—|-]|$)|[•–—|-]\s*(advertisement|quảng cáo)$/i
  const AD_LABEL_REGEX = /^(advertisement|spotify|quảng cáo)$/i
  const AD_ARIA_REGEX = /\b(advertisement|quảng cáo)\b/i
  const AD_BREAK_TEXT_REGEX =
    /your music will continue after the break|nhạc của bạn sẽ tiếp tục sau/i
  const AD_DOM_SELECTOR =
    "[data-testid=\"ad-companion-card\"], [data-testid=\"ad-companion-card-tagline\"], a[data-context-item-type=\"ad\"], [data-testid=\"context-item-info-ad-title\"], [data-testid=\"context-item-info-ad-subtitle\"], div[aria-label=\"Advertisement\"], div[aria-label=\"Quảng cáo\"]"
  const STORAGE_RESOLVE_REGEX =
    /spclient(?:\.wg)?\.spotify\.com\/storage-resolve\/(?:v2\/)?files\/audio\/interactive/i
  const STORAGE_RESOLVE_V2_REGEX = /\/storage-resolve\/v2\//i
  const STATE_OBSERVE_REGEX =
    /spclient(?:\.wg)?\.spotify\.com\/.*(?:\/state\b|\/connect-state\/|\/track-playback\/)/i
  const AD_AUDIO_URL_REGEX =
    /https:\/\/[a-zA-Z0-9-]+\.?(?:spotifycdn\.com|scdn\.co|akamaized\.net)\/audio\/[0-9a-f]{40}(?:\?[^\s"]*)?/g
  const HEX_ID_REGEX = /^[0-9a-f]{32,64}$/i

  let savedMuted = null
  let isAdMuted = false
  let lastEmittedTabMute = false
  let checkTimer = null
  let bodyObserver = null
  let titleObserver = null
  const trackedMedia = new Set()
  const adFileIds = new Set()

  function addAdFileId(id) {
    if (typeof id !== "string") return
    const normalized = id.toLowerCase()
    if (!HEX_ID_REGEX.test(normalized) || adFileIds.has(normalized)) return
    if (adFileIds.size >= MAX_AD_FILE_IDS) {
      const oldest = adFileIds.values().next().value
      adFileIds.delete(oldest)
    }
    adFileIds.add(normalized)
  }

  function extractHexIds(raw, depth = 0) {
    if (raw == null || depth > 4) return
    if (typeof raw === "string") {
      const trimmed = raw.trim()
      if (HEX_ID_REGEX.test(trimmed)) {
        addAdFileId(trimmed)
        return
      }
      if (
        (trimmed.startsWith("[") && trimmed.endsWith("]")) ||
        (trimmed.startsWith("{") && trimmed.endsWith("}"))
      ) {
        try {
          extractHexIds(JSON.parse(trimmed), depth + 1)
        } catch {}
      }
      return
    }
    if (Array.isArray(raw)) {
      for (let i = 0; i < raw.length; i += 1) {
        extractHexIds(raw[i], depth + 1)
      }
      return
    }
    if (typeof raw === "object") {
      const values = Object.values(raw)
      for (let i = 0; i < values.length; i += 1) {
        extractHexIds(values[i], depth + 1)
      }
    }
  }

  function collectAdFileIdsFromStateMachine(stateMachine) {
    const tracks = stateMachine && stateMachine.tracks
    if (!Array.isArray(tracks)) return
    for (let i = 0; i < tracks.length; i += 1) {
      const track = tracks[i]
      if (!track || typeof track !== "object") continue
      const isAd =
        track.content_type === "AD" ||
        (typeof track.uri === "string" && track.uri.startsWith("spotify:ad:"))
      if (!isAd) continue
      const meta = track.metadata
      if (!meta || typeof meta !== "object") continue
      extractHexIds(meta.file_ids_mp3)
      extractHexIds(meta.file_ids_ogg)
      extractHexIds(meta.file_ids_mp4)
      extractHexIds(meta.file_id)
    }
  }

  function collectAdFileIdsFromJson(data) {
    if (!data || typeof data !== "object") return
    if (data.state_machine) {
      collectAdFileIdsFromStateMachine(data.state_machine)
    }
    if (Array.isArray(data.payloads)) {
      for (let i = 0; i < data.payloads.length; i += 1) {
        const payload = data.payloads[i]
        if (payload && payload.type === "replace_state" && payload.state_machine) {
          collectAdFileIdsFromStateMachine(payload.state_machine)
        }
      }
    }
  }

  function hasKnownAdFileId(url) {
    if (adFileIds.size === 0 || !url) return false
    const lower = String(url).toLowerCase()
    for (const id of adFileIds) {
      if (lower.includes(id)) return true
    }
    return false
  }

  // Layer 1a: Passive WebSocket observer for Dealer replace_state ad file IDs
  try {
    const NativeWS = typeof window !== "undefined" ? window.WebSocket : null
    if (typeof NativeWS === "function" && typeof Proxy === "function") {
      window.WebSocket = new Proxy(NativeWS, {
        construct(target, args, newTarget) {
          const ws = Reflect.construct(target, args, newTarget)
          try {
            if (ws && typeof ws.addEventListener === "function") {
              ws.addEventListener("message", (ev) => {
                if (
                  typeof ev?.data === "string" &&
                  ev.data.includes("replace_state")
                ) {
                  try {
                    collectAdFileIdsFromJson(JSON.parse(ev.data))
                  } catch {}
                }
              })
            }
          } catch {}
          return ws
        },
      })
    }
  } catch {}

  // Layer 1b: AdGuard spotify:ad: Promise.prototype.then neutralization
  try {
    const PromiseCtor =
      (typeof window !== "undefined" && window.Promise) ||
      (typeof Promise === "function" ? Promise : null)
    if (
      PromiseCtor &&
      PromiseCtor.prototype &&
      typeof PromiseCtor.prototype.then === "function" &&
      typeof Proxy === "function" &&
      typeof WeakMap === "function"
    ) {
      const checkedCallbacks = new WeakMap()
      const cacheKeyApply = {
        apply(target, thisArg, args) {
          try {
            const item = args[0]
            if (
              item &&
              typeof item._uri === "string" &&
              item._uri.startsWith("spotify:ad:") &&
              item._url
            ) {
              item._url = SILENT_MP4_DATA_URL
            }
          } catch {}
          return Reflect.apply(target, thisArg, args)
        },
      }
      const thenApply = {
        apply(target, thisArg, args) {
          try {
            const onFulfilled = args[0]
            if (typeof onFulfilled === "function") {
              let cached = checkedCallbacks.get(onFulfilled)
              if (cached === undefined) {
                cached = Function.prototype.toString
                  .call(onFulfilled)
                  .includes("this._getCacheKey")
                  ? new Proxy(onFulfilled, cacheKeyApply)
                  : false
                checkedCallbacks.set(onFulfilled, cached)
              }
              if (cached) args[0] = cached
            }
          } catch {}
          return Reflect.apply(target, thisArg, args)
        },
      }
      PromiseCtor.prototype.then = new Proxy(PromiseCtor.prototype.then, thenApply)
    }
  } catch {}

  // Layer 2: Passive state observer + targeted ad storage-resolve rewrite
  try {
    if (typeof window.fetch === "function" && typeof Response === "function") {
      const origFetch = window.fetch
      window.fetch = function bubbleSpotifyFetch(input) {
        let reqUrl = ""
        try {
          reqUrl =
            typeof input === "string"
              ? input
              : input && typeof input.url === "string"
                ? input.url
                : ""
        } catch {}

        if (!reqUrl || !reqUrl.includes("spotify.com")) {
          return origFetch.apply(this, arguments)
        }

        const shouldObserveState = STATE_OBSERVE_REGEX.test(reqUrl)
        const isStorageResolve = STORAGE_RESOLVE_REGEX.test(reqUrl)
        const shouldRewriteStorage =
          isStorageResolve &&
          (!STORAGE_RESOLVE_V2_REGEX.test(reqUrl) || hasKnownAdFileId(reqUrl))

        if (!shouldObserveState && !shouldRewriteStorage) {
          return origFetch.apply(this, arguments)
        }

        const promise = origFetch.apply(this, arguments)
        if (!shouldRewriteStorage) {
          return promise.then((res) => {
            try {
              if (res && res.ok && typeof res.clone === "function") {
                const cloned = res.clone()
                if (cloned && typeof cloned.json === "function") {
                  cloned.json().then(collectAdFileIdsFromJson).catch(() => {})
                }
              }
            } catch {}
            return res
          })
        }

        return promise.then((res) => {
          if (!res || !res.ok) return res
          const source = typeof res.clone === "function" ? res.clone() : res
          return source
            .text()
            .then((text) => {
              const replaced = text.replace(
                AD_AUDIO_URL_REGEX,
                SILENT_MP3_DATA_URL,
              )
              if (replaced === text) return res
              const headers = new Headers(res.headers)
              headers.delete("content-length")
              headers.delete("content-encoding")
              return new Response(replaced, {
                status: res.status,
                statusText: res.statusText,
                headers,
              })
            })
            .catch(() => res)
        })
      }
    }
  } catch {}

  function emitTabMute(muted) {
    const next = Boolean(muted)
    if (next === lastEmittedTabMute) return
    lastEmittedTabMute = next
    try {
      console.log(
        next ? "__BUBBLE_SPOTIFY_AD_MUTE__:1" : "__BUBBLE_SPOTIFY_AD_MUTE__:0",
      )
    } catch {}
  }

  function isAudioAdPlaying() {
    const title = (document.title || "").trim()
    if (AD_TITLE_REGEX.test(title)) {
      return true
    }

    if (document.querySelector?.(AD_DOM_SELECTOR)) {
      return true
    }

    const panel = document.getElementById?.("Desktop_PanelContainer_Id")
    if (panel && AD_BREAK_TEXT_REGEX.test(panel.textContent || "")) {
      return true
    }

    const widget = document.querySelector?.('[data-testid="now-playing-widget"]')
    if (!widget) return false

    const ariaLabel = widget.getAttribute?.("aria-label") || ""
    if (AD_ARIA_REGEX.test(ariaLabel)) {
      return true
    }

    const titleEl = widget.querySelector?.('[data-testid="context-item-info-title"]')
    const widgetTitle = (titleEl?.textContent || "").trim()
    if (!AD_LABEL_REGEX.test(widgetTitle)) {
      return false
    }

    const hasTrackLink = Boolean(
      widget.querySelector?.('a[href*="/track/"], a[href*="/episode/"]'),
    )
    return !hasTrackLink
  }

  function getAllMediaElements() {
    const result = new Set(trackedMedia)
    const domMedia = document.querySelectorAll?.("audio, video") || []
    for (let i = 0; i < domMedia.length; i += 1) {
      result.add(domMedia[i])
    }
    return Array.from(result)
  }

  function syncAudioMuteState() {
    try {
      const adPlaying = isAudioAdPlaying()
      emitTabMute(adPlaying)
      if (!adPlaying && !isAdMuted) return
      const mediaList = getAllMediaElements()
      if (adPlaying) {
        if (!isAdMuted && mediaList.length > 0) {
          savedMuted = Boolean(mediaList[0].muted)
          isAdMuted = true
        }
        for (let i = 0; i < mediaList.length; i += 1) {
          if (!mediaList[i].muted) mediaList[i].muted = true
        }
        return
      }

      if (isAdMuted) {
        for (let i = 0; i < mediaList.length; i += 1) {
          if (savedMuted !== null) mediaList[i].muted = savedMuted
        }
        savedMuted = null
        isAdMuted = false
      }
    } catch {}
  }

  // Layer 3: Track detached & DOM HTMLMediaElement instances via play() hook
  try {
    if (
      typeof HTMLMediaElement !== "undefined" &&
      HTMLMediaElement.prototype &&
      typeof HTMLMediaElement.prototype.play === "function"
    ) {
      const origPlay = HTMLMediaElement.prototype.play
      HTMLMediaElement.prototype.play = function bubbleSpotifyMediaPlay() {
        try {
          if (this && !trackedMedia.has(this)) {
            if (trackedMedia.size >= MAX_TRACKED_MEDIA) {
              const oldest = trackedMedia.values().next().value
              trackedMedia.delete(oldest)
            }
            trackedMedia.add(this)
          }
          if (isAudioAdPlaying()) {
            emitTabMute(true)
            if (!isAdMuted) {
              savedMuted = Boolean(this.muted)
              isAdMuted = true
            }
            if (!this.muted) this.muted = true
          }
        } catch {}
        return origPlay.apply(this, arguments)
      }
    }
  } catch {}

  function scheduleCheck() {
    if (checkTimer !== null) return
    checkTimer = setTimeout(() => {
      checkTimer = null
      syncAudioMuteState()
    }, AD_CHECK_THROTTLE_MS)
  }

  function attachTitleObserver() {
    if (titleObserver) return
    const titleEl = document.querySelector?.("title")
    if (!titleEl) return
    titleObserver = new MutationObserver(scheduleCheck)
    titleObserver.observe(titleEl, { childList: true })
  }

  function startObservers() {
    const attach = () => {
      if (!document.body || bodyObserver) return
      syncAudioMuteState()
      attachTitleObserver()
      bodyObserver = new MutationObserver(() => {
        if (!titleObserver) attachTitleObserver()
        scheduleCheck()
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

  startObservers()
})()
