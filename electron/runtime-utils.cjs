function createStateStore({
  filePath,
  fs,
  path,
  debounceMs = 150,
  readTransform = (raw) => raw,
}) {
  let cachedState = null
  let dirEnsured = false
  let pendingTimer = null
  let dirtyPayload = null
  let latestGen = 0
  let writeChain = Promise.resolve()

  function read() {
    if (cachedState !== null) {
      return { ...cachedState }
    }
    try {
      const raw = JSON.parse(fs.readFileSync(filePath, "utf8"))
      const normalized = raw && typeof raw === "object" ? raw : {}
      const transformed = readTransform(normalized)
      cachedState = transformed && typeof transformed === "object" ? transformed : {}
      return { ...cachedState }
    } catch {
      cachedState = {}
      return {}
    }
  }

  function setCached(next) {
    cachedState = next && typeof next === "object" ? { ...next } : {}
  }

  function enqueueWrite() {
    writeChain = writeChain
      .catch(() => {})
      .then(async () => {
        while (dirtyPayload !== null) {
          const payload = dirtyPayload
          const gen = latestGen
          const tmpPath = `${filePath}.${gen}.tmp`
          try {
            if (!dirEnsured) {
              await fs.promises.mkdir(path.dirname(filePath), {
                recursive: true,
              })
              dirEnsured = true
            }
            await fs.promises.writeFile(tmpPath, payload)
            if (gen !== latestGen) {
              await fs.promises.unlink(tmpPath).catch(() => {})
              continue
            }
            await fs.promises.rename(tmpPath, filePath)
            if (gen === latestGen) {
              dirtyPayload = null
            }
          } catch {
            await fs.promises.unlink(tmpPath).catch(() => {})
            if (gen === latestGen) {
              break
            }
          }
        }
      })
    return writeChain
  }

  function writeAsync(next) {
    cachedState = next && typeof next === "object" ? { ...next } : {}
    dirtyPayload = JSON.stringify(cachedState, null, 2)
    latestGen += 1

    if (!pendingTimer) {
      pendingTimer = setTimeout(() => {
        pendingTimer = null
        if (dirtyPayload === null) return
        void enqueueWrite()
      }, debounceMs)
    }
    return { ...cachedState }
  }

  function flushSync() {
    if (pendingTimer) {
      clearTimeout(pendingTimer)
      pendingTimer = null
    }
    if (dirtyPayload === null) return
    const payload = dirtyPayload
    dirtyPayload = null
    latestGen += 1
    const tmpPath = `${filePath}.sync.tmp`
    try {
      if (!dirEnsured) {
        fs.mkdirSync(path.dirname(filePath), { recursive: true })
        dirEnsured = true
      }
      fs.writeFileSync(tmpPath, payload)
      fs.renameSync(tmpPath, filePath)
    } catch {
      try {
        fs.unlinkSync(tmpPath)
      } catch {}
    }
  }

  return {
    read,
    setCached,
    writeAsync,
    flushSync,
    getPendingPromise: () => writeChain,
  }
}

function createSpotifyAdMuteController({
  isAdBlockEnabled = () => true,
} = {}) {
  const mutedContents = new Map()

  function restore(wc) {
    if (!mutedContents.has(wc)) return
    const priorMuted = mutedContents.get(wc)
    mutedContents.delete(wc)
    try {
      if (wc && !wc.isDestroyed?.()) {
        wc.setAudioMuted?.(Boolean(priorMuted))
      }
    } catch {}
  }

  function restoreAll() {
    for (const wc of Array.from(mutedContents.keys())) {
      restore(wc)
    }
  }

  function attach(guestContents) {
    if (!guestContents || typeof guestContents.on !== "function") return

    guestContents.on("console-message", (event) => {
      const msg = typeof event?.message === "string" ? event.message : ""
      if (
        msg !== "__BUBBLE_SPOTIFY_AD_MUTE__:1" &&
        msg !== "__BUBBLE_SPOTIFY_AD_MUTE__:0"
      ) {
        return
      }
      const currentUrl = guestContents.getURL?.() || ""
      if (!currentUrl.startsWith("https://open.spotify.com/")) return
      if (msg === "__BUBBLE_SPOTIFY_AD_MUTE__:1") {
        if (!isAdBlockEnabled()) return
        if (!mutedContents.has(guestContents)) {
          mutedContents.set(
            guestContents,
            Boolean(guestContents.isAudioMuted?.()),
          )
        }
        guestContents.setAudioMuted?.(true)
      } else {
        restore(guestContents)
      }
    })

    // Always restore on navigation (including reloading Spotify mid-ad) and crashes
    guestContents.on("did-navigate", () => {
      restore(guestContents)
    })
    guestContents.on("render-process-gone", () => {
      restore(guestContents)
    })
    guestContents.once("destroyed", () => {
      mutedContents.delete(guestContents)
    })
  }

  return {
    attach,
    restore,
    restoreAll,
    hasMuted: (wc) => mutedContents.has(wc),
  }
}

module.exports = {
  createStateStore,
  createSpotifyAdMuteController,
}
