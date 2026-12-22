;(() => {
  if (window.__bubbleSpotifyBlockifyInstalled) return
  window.__bubbleSpotifyBlockifyInstalled = true

  const AD_CHECK_THROTTLE_MS = 300
  const AD_TITLE_REGEX =
    /^(advertisement|quảng cáo)(\s*[•–—|-]|$)|[•–—|-]\s*(advertisement|quảng cáo)$/i
  const AD_LABEL_REGEX = /^(advertisement|spotify|quảng cáo)$/i
  const AD_ARIA_REGEX = /\b(advertisement|quảng cáo)\b/i

  let savedMuted = null
  let isAdMuted = false
  let checkTimer = null
  let bodyObserver = null
  let titleObserver = null

  function isAudioAdPlaying() {
    const title = (document.title || "").trim()
    if (AD_TITLE_REGEX.test(title)) {
      return true
    }

    const widget = document.querySelector('[data-testid="now-playing-widget"]')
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

  function syncAudioMuteState() {
    try {
      const mediaList = Array.from(document.querySelectorAll("audio, video"))
      if (isAudioAdPlaying()) {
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

  function scheduleCheck() {
    if (checkTimer !== null) return
    checkTimer = setTimeout(() => {
      checkTimer = null
      syncAudioMuteState()
    }, AD_CHECK_THROTTLE_MS)
  }

  function attachTitleObserver() {
    if (titleObserver) return
    const titleEl = document.querySelector("title")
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
        attachTitleObserver()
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
