;(() => {
  if (window.__bubbleYoutubeAdblockInstalled) return
  window.__bubbleYoutubeAdblockInstalled = true

  const YOUTUBEI_ENDPOINT_REGEX =
    /\/youtubei\/v1\/(player|next|browse|reel|search|guide)(\?|$)/i

  const AD_TOP_KEYS = [
    "adPlacements",
    "playerAds",
    "adSlots",
    "adBreakHeartbeatParams",
    "adBreakParams",
    "bkaEnforcementMessageViewModel",
    "enforcementMessageViewModel",
  ]

  const JSON_PRUNE_REGEX =
    /"(?:adPlacements|playerAds|adSlots|adBreakParams|adBreakHeartbeatParams|adSlotRenderer|promotedSparklesWebRenderer|bkaEnforcementMessageViewModel|enforcementMessageViewModel)"/

  const AD_RENDERER_KEYS = [
    "adSlotRenderer",
    "promotedSparklesWebRenderer",
    "promotedSparklesTextSearchRenderer",
    "displayAdRenderer",
    "actionCompanionAdRenderer",
    "bannerPromoRenderer",
    "statementBannerRenderer",
    "inFeedAdLayoutRenderer",
  ]

  const SKIP_BUTTON_SELECTORS = [
    ".ytp-ad-skip-button",
    ".ytp-ad-skip-button-modern",
    ".ytp-skip-ad-button",
    ".ytp-skip-ad-button-modern",
    ".ytp-ad-skip-button-slot button",
    ".ytp-ad-skip-button-container button",
    ".ytp-ad-overlay-close-button",
    'button[id^="skip-button"]',
  ]

  const CONTINUE_WATCHING_REGEX =
    /continue watching|still watching|video paused|tiếp tục xem|vẫn đang xem|video đã tạm dừng/i

  const MAX_PRUNE_DEPTH = 10

  function isAdRendererItem(item) {
    if (!item || typeof item !== "object") return false
    for (let i = 0; i < AD_RENDERER_KEYS.length; i += 1) {
      if (AD_RENDERER_KEYS[i] in item) return true
    }
    const content = item?.richItemRenderer?.content
    if (content && typeof content === "object") {
      for (let i = 0; i < AD_RENDERER_KEYS.length; i += 1) {
        if (AD_RENDERER_KEYS[i] in content) return true
      }
    }
    return false
  }

  function pruneYouTubeAds(node, depth = 0, seen = new WeakSet()) {
    if (!node || typeof node !== "object" || depth > MAX_PRUNE_DEPTH) return node
    if (seen.has(node)) return node
    seen.add(node)

    if (Array.isArray(node)) {
      for (let i = 0; i < node.length; i += 1) {
        pruneYouTubeAds(node[i], depth + 1, seen)
      }
      return node
    }

    for (let i = 0; i < AD_TOP_KEYS.length; i += 1) {
      const key = AD_TOP_KEYS[i]
      if (key in node) {
        if (Array.isArray(node[key])) {
          node[key] = []
        } else {
          delete node[key]
        }
      }
    }

    if (Array.isArray(node.contents)) {
      node.contents = node.contents.filter((item) => !isAdRendererItem(item))
    }
    if (Array.isArray(node.items)) {
      node.items = node.items.filter((item) => !isAdRendererItem(item))
    }

    const keys = Object.keys(node)
    for (let i = 0; i < keys.length; i += 1) {
      const key = keys[i]
      const value = node[key]
      if (value && typeof value === "object") {
        pruneYouTubeAds(value, depth + 1, seen)
      }
    }

    return node
  }

  function trapGlobalPayload(propName) {
    let internalValue = window[propName]
    if (internalValue && typeof internalValue === "object") {
      pruneYouTubeAds(internalValue)
    }
    try {
      Object.defineProperty(window, propName, {
        configurable: true,
        enumerable: true,
        get() {
          return internalValue
        },
        set(nextValue) {
          internalValue =
            nextValue && typeof nextValue === "object"
              ? pruneYouTubeAds(nextValue)
              : nextValue
        },
      })
    } catch {}
  }

  function installJsonPrunePatch() {
    if (typeof JSON?.parse !== "function") return
    const originalJsonParse = JSON.parse
    JSON.parse = function patchedYouTubeJsonParse(text, reviver) {
      const parsed = originalJsonParse.call(this, text, reviver)
      if (
        typeof text === "string" &&
        text.length > 64 &&
        parsed &&
        typeof parsed === "object" &&
        JSON_PRUNE_REGEX.test(text)
      ) {
        return pruneYouTubeAds(parsed)
      }
      return parsed
    }
  }

  function installNetworkPatches() {
    if (typeof window.fetch !== "function") return
    const originalFetch = window.fetch.bind(window)
    window.fetch = async function patchedYouTubeFetch(input, init) {
      const url = typeof input === "string" ? input : input?.url || ""
      const response = await originalFetch(input, init)
      if (!YOUTUBEI_ENDPOINT_REGEX.test(url)) return response

      const contentType = response.headers.get("content-type") || ""
      if (!contentType.includes("application/json")) return response

      try {
        const cloned = response.clone()
        const json = await cloned.json()
        const pruned = pruneYouTubeAds(json)
        const headers = new Headers(response.headers)
        headers.delete("content-length")
        return new Response(JSON.stringify(pruned), {
          status: response.status,
          statusText: response.statusText,
          headers,
        })
      } catch {
        return response
      }
    }
  }

  let savedMuted = null
  let savedVolume = 1
  let observedPlayer = null
  let playerObserver = null
  let documentObserver = null
  let userPaused = false
  let scheduledCheck = false
  let scheduledTimer = null

  function isPlayerShowingAd(player) {
    if (!player) return false
    return (
      player.classList.contains("ad-showing") ||
      player.classList.contains("ad-interrupting") ||
      Boolean(
        document.querySelector(
          ".ytp-ad-showing, .video-ads.ytp-ad-module > *",
        ),
      )
    )
  }

  function clickSkipButtons() {
    const buttons = document.querySelectorAll(SKIP_BUTTON_SELECTORS.join(","))
    for (let i = 0; i < buttons.length; i += 1) {
      const button = buttons[i]
      if (button && typeof button.click === "function") {
        try {
          button.click()
        } catch {}
      }
    }
  }

  function dismissBlockingDialogs() {
    const confirmDialog = document.querySelector("yt-confirm-dialog-renderer")
    if (
      confirmDialog &&
      confirmDialog.offsetParent !== null &&
      CONTINUE_WATCHING_REGEX.test(confirmDialog.textContent || "")
    ) {
      const confirmBtn = confirmDialog.querySelector("#confirm-button button")
      if (confirmBtn && typeof confirmBtn.click === "function") {
        try {
          confirmBtn.click()
        } catch {}
      }
    }

    const enforcement = document.querySelector(
      "tp-yt-paper-dialog:has(ytd-enforcement-message-view-model), ytd-enforcement-message-view-model",
    )
    if (enforcement) {
      enforcement.remove()
      const backdrop = document.querySelector("tp-yt-iron-overlay-backdrop")
      if (backdrop) backdrop.remove()
    }
  }

  function handlePlayerState() {
    const player = document.querySelector("#movie_player, .html5-video-player")
    const video = document.querySelector("video")
    if (player && player !== observedPlayer) {
      observePlayer(player)
    }

    dismissBlockingDialogs()

    if (!video) return
    const isAd = isPlayerShowingAd(player)
    const playerDuration =
      player && typeof player.getDuration === "function"
        ? player.getDuration()
        : 0
    const isAdMedia =
      isAd &&
      Number.isFinite(video.duration) &&
      video.duration > 0 &&
      (playerDuration === 0 || video.duration < playerDuration - 2)

    if (isAdMedia) {
      if (savedMuted === null) {
        savedMuted = video.muted
        savedVolume = video.volume
      }
      video.muted = true
      video.playbackRate = 16
      clickSkipButtons()
      if (video.duration > 0.5 && video.currentTime < video.duration - 0.2) {
        try {
          video.currentTime = video.duration - 0.1
        } catch {}
      }
      if (video.paused) {
        try {
          const playPromise = video.play()
          if (playPromise && typeof playPromise.catch === "function") {
            playPromise.catch(() => {})
          }
        } catch {}
      }
      return
    }

    if (!isAd) {
      if (video.playbackRate > 2) {
        video.playbackRate = 1
      }
      if (savedMuted !== null) {
        if (video.muted && !savedMuted) {
          video.muted = false
        }
        video.volume = Number.isFinite(savedVolume) ? savedVolume : 1
        savedMuted = null
      }
      if (!userPaused && video.paused && video.readyState >= 2) {
        const pState =
          player && typeof player.getPlayerState === "function"
            ? player.getPlayerState()
            : null
        if (pState !== 0 && !video.ended) {
          try {
            const playPromise = video.play()
            if (playPromise && typeof playPromise.catch === "function") {
              playPromise.catch(() => {})
            }
          } catch {}
        }
      }
    }
  }

  function scheduleHandlePlayerState() {
    const isAdActive =
      observedPlayer &&
      (observedPlayer.classList.contains("ad-showing") ||
        observedPlayer.classList.contains("ad-interrupting"))
    if (isAdActive) {
      if (scheduledTimer !== null) {
        clearTimeout(scheduledTimer)
        scheduledTimer = null
      }
      if (scheduledCheck) return
      scheduledCheck = true
      queueMicrotask(() => {
        scheduledCheck = false
        handlePlayerState()
      })
      return
    }
    if (scheduledTimer !== null || scheduledCheck) return
    scheduledTimer = setTimeout(() => {
      scheduledTimer = null
      handlePlayerState()
    }, 100)
  }

  function observePlayer(player) {
    if (!player || player === observedPlayer) return
    if (playerObserver) playerObserver.disconnect()
    observedPlayer = player
    playerObserver = new MutationObserver(scheduleHandlePlayerState)
    playerObserver.observe(player, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class"],
    })
  }

  function startDomObservers() {
    const attach = () => {
      if (!document.body || documentObserver) return
      handlePlayerState()
      documentObserver = new MutationObserver(() => {
        const player = document.querySelector("#movie_player, .html5-video-player")
        if (player && player !== observedPlayer) {
          observePlayer(player)
        }
        scheduleHandlePlayerState()
      })
      documentObserver.observe(document.body, {
        childList: true,
        subtree: false,
      })
    }

    if (document.body) {
      attach()
    } else {
      document.addEventListener("DOMContentLoaded", attach, { once: true })
    }

    window.addEventListener("yt-navigate-finish", () => {
      userPaused = false
      scheduleHandlePlayerState()
    })
    window.addEventListener("yt-page-data-updated", scheduleHandlePlayerState)
    window.addEventListener("popstate", () => {
      userPaused = false
      scheduleHandlePlayerState()
    })
    document.addEventListener(
      "click",
      (event) => {
        if (!event.isTrusted || !(event.target instanceof Element)) return
        if (
          event.target.closest(
            "a, ytd-thumbnail, #thumbnail, [href*='/watch'], ytd-rich-item-renderer, ytd-compact-video-renderer",
          )
        ) {
          userPaused = false
          return
        }
        if (
          event.target.closest(".ytp-play-button, #movie_player video.html5-main-video")
        ) {
          const player = document.querySelector("#movie_player, .html5-video-player")
          if (isPlayerShowingAd(player)) return
          const video = document.querySelector("#movie_player video.html5-main-video, video")
          if (video) userPaused = !video.paused
        }
      },
      { capture: true },
    )
    document.addEventListener(
      "keydown",
      (event) => {
        if (!event.isTrusted) return
        if (event.code !== "Space" && event.key !== "k" && event.key !== "K") return
        const activeEl = document.activeElement
        if (
          activeEl &&
          (activeEl.tagName === "INPUT" ||
            activeEl.tagName === "TEXTAREA" ||
            activeEl.isContentEditable)
        ) {
          return
        }
        const player = document.querySelector("#movie_player, .html5-video-player")
        if (isPlayerShowingAd(player)) return
        const video = document.querySelector("#movie_player video.html5-main-video, video")
        if (video) userPaused = !video.paused
      },
      { capture: true },
    )
  }

  trapGlobalPayload("ytInitialPlayerResponse")
  trapGlobalPayload("ytInitialData")
  installJsonPrunePatch()
  installNetworkPatches()
  startDomObservers()
})()
