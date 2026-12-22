const { contextBridge, ipcRenderer } = require("electron")

contextBridge.exposeInMainWorld("desktop", {
  isElectron: true,
  platform: process.platform,
  copyDeveloperPhone: () => ipcRenderer.send("developer:copyPhone"),
  getAppVersion: () => ipcRenderer.invoke("app:getVersion"),
  getUpdateInfo: () => ipcRenderer.invoke("update:getInfo"),
  checkForUpdates: () => ipcRenderer.invoke("update:check"),
  installUpdate: () => ipcRenderer.invoke("update:install"),
  openUpdateDownload: () => ipcRenderer.invoke("update:openDownload"),
  onUpdateStatus: (cb) => {
    const handler = (_e, info) => cb(info)
    ipcRenderer.on("update:status", handler)
    return () => ipcRenderer.removeListener("update:status", handler)
  },
  getSettings: () => ipcRenderer.invoke("settings:get"),
  setAppearance: (data) => ipcRenderer.send("settings:appearance", data),
  onAppearance: (cb) => {
    const handler = (_e, data) => cb(data)
    ipcRenderer.on("settings:appearance", handler)
    return () => ipcRenderer.removeListener("settings:appearance", handler)
  },
  bubbleDragStart: () => ipcRenderer.send("bubble:dragStart"),
  bubbleDragEnd: () => ipcRenderer.send("bubble:dragEnd"),
  bubbleClick: () => ipcRenderer.send("bubble:click"),
  showContextMenu: () => ipcRenderer.send("bubble:contextMenu"),
  showBubble: () => ipcRenderer.send("bubble:show"),
  hideBubble: () => ipcRenderer.send("bubble:hide"),
  resetBubblePosition: () => ipcRenderer.send("bubble:resetPosition"),
  openProvider: (which) => ipcRenderer.send("provider:open", which),
  quit: () => ipcRenderer.send("app:quit"),
  collapsePanel: () => ipcRenderer.send("panel:collapse"),
  resetPanelPosition: () => ipcRenderer.send("panel:resetPosition"),
  resetPanelSize: () => ipcRenderer.send("panel:resetSize"),
  getPanelBounds: () => ipcRenderer.invoke("panel:getBounds"),
  setPanelPosition: (x, y) => ipcRenderer.send("panel:setPosition", x, y),
  setPanelBounds: (bounds) => ipcRenderer.send("panel:setBounds", bounds),
  openExternal: (url) => ipcRenderer.send("open:external", url),
  setLoginItem: (enabled) => ipcRenderer.send("settings:login", enabled),
  setAlwaysOnTop: (enabled) =>
    ipcRenderer.send("settings:alwaysOnTop", enabled),
  setCloseOnBlur: (enabled) =>
    ipcRenderer.send("settings:closeOnBlur", enabled),
  setShowBubbleOnStartup: (enabled) =>
    ipcRenderer.send("settings:showBubbleOnStartup", enabled),
  setRememberPosition: (enabled) =>
    ipcRenderer.send("settings:rememberPosition", enabled),
  setSnapToEdge: (enabled) => ipcRenderer.send("settings:snapToEdge", enabled),
  setAdBlock: (enabled) => ipcRenderer.send("settings:adBlock", enabled),
  onAdBlockChange: (cb) => {
    const handler = (_e, enabled) => cb(Boolean(enabled))
    ipcRenderer.on("settings:adBlock", handler)
    return () => ipcRenderer.removeListener("settings:adBlock", handler)
  },
  setLanguage: (lang) => ipcRenderer.send("settings:language", lang),
  setPerformanceMode: (mode) => ipcRenderer.send("settings:performance", mode),
  onPanelShortcut: (cb) => {
    const handler = (_e, payload) => cb(payload)
    ipcRenderer.on("panel:shortcut", handler)
    return () => ipcRenderer.removeListener("panel:shortcut", handler)
  },
  reportUnread: (provider, count) =>
    ipcRenderer.send("notifications:unread", provider, count),
  onUnread: (cb) => {
    const handler = (_e, counts) => cb(counts)
    ipcRenderer.on("notifications:unread", handler)
    return () => ipcRenderer.removeListener("notifications:unread", handler)
  },
  clearSession: (provider) => ipcRenderer.send("session:clear", provider),
  openSessionStorage: () => ipcRenderer.send("session:openStorage"),
  onNavigate: (cb) => {
    const handler = (_e, which) => cb(which)
    ipcRenderer.on("panel:navigate", handler)
    return () => ipcRenderer.removeListener("panel:navigate", handler)
  },
  onPerformance: (cb) => {
    const handler = (_e, mode) => cb(mode)
    ipcRenderer.on("settings:performance", handler)
    return () => ipcRenderer.removeListener("settings:performance", handler)
  },
  onPanelVisibility: (cb) => {
    const handler = (_e, visible) => cb(Boolean(visible))
    ipcRenderer.on("panel:visibility", handler)
    return () => ipcRenderer.removeListener("panel:visibility", handler)
  },
  onReloadProvider: (cb) => {
    const handler = (_e, provider) => cb(provider)
    ipcRenderer.on("provider:reload", handler)
    return () => ipcRenderer.removeListener("provider:reload", handler)
  },
  getMemoryUsage: () => ipcRenderer.invoke("system:getMemory"),
  getStorageUsage: () => ipcRenderer.invoke("storage:getUsage"),
  clearCustomCache: () => ipcRenderer.invoke("storage:clearCustomCache"),
  setStorageThreshold: (thresholdMB) =>
    ipcRenderer.send("settings:setStorageThreshold", thresholdMB),
  onStorageWarning: (cb) => {
    const handler = (_e, info) => cb(info)
    ipcRenderer.on("storage:warning", handler)
    return () => ipcRenderer.removeListener("storage:warning", handler)
  },
  onDownloadComplete: (cb) => {
    const handler = (_e, info) => cb(info)
    ipcRenderer.on("storage:downloadComplete", handler)
    return () => ipcRenderer.removeListener("storage:downloadComplete", handler)
  },
  getLockStatus: () => ipcRenderer.invoke("totp:getStatus"),
  verifyTotp: (code) => ipcRenderer.invoke("totp:verify", code),
  onLockState: (cb) => {
    const handler = (_e, status) => cb(status)
    ipcRenderer.on("lock:status", handler)
    return () => ipcRenderer.removeListener("lock:status", handler)
  },
  reportNotification: (payload) =>
    ipcRenderer.send("notification:incoming", payload),
  onToastShow: (cb) => {
    const handler = (_e, data) => cb(data)
    ipcRenderer.on("toast:show", handler)
    return () => ipcRenderer.removeListener("toast:show", handler)
  },
  onToastHide: (cb) => {
    const handler = () => cb()
    ipcRenderer.on("toast:hide", handler)
    return () => ipcRenderer.removeListener("toast:hide", handler)
  },
  toastClick: (provider) => ipcRenderer.send("toast:click", provider),
  toastDismiss: () => ipcRenderer.send("toast:dismiss"),
  testNotification: (provider) =>
    ipcRenderer.send("notification:test", provider),
  reportActiveTab: (provider) => ipcRenderer.send("panel:activeTab", provider),
  setBubbleNotification: (enabled) =>
    ipcRenderer.send("settings:bubbleNotification", enabled),
  setBubbleShowMessagePreview: (enabled) =>
    ipcRenderer.send("settings:bubbleShowMessagePreview", enabled),
})
