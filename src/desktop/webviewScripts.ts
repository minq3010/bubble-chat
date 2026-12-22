const CORE_UNREAD_COMPUTE_CODE = `
  function computeUnread() {
    try {
      const host = (window.location && window.location.hostname ? window.location.hostname : "").toLowerCase();

      function isVisible(el) {
        if (!el || !el.isConnected) return false;
        if (el.offsetWidth === 0 && el.offsetHeight === 0) return false;
        if (typeof window.getComputedStyle !== "function") return true;
        const style = window.getComputedStyle(el);
        return style.display !== "none" && style.visibility !== "hidden" && style.opacity !== "0";
      }

      // 1. Specific detection for Zalo Web (chat.zalo.me, id.zalo.me)
      // Count strictly by number of distinct unread conversations (people who messaged), NOT total message count
      if (host.includes("zalo.me")) {
        const threadSelectors = [
          ".conv-action__unread-v2",
          "[class*=\\"conv-action__unread\\"]",
          "[data-id=\\"chat-unread-count\\"]",
          ".conv-item [class*=\\"unread\\"]",
          ".conv-item [class*=\\"badge\\"]",
          "[class*=\\"conv-item\\"] [class*=\\"unread\\"]",
          "[class*=\\"conv-item\\"] [class*=\\"badge\\"]",
          ".conv-item[class*=\\"unread\\"]",
          "[class*=\\"conv-item\\"][class*=\\"unread\\"]",
          "div[id^=\\"conv-item\\"] [class*=\\"badge\\"]",
          "div[data-id^=\\"div_ConversationList_Item\\"] [class*=\\"badge\\"]"
        ];

        const unreadConvSet = new Set();
        const convBadges = document.querySelectorAll(threadSelectors.join(", "));
        convBadges.forEach((el) => {
          if (!isVisible(el)) return;
          if (
            (el.matches && el.matches("[class*=\\"disable\\"]")) ||
            (el.closest && (el.closest("[class*=\\"disable\\"]") || el.closest("[class*=\\"mute\\"]")))
          ) return;

          const convContainer = el.closest("div[id^='conv-item'], div[data-id^='div_ConversationList_Item'], .conv-item, [class*='conv-item'], [role='listitem']") || el;
          unreadConvSet.add(convContainer);
        });

        if (unreadConvSet.size > 0) {
          return Math.min(unreadConvSet.size, 999);
        }

        // Fallback: Check if message tab in left sidebar has unread badge/dot (at least 1 conversation unread)
        const navTab = document.querySelector(
          "[data-translate-title=\\"STR_TAB_MESSAGE\\"], [data-translate-title=\\"STR_TAB_CHAT\\"], [data-id=\\"div_Main_LeftMenu_Chat\\"], #nav-tab-chat, .nav-tab-chat, div[icon=\\"chat-menu\\"], div[class*=\\"nav-tab\\"][class*=\\"chat\\"], div[class*=\\"nav-tab\\"][class*=\\"message\\"], div.nav__tabs__top--item[icon*=\\"chat\\"], .nav__tabs__top--item:first-child"
        );
        if (navTab) {
          const badge = navTab.querySelector(
            "[class*=\\"leftbar-unread-badge\\"], .z-noti-badge, [class*=\\"z-noti-badge\\"], [class*=\\"noti-badge\\"], .v2-badge, [class*=\\"v2-badge\\"], .tab-red-dot, .badge-dot, [class*=\\"red-dot\\"], .badge, [class*=\\"badge\\"]"
          );
          if (badge && isVisible(badge)) {
            return 1;
          }
        }

        const anyRedDot = document.querySelector(".tab-red-dot, [class*=\\"tab-red-dot\\"], .badge-dot");
        if (anyRedDot && isVisible(anyRedDot)) return 1;

        return 0;
      }

      // 2. Check title for other providers (Messenger, Telegram, WhatsApp, Discord)
      const title = document.title || "";
      const titleMatch =
        title.match(/^[\\(\\[]\\s*(\\d+)\\+?\\s*[\\)\\]]/) ||
        title.match(/[\\(\\[]\\s*(\\d+)\\+?\\s*[\\)\\]]\\s*(?:Messenger|Facebook|Đoạn chat|Chat)/i) ||
        title.match(/[\\(\\[](\\d+)\\+?[\\)\\]]/);

      if (titleMatch) {
        const parsed = parseInt(titleMatch[1], 10);
        if (Number.isFinite(parsed) && parsed > 0) {
          return Math.min(parsed, 999);
        }
      }

      // 3. Specific detection for Facebook / Messenger (messenger.com, facebook.com)
      if (host.includes("messenger.com") || host.includes("facebook.com")) {
        // Navigation Chats tab badge
        const chatNav = document.querySelector(
          "[aria-label*=\\"Chats\\" i], [aria-label*=\\"Đoạn chat\\" i], [role=\\"navigation\\"] [role=\\"tab\\"]"
        );
        if (chatNav) {
          const navLabel = (chatNav.getAttribute && chatNav.getAttribute("aria-label")) || "";
          const labelMatch = navLabel.match(/(\\d+)\\s*(?:unread|chưa đọc)/i);
          if (labelMatch) {
            const n = parseInt(labelMatch[1], 10);
            if (Number.isFinite(n) && n > 0) return Math.min(n, 999);
          }
          const badge = chatNav.querySelector(
            "[aria-hidden=\\"true\\"], [data-visualcompletion=\\"ignore-dynamic\\"], span"
          );
          if (badge && isVisible(badge)) {
            const t = (badge.textContent || "").trim();
            const n = parseInt(t.replace(/[^0-9]/g, ""), 10);
            if (Number.isFinite(n) && n > 0) return Math.min(n, 999);
          }
        }

        // Count unread conversation rows in thread list
        const unreadMarkers = document.querySelectorAll(
          "[aria-label*=\\"unread\\" i], [aria-label*=\\"chưa đọc\\" i], [aria-label*=\\"Mark as read\\" i], [aria-label*=\\"Đánh dấu là đã đọc\\" i]"
        );
        let markerCount = 0;
        unreadMarkers.forEach((m) => {
          if (!isVisible(m)) return;
          const label = ((m.getAttribute && m.getAttribute("aria-label")) || "").toLowerCase();
          if (label.includes("mark all as read") || label.includes("đánh dấu tất cả là đã đọc")) return;
          markerCount++;
        });
        if (markerCount > 0) return Math.min(markerCount, 999);

        // Blue dot markers in thread list
        const blueDots = document.querySelectorAll(
          "[role=\\"grid\\"] [role=\\"row\\"] [style*=\\"background-color: var(--accent)\\"], [role=\\"grid\\"] [role=\\"row\\"] span.x14yjl9h"
        );
        let visibleBlueDots = 0;
        blueDots.forEach((d) => {
          if (isVisible(d)) visibleBlueDots++;
        });
        if (visibleBlueDots > 0) return Math.min(visibleBlueDots, 999);
      }

      // 4. Generic fallback for custom tabs (Telegram, Slack, Discord, WhatsApp, etc.)
      const genericBadges = document.querySelectorAll(
        "[aria-label*=\\"unread\\" i], [aria-label*=\\"chưa đọc\\" i], [data-testid*=\\"unread\\" i]"
      );
      if (genericBadges.length > 0) {
        let count = 0;
        genericBadges.forEach((el) => {
          if (!isVisible(el)) return;
          const text = (el.textContent || "").trim();
          const num = parseInt(text.replace(/[^0-9]/g, ""), 10);
          count += (Number.isFinite(num) && num > 0) ? num : 1;
        });
        if (count > 0) return Math.min(count, 999);
      }

      return 0;
    } catch (e) {
      return 0;
    }
  }
`

export const UNREAD_PROBE = `(() => {
${CORE_UNREAD_COMPUTE_CODE}
  return computeUnread();
})()`

export const REALTIME_OBSERVER_SCRIPT = `(() => {
  if (window.__bubble_observer_installed__) return;
  window.__bubble_observer_installed__ = true;

${CORE_UNREAD_COMPUTE_CODE}

  let lastReported = -1;
  let lastSnippetSignature = "";

  function cleanBidi(text) {
    return String(text || "").replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, "").trim();
  }

  function isGenericLabel(str) {
    const s = cleanBidi(str).toLowerCase().trim();
    if (!s) return true;
    if (/[:\uFF1A]/.test(s)) return false;
    return (
      /^(?:zalo|messenger|facebook|đoạn chat|chat|tin nhắn mới|các tin nhắn mới|tin mới|tin nhắn chưa đọc|các tin nhắn chưa đọc|tin nhắn chưa xem|chưa đọc|new messages?|unread messages?|unseen messages?|unread)(?:[:\uFF1A\s–—\-·•|/()\[\]]*|\s*\d+\+?|\d+\s*)*$/i.test(s) ||
      /^(?:\(?\d+\+?\)?\s*)?(?:unread messages?|new messages?|unseen messages?|unread|tin nhắn chưa đọc|các tin nhắn chưa đọc|tin nhắn chưa xem|tin nhắn mới|các tin nhắn mới|tin mới|chưa đọc)$/i.test(s)
    );
  }

  function cleanNotificationText(text, title = "") {
    let s = cleanBidi(text);
    if (!s) return "";
    if (isGenericLabel(s)) return "";

    const prefixRegex =
      /^(?:(?:\(?\d+\+?\)?\s*)?(?:unread messages?|new messages?|unseen messages?|unread|tin nhắn chưa đọc|các tin nhắn chưa đọc|tin nhắn chưa xem|tin nhắn mới|các tin nhắn mới|tin mới|chưa đọc)(?:\s+(?:from|từ)\s+[^:\uFF1A–—\-·•\n]+)?(?:[:\uFF1A–—\-·•|/]+|\s+))/i;
    const suffixRegex =
      /[:\uFF1A\s–—\-·•|/()\[\]]*(?:\(?\d+\+?\)?\s*)?(?:unread messages?|new messages?|unseen messages?|unread|tin nhắn chưa đọc|các tin nhắn chưa đọc|tin nhắn chưa xem|tin nhắn mới|các tin nhắn mới|tin mới|chưa đọc)$/i;
    const bracketedRegex =
      /(?:^|\s)[\(\[\{](?:\(?\d+\+?\)?\s*)?(?:unread messages?|new messages?|unseen messages?|unread|tin nhắn chưa đọc|các tin nhắn chưa đọc|tin nhắn chưa xem|tin nhắn mới|các tin nhắn mới|chưa đọc)[\)\]\}][:\uFF1A\s–—\-·•]*/gi;

    for (let i = 0; i < 5; i++) {
      const before = s;
      s = s.replace(bracketedRegex, " ").trim();
      s = s.replace(prefixRegex, "").trim();
      s = s.replace(suffixRegex, "").trim();

      if (title) {
        const cleanT = cleanBidi(title).toLowerCase();
        if (cleanT && !isGenericLabel(cleanT)) {
          const sLower = s.toLowerCase();
          if (sLower.startsWith(cleanT)) {
            const rest = s.slice(cleanT.length);
            if (/^[:\uFF1A\s–—\-·•|/]+/.test(rest)) {
              s = rest.replace(/^[:\uFF1A\s–—\-·•|/]+/, "").trim();
            }
          }
        }
      }
      if (s === before) break;
    }
    if (isGenericLabel(s)) return "";
    return s;
  }

  function resolveNotificationTitleAndBody(rawTitle, rawBody, fallbackProvider = "Messenger") {
    let title = cleanNotificationText(rawTitle || "");
    let body = cleanNotificationText(rawBody || "", title);

    if (!title || isGenericLabel(title)) {
      const sepMatch = body.match(/^([^:\uFF1A–—\-·•\n]{1,40})[:\uFF1A–—\-·•]\s*(.+)$/);
      if (sepMatch && !isGenericLabel(sepMatch[1])) {
        title = cleanNotificationText(sepMatch[1]);
        body = cleanNotificationText(sepMatch[2], title);
      } else {
        title = "";
      }
    }

    if (!body && title) {
      const sepMatch = title.match(/^([^:\uFF1A–—\-·•\n]{1,40})[:\uFF1A–—\-·•]\s*(.+)$/);
      if (sepMatch && !isGenericLabel(sepMatch[1])) {
        title = cleanNotificationText(sepMatch[1]);
        body = cleanNotificationText(sepMatch[2], title);
      }
    }

    if (isGenericLabel(title)) title = "";
    if (isGenericLabel(body)) body = "";

    return {
      title: title || fallbackProvider,
      body: body,
    };
  }

  function extractAndSendLatestSnippet(silent = false) {
    try {
      const host = (window.location.hostname || "").toLowerCase();
      let payload = null;

      if (host.includes("zalo")) {
        const convNodes = Array.from(document.querySelectorAll(
          "div[id^='conv-item'], div[data-id^='div_ConversationList_Item'], .conv-item, [class*='conv-item'], [data-id*='ConvItem']"
        ));
        const unreadSelector = ".conv-action__unread-v2, [class*='conv-action__unread'], [data-id*='unread'], [class*='unread'], [class*='badge'], [class*='red-dot'], [class*='dot'], .v2-badge, .z-noti-badge, .badge, [data-id*='badge']";
        let target = convNodes.find(el => (el.matches && el.matches(unreadSelector)) || el.querySelector(unreadSelector));
        if (!target && convNodes.length > 0) target = convNodes[0];
        if (target) {
          const imgEl = target.querySelector("img");
          const icon = (imgEl && imgEl.src && imgEl.src.startsWith("http")) ? imgEl.src : "";

          let title = "";
          let body = "";

          const nameEl = target.querySelector(
            ".conv-item-title__name, [class*='title__name'], [class*='conv-item-title'], .conv-item-title, [class*='title'], [class*='name']"
          );
          if (nameEl) {
            title = cleanNotificationText(nameEl.textContent || nameEl.getAttribute("aria-label") || nameEl.getAttribute("title") || "");
          }

          const msgEl = target.querySelector(
            ".conv-message, .conv-message__text, [class*='conv-message'], [class*='conv-item__message'], [class*='last-message'], [class*='snippet'], [class*='preview'], [class*='msg-info']"
          );
          if (msgEl) {
            body = cleanBidi(msgEl.textContent || msgEl.getAttribute("aria-label") || msgEl.getAttribute("title") || "");
          }

          // If body or title missing, gather all distinct visible text nodes
          if (!body || !title) {
            const spans = Array.from(target.querySelectorAll("span, p, div"))
              .map(el => (el.children.length === 0 ? cleanBidi(el.textContent) : ""))
              .filter(t => t.length > 0 && !/^(\\d+:\\d+|\\d+\\s*(phút|giờ|ngày|m|h|d|min|hr|day|days)|vừa xong|just now|\\d+\\+?)$/i.test(t));
            const unique = [];
            for (const s of spans) {
              if (!unique.includes(s)) unique.push(s);
            }
            if (!title && unique.length > 0) title = cleanNotificationText(unique[0]);
            const bodyCandidates = title ? unique.filter(t => t !== title) : unique.slice(1);
            if (!body && bodyCandidates.length > 0) body = bodyCandidates.join(" ").trim();
          }

          const res = resolveNotificationTitleAndBody(title, body, "Zalo");
          title = res.title;
          body = res.body;

          if (title || body) {
            payload = {
              title: title || "Zalo",
              body: body || "",
              icon: icon
            };
          }
        }
      } else if (host.includes("messenger") || host.includes("facebook")) {
        const rows = Array.from(document.querySelectorAll(
          "[role='grid'] [role='row'], [role='listitem'], div[data-testid='mwthreadlist-item'], [aria-label*='Chats'] [role='row']"
        ));
        let unreadRow = rows.find(r => r.querySelector("[aria-label*='chưa đọc'], [aria-label*='unread'], [aria-label*='Unread']"));
        if (!unreadRow && rows.length > 0) unreadRow = rows[0];
        if (unreadRow) {
          const imgEl = unreadRow.querySelector("img");
          const icon = (imgEl && imgEl.src && imgEl.src.startsWith("http")) ? imgEl.src : "";

          const spans = Array.from(unreadRow.querySelectorAll("span[dir='auto'], span"))
            .map(s => cleanNotificationText(s.textContent))
            .filter(t => t.length > 0 && !isGenericLabel(t) && !/^(\d+:\d+|\d+\s*(phút|giờ|ngày|m|h|d|min|hr|day|days)|vừa xong|just now|·)$/i.test(t));

          const unique = [];
          for (const s of spans) {
            if (!unique.includes(s) && !unique.some(u => u.length > s.length && u.includes(s))) {
              unique.push(s);
            }
          }

          let rawTitle = "";
          let rawBody = "";
          if (unique.length === 1) {
            if (unique[0].length > 20 || /[\.\,\?\!\;]/.test(unique[0]) || unique[0].includes(" ")) {
              rawBody = unique[0];
              rawTitle = "Messenger";
            } else {
              rawTitle = unique[0];
            }
          } else if (unique.length > 1) {
            rawTitle = unique[0];
            rawBody = unique.slice(1).join(" ").trim();
          }

          const res = resolveNotificationTitleAndBody(rawTitle, rawBody, "Messenger");
          let title = res.title;
          let body = res.body;

          if (title || body) {
            payload = {
              title: title || "Messenger",
              body: body || "",
              icon: icon
            };
          }
        }
      }

      // Title fallback if conv list hasn't painted or had no body
      if (!payload || !payload.body) {
        const docTitle = document.title || "";
        const m = docTitle.match(/^[\(\[]\s*\d+\+?\s*[\)\]]\s*(.*?)$/);
        if (m && m[1]) {
          const clean = m[1].replace(/[-–—|•]\s*(?:Zalo|Messenger|Facebook).*$/i, "").trim();
          let titleCand = "";
          let bodyCand = "";
          if (clean.includes(": ")) {
            const parts = clean.split(/:\s+/);
            titleCand = parts[0].trim();
            bodyCand = parts.slice(1).join(": ").trim();
          } else {
            titleCand = clean;
          }
          const hostProvider = host.includes("zalo") ? "Zalo" : "Messenger";
          const res = resolveNotificationTitleAndBody(titleCand, bodyCand, hostProvider);
          if (res.body || res.title) {
            payload = {
              title: res.title || (payload && payload.title) || hostProvider,
              body: res.body || (payload && payload.body) || "",
              icon: (payload && payload.icon) || "",
            };
          }
        }
      }

      if (payload && (payload.title || payload.body)) {
        const sig = (payload.title || "") + "::" + (payload.body || "");
        if (silent) {
          lastSnippetSignature = sig;
          return;
        }
        if (sig !== lastSnippetSignature) {
          lastSnippetSignature = sig;
          console.log("__BUBBLE_NOTIFICATION_DATA__:" + JSON.stringify(payload));
        }
      }
    } catch {}
  }

  window.__bubble_extract_and_send = extractAndSendLatestSnippet;

  function report() {
    const count = computeUnread();
    if (count !== lastReported) {
      if (count > lastReported && count > 0) {
        setTimeout(extractAndSendLatestSnippet, 150);
        setTimeout(extractAndSendLatestSnippet, 600);
      }
      lastReported = count;
      console.log("__BUBBLE_UNREAD__:" + count);
    }
  }

  // 1. Hook audio playback: chime sounds accompany incoming messages on Zalo and Messenger
  try {
    const origAudioPlay = HTMLAudioElement.prototype.play;
    HTMLAudioElement.prototype.play = function() {
      try {
        const dur = this.duration;
        if (!dur || dur < 5) {
          setTimeout(extractAndSendLatestSnippet, 150);
          setTimeout(report, 250);
        }
      } catch {}
      return origAudioPlay.apply(this, arguments);
    };
  } catch {}

  // 2. Watch for title changes with MutationObserver (zero idle wakeups)
  try {
    let titleObserver = null;
    let observedTitleEl = null;
    let lastObservedTitle = document.title || "";
    function onTitleChange() {
      if (document.title !== lastObservedTitle) {
        lastObservedTitle = document.title;
        report();
        if (/^[\\(\\[]\\s*\\d+\\+?\\s*[\\)\\]]/.test(lastObservedTitle)) {
          setTimeout(extractAndSendLatestSnippet, 150);
        }
      }
    }
    function attachTitleObserver() {
      const titleEl = document.querySelector("title");
      if (!titleEl || titleEl === observedTitleEl) return;
      if (titleObserver) titleObserver.disconnect();
      observedTitleEl = titleEl;
      titleObserver = new MutationObserver(onTitleChange);
      titleObserver.observe(titleEl, { childList: true, characterData: true, subtree: true });
    }
    attachTitleObserver();
    if (document.head) {
      const headObserver = new MutationObserver(attachTitleObserver);
      headObserver.observe(document.head, { childList: true });
    }
  } catch {}

  // 3. Debounced DOM observer on body to detect chat updates
  try {
    let mutDebounce = null;
    const isZalo = (window.location.hostname || "").toLowerCase().includes("zalo");
    const domObserver = new MutationObserver(() => {
      if (mutDebounce) return;
      mutDebounce = setTimeout(() => {
        mutDebounce = null;
        report();
        if (isZalo) {
          extractAndSendLatestSnippet();
        }
      }, 750);
    });
    domObserver.observe(document.body || document.documentElement, {
      childList: true,
      subtree: true,
    });
  } catch {}

  // Prime the current row so existing unread messages do not look new.
  setTimeout(() => extractAndSendLatestSnippet(true), 800);

  // Zalo can update a background conversation without changing its badge/title.
  if ((window.location.hostname || "").toLowerCase().includes("zalo")) {
    setInterval(() => {
      report();
      extractAndSendLatestSnippet();
    }, 5000);
  }

  try {
    function parseNotificationPayload(title, options) {
      const host = (window.location.hostname || "").toLowerCase();
      const defaultProvider = host.includes("zalo") ? "Zalo" : (host.includes("messenger") || host.includes("facebook") ? "Messenger" : "Tin nhắn mới");
      const res = resolveNotificationTitleAndBody(title || "", (options && options.body) || "", defaultProvider);
      return {
        title: res.title || defaultProvider,
        body: res.body || "",
        icon: (options && options.icon) ? String(options.icon) : "",
      };
    }

    function FakeNotification(title, options) {
      try {
        const payload = parseNotificationPayload(title, options);
        console.log("__BUBBLE_NOTIFICATION_DATA__:" + JSON.stringify(payload));
      } catch {}
      console.log("__BUBBLE_NOTIF__:" + (title || ""));
      setTimeout(report, 250);
      setTimeout(report, 1000);

      this.title = String(title || "");
      this.body = options && options.body ? String(options.body) : "";
      this.icon = options && options.icon ? String(options.icon) : "";
      this.tag = options && options.tag ? String(options.tag) : "";
      this.data = (options && options.data) || null;
      this.onclick = null;
      this.onshow = null;
      this.onerror = null;
      this.onclose = null;

      setTimeout(() => {
        if (typeof this.onshow === "function") {
          try {
            this.onshow(new Event("show"));
          } catch {}
        }
        try {
          this.dispatchEvent(new Event("show"));
        } catch {}
      }, 20);

      return this;
    }

    try {
      FakeNotification.prototype = Object.create(EventTarget.prototype);
      FakeNotification.prototype.constructor = FakeNotification;
    } catch {
      FakeNotification.prototype = {};
    }

    FakeNotification.prototype.close = function() {
      if (typeof this.onclose === "function") {
        try {
          this.onclose(new Event("close"));
        } catch {}
      }
      try {
        this.dispatchEvent(new Event("close"));
      } catch {}
    };

    FakeNotification.prototype.addEventListener =
      FakeNotification.prototype.addEventListener || function() {};
    FakeNotification.prototype.removeEventListener =
      FakeNotification.prototype.removeEventListener || function() {};
    FakeNotification.prototype.dispatchEvent =
      FakeNotification.prototype.dispatchEvent ||
      function() {
        return true;
      };

    try {
      Object.defineProperty(FakeNotification, "permission", {
        get: () => "granted",
        set: () => {},
        configurable: true,
      });
    } catch {
      FakeNotification.permission = "granted";
    }

    FakeNotification.requestPermission = function(cb) {
      if (typeof cb === "function") {
        try {
          cb("granted");
        } catch {}
      }
      return Promise.resolve("granted");
    };

    FakeNotification.maxActions = 2;

    window.Notification = FakeNotification;

    if (navigator.permissions && navigator.permissions.query) {
      const origQuery = navigator.permissions.query;
      navigator.permissions.query = function(desc) {
        if (desc && desc.name === "notifications") {
          return Promise.resolve({ state: "granted", onchange: null });
        }
        return origQuery.apply(this, arguments);
      };
    }

    if (
      window.ServiceWorkerRegistration &&
      window.ServiceWorkerRegistration.prototype
    ) {
      window.ServiceWorkerRegistration.prototype.showNotification = function(
        title,
        options,
      ) {
        try {
          const payload = parseNotificationPayload(title, options);
          console.log("__BUBBLE_NOTIFICATION_DATA__:" + JSON.stringify(payload));
        } catch {}
        setTimeout(report, 250);
        return Promise.resolve();
      };
    }
  } catch {}

})()`

export const MOUSE_NAV_SCRIPT = `(() => {
  if (window.__bubbleMouseNavInstalled) return;
  window.__bubbleMouseNavInstalled = true;
  const handleSideButton = (event) => {
    if (event.button === 3) {
      event.preventDefault();
      window.history.back();
    } else if (event.button === 4) {
      event.preventDefault();
      window.history.forward();
    }
  };
  window.addEventListener("mouseup", handleSideButton, true);
})()`

export const AD_BLOCK_CSS = `
#masthead-ad,
ytd-banner-promo-renderer,
ytd-ad-slot-renderer,
ytd-in-feed-ad-layout-renderer,
ytd-display-ad-renderer,
ytd-promoted-sparkles-web-renderer,
ytd-promoted-video-renderer,
ytd-player-legacy-desktop-watch-ads-renderer,
#player-ads,
ytd-action-companion-ad-renderer,
ytd-ad-inline-playback-meta-block,
tp-yt-paper-dialog:has(#feedback.ytd-enforcement-message-view-model),
ytd-enforcement-message-view-model,
.ytp-ad-overlay-container,
.ytp-ad-message-container,
.ytp-ad-overlay-slot,
.ytp-ad-button-icon,
#panels:has(ytd-ads-engagement-panel-content-renderer),
ytd-engagement-panel-section-list-renderer[target-id='engagement-panel-ads'],
ytd-rich-item-renderer:has(ytd-ad-slot-renderer),
[data-testid="banner-ad"],
[data-testid="in-app-banner"],
[aria-label="Sponsored"],
.upgrade-button {
  display: none !important;
}
`
