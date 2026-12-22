export type AppCategory =
  | "entertainment"
  | "ai_productivity"
  | "chat_social"
  | "dev_tools"

export type AppCatalogItem = {
  id: string
  name: string
  url: string
  color: string
  category: AppCategory
  keywords: string[]
}

export function getHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./i, "")
  } catch {
    return url
  }
}

export type SelectedAppTab = {
  name: string
  url: string
  color?: string
}

const RECENT_APPS_STORAGE_KEY = "bubble.recentApps"
const MAX_RECENT_APPS = 6

export const APP_CATEGORY_ORDER: AppCategory[] = [
  "entertainment",
  "ai_productivity",
  "chat_social",
  "dev_tools",
]

export const APP_CATALOG: AppCatalogItem[] = [
  // Entertainment
  {
    id: "youtube",
    name: "YouTube",
    url: "https://www.youtube.com",
    color: "#FF0000",
    category: "entertainment",
    keywords: ["yt", "video", "nhac", "music", "phim"],
  },
  {
    id: "spotify",
    name: "Spotify",
    url: "https://open.spotify.com",
    color: "#1DB954",
    category: "entertainment",
    keywords: ["nhac", "music", "audio", "podcast", "nghe nhac"],
  },
  {
    id: "tiktok",
    name: "TikTok",
    url: "https://www.tiktok.com",
    color: "#FE2C55",
    category: "entertainment",
    keywords: ["tt", "short", "video"],
  },
  {
    id: "soundcloud",
    name: "SoundCloud",
    url: "https://soundcloud.com",
    color: "#FF5500",
    category: "entertainment",
    keywords: ["sc", "nhac", "music", "audio"],
  },
  {
    id: "netflix",
    name: "Netflix",
    url: "https://www.netflix.com",
    color: "#E50914",
    category: "entertainment",
    keywords: ["phim", "movie", "series"],
  },
  {
    id: "twitch",
    name: "Twitch",
    url: "https://www.twitch.tv",
    color: "#9146FF",
    category: "entertainment",
    keywords: ["stream", "live", "game"],
  },
  {
    id: "youtube-music",
    name: "YouTube Music",
    url: "https://music.youtube.com",
    color: "#FF0033",
    category: "entertainment",
    keywords: ["ytm", "nhac", "music"],
  },
  {
    id: "apple-music",
    name: "Apple Music",
    url: "https://music.apple.com",
    color: "#FA243C",
    category: "entertainment",
    keywords: ["am", "nhac", "music"],
  },
  {
    id: "zing-mp3",
    name: "Zing MP3",
    url: "https://zingmp3.vn",
    color: "#8D22C3",
    category: "entertainment",
    keywords: ["zing", "nhac", "mp3", "music"],
  },
  {
    id: "nct",
    name: "NhacCuaTui",
    url: "https://www.nhaccuatui.com",
    color: "#2DAAED",
    category: "entertainment",
    keywords: ["nct", "nhac", "music"],
  },

  // AI & Productivity
  {
    id: "chatgpt",
    name: "ChatGPT",
    url: "https://chatgpt.com",
    color: "#10A37F",
    category: "ai_productivity",
    keywords: ["gpt", "openai", "ai", "tro ly"],
  },
  {
    id: "claude",
    name: "Claude",
    url: "https://claude.ai",
    color: "#D97757",
    category: "ai_productivity",
    keywords: ["anthropic", "ai", "chat"],
  },
  {
    id: "gemini",
    name: "Gemini",
    url: "https://gemini.google.com",
    color: "#4285F4",
    category: "ai_productivity",
    keywords: ["google", "bard", "ai"],
  },
  {
    id: "perplexity",
    name: "Perplexity",
    url: "https://www.perplexity.ai",
    color: "#20808D",
    category: "ai_productivity",
    keywords: ["ai", "search", "tim kiem"],
  },
  {
    id: "notion",
    name: "Notion",
    url: "https://www.notion.so",
    color: "#37352F",
    category: "ai_productivity",
    keywords: ["note", "ghi chu", "docs", "wiki"],
  },
  {
    id: "gmail",
    name: "Gmail",
    url: "https://mail.google.com",
    color: "#EA4335",
    category: "ai_productivity",
    keywords: ["mail", "email", "google", "thu"],
  },
  {
    id: "outlook",
    name: "Outlook",
    url: "https://outlook.live.com",
    color: "#0078D4",
    category: "ai_productivity",
    keywords: ["mail", "email", "microsoft"],
  },
  {
    id: "google-calendar",
    name: "Google Calendar",
    url: "https://calendar.google.com",
    color: "#1A73E8",
    category: "ai_productivity",
    keywords: ["lich", "calendar", "schedule", "google"],
  },
  {
    id: "google-drive",
    name: "Google Drive",
    url: "https://drive.google.com",
    color: "#0F9D58",
    category: "ai_productivity",
    keywords: ["drive", "file", "cloud", "google"],
  },
  {
    id: "google-docs",
    name: "Google Docs",
    url: "https://docs.google.com",
    color: "#4285F4",
    category: "ai_productivity",
    keywords: ["docs", "word", "van ban", "google"],
  },
  {
    id: "google-sheets",
    name: "Google Sheets",
    url: "https://sheets.google.com",
    color: "#0F9D58",
    category: "ai_productivity",
    keywords: ["excel", "sheet", "bang tinh", "google"],
  },
  {
    id: "google-translate",
    name: "Google Translate",
    url: "https://translate.google.com",
    color: "#4285F4",
    category: "ai_productivity",
    keywords: ["dich", "translate", "ngon ngu", "google"],
  },
  {
    id: "google-maps",
    name: "Google Maps",
    url: "https://maps.google.com",
    color: "#34A853",
    category: "ai_productivity",
    keywords: ["ban do", "map", "duong", "google"],
  },
  {
    id: "google-keep",
    name: "Google Keep",
    url: "https://keep.google.com",
    color: "#FBBC04",
    category: "ai_productivity",
    keywords: ["note", "ghi chu", "keep"],
  },
  {
    id: "trello",
    name: "Trello",
    url: "https://trello.com",
    color: "#0079BF",
    category: "ai_productivity",
    keywords: ["kanban", "task", "cong viec"],
  },
  {
    id: "todoist",
    name: "Todoist",
    url: "https://app.todoist.com",
    color: "#E44332",
    category: "ai_productivity",
    keywords: ["todo", "task", "nhac viec"],
  },
  {
    id: "figma",
    name: "Figma",
    url: "https://www.figma.com",
    color: "#F24E1E",
    category: "ai_productivity",
    keywords: ["design", "ui", "ux", "thiet ke"],
  },
  {
    id: "canva",
    name: "Canva",
    url: "https://www.canva.com",
    color: "#00C4CC",
    category: "ai_productivity",
    keywords: ["design", "anh", "thiet ke", "slide"],
  },
  {
    id: "deepl",
    name: "DeepL",
    url: "https://www.deepl.com/translator",
    color: "#0F2B46",
    category: "ai_productivity",
    keywords: ["dich", "translate"],
  },

  // Chat & Social
  {
    id: "telegram",
    name: "Telegram",
    url: "https://web.telegram.org/a/",
    color: "#229ED9",
    category: "chat_social",
    keywords: ["tg", "tele", "chat", "nhan tin"],
  },
  {
    id: "whatsapp",
    name: "WhatsApp",
    url: "https://web.whatsapp.com",
    color: "#25D366",
    category: "chat_social",
    keywords: ["wa", "chat", "nhan tin"],
  },
  {
    id: "discord",
    name: "Discord",
    url: "https://discord.com/app",
    color: "#5865F2",
    category: "chat_social",
    keywords: ["dc", "voice", "game", "chat"],
  },
  {
    id: "slack",
    name: "Slack",
    url: "https://app.slack.com/client",
    color: "#E01E5A",
    category: "chat_social",
    keywords: ["work", "team", "chat"],
  },
  {
    id: "facebook",
    name: "Facebook",
    url: "https://www.facebook.com",
    color: "#1877F2",
    category: "chat_social",
    keywords: ["fb", "social", "mang xa hoi"],
  },
  {
    id: "instagram",
    name: "Instagram",
    url: "https://www.instagram.com",
    color: "#E1306C",
    category: "chat_social",
    keywords: ["ig", "insta", "anh", "reels"],
  },
  {
    id: "threads",
    name: "Threads",
    url: "https://www.threads.net",
    color: "#111111",
    category: "chat_social",
    keywords: ["meta", "social", "post"],
  },
  {
    id: "x",
    name: "X (Twitter)",
    url: "https://x.com",
    color: "#1D9BF0",
    category: "chat_social",
    keywords: ["twitter", "tweet", "news"],
  },
  {
    id: "reddit",
    name: "Reddit",
    url: "https://www.reddit.com",
    color: "#FF4500",
    category: "chat_social",
    keywords: ["forum", "cong dong"],
  },
  {
    id: "linkedin",
    name: "LinkedIn",
    url: "https://www.linkedin.com",
    color: "#0A66C2",
    category: "chat_social",
    keywords: ["job", "viec lam", "career"],
  },
  {
    id: "pinterest",
    name: "Pinterest",
    url: "https://www.pinterest.com",
    color: "#E60023",
    category: "chat_social",
    keywords: ["anh", "idea", "image"],
  },
  {
    id: "microsoft-teams",
    name: "Microsoft Teams",
    url: "https://teams.microsoft.com",
    color: "#6264A7",
    category: "chat_social",
    keywords: ["teams", "meeting", "hop"],
  },

  // Dev & Tools
  {
    id: "github",
    name: "GitHub",
    url: "https://github.com",
    color: "#24292F",
    category: "dev_tools",
    keywords: ["gh", "git", "code", "repo"],
  },
  {
    id: "gitlab",
    name: "GitLab",
    url: "https://gitlab.com",
    color: "#FC6D26",
    category: "dev_tools",
    keywords: ["git", "code", "ci"],
  },
  {
    id: "stackoverflow",
    name: "Stack Overflow",
    url: "https://stackoverflow.com",
    color: "#F48024",
    category: "dev_tools",
    keywords: ["so", "code", "bug", "hoi dap"],
  },
  {
    id: "linear",
    name: "Linear",
    url: "https://linear.app",
    color: "#5E6AD2",
    category: "dev_tools",
    keywords: ["issue", "task", "sprint"],
  },
  {
    id: "jira",
    name: "Jira",
    url: "https://www.atlassian.com/software/jira",
    color: "#0052CC",
    category: "dev_tools",
    keywords: ["task", "issue", "atlassian"],
  },
  {
    id: "vercel",
    name: "Vercel",
    url: "https://vercel.com/dashboard",
    color: "#111111",
    category: "dev_tools",
    keywords: ["deploy", "hosting", "web"],
  },
  {
    id: "excalidraw",
    name: "Excalidraw",
    url: "https://excalidraw.com",
    color: "#6965DB",
    category: "dev_tools",
    keywords: ["draw", "ve", "diagram", "so do"],
  },
  {
    id: "wikipedia",
    name: "Wikipedia",
    url: "https://vi.wikipedia.org",
    color: "#636466",
    category: "dev_tools",
    keywords: ["wiki", "tra cuu", "kien thuc"],
  },
  {
    id: "speedtest",
    name: "Speedtest",
    url: "https://www.speedtest.net",
    color: "#141526",
    category: "dev_tools",
    keywords: ["mang", "wifi", "toc do", "internet"],
  },
  {
    id: "google-news",
    name: "Google News",
    url: "https://news.google.com",
    color: "#1A73E8",
    category: "dev_tools",
    keywords: ["tin tuc", "bao", "news"],
  },
]

export function normalizeSearchText(text: string): string {
  return String(text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .trim()
}

export function searchAppCatalog(query: string): AppCatalogItem[] {
  const normalized = normalizeSearchText(query)
  if (!normalized) return APP_CATALOG

  const scored: { item: AppCatalogItem; score: number }[] = []

  for (const item of APP_CATALOG) {
    const nameNorm = normalizeSearchText(item.name)
    const domainNorm = normalizeSearchText(getHostname(item.url))
    const keywordsNorm = item.keywords.map(normalizeSearchText)

    let score = 0
    if (nameNorm === normalized) {
      score = 100
    } else if (nameNorm.startsWith(normalized)) {
      score = 80
    } else if (nameNorm.includes(normalized)) {
      score = 60
    } else if (keywordsNorm.some((kw) => kw === normalized)) {
      score = 55
    } else if (keywordsNorm.some((kw) => kw.startsWith(normalized))) {
      score = 45
    } else if (domainNorm.includes(normalized)) {
      score = 35
    } else if (keywordsNorm.some((kw) => kw.includes(normalized))) {
      score = 25
    }

    if (score > 0) {
      scored.push({ item, score })
    }
  }

  return scored
    .sort((a, b) => b.score - a.score || a.item.name.localeCompare(b.item.name))
    .map((entry) => entry.item)
}

export function resolveDirectUrl(query: string): SelectedAppTab | null {
  const raw = query.trim()
  if (!raw || /\s/.test(raw)) return null

  const hasProtocol = /^https?:\/\//i.test(raw)
  const isLocalhost = /^localhost(:\d+)?(\/.*)?$/i.test(raw)
  const isDomain = /^[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?(\/.*)?$/i.test(raw)

  if (!hasProtocol && !isLocalhost && !isDomain) return null

  const fullUrl = hasProtocol
    ? raw
    : isLocalhost
      ? `http://${raw}`
      : `https://${raw}`

  try {
    const parsed = new URL(fullUrl)
    const hostName = parsed.hostname.replace(/^www\./i, "")
    return {
      name: hostName.slice(0, 20),
      url: parsed.toString(),
      color: "#6366F1",
    }
  } catch {
    return null
  }
}

export function buildGoogleSearchTab(query: string): SelectedAppTab {
  const trimmed = query.trim()
  const label = trimmed.length > 16 ? `${trimmed.slice(0, 15)}...` : trimmed
  return {
    name: label || "Google",
    url: `https://www.google.com/search?q=${encodeURIComponent(trimmed)}`,
    color: "#4285F4",
  }
}

export function loadRecentApps(): SelectedAppTab[] {
  try {
    const raw = localStorage.getItem(RECENT_APPS_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter(
        (item) =>
          item &&
          typeof item.name === "string" &&
          typeof item.url === "string",
      )
      .slice(0, MAX_RECENT_APPS)
  } catch {
    return []
  }
}

export function saveRecentApp(tab: SelectedAppTab): SelectedAppTab[] {
  const current = loadRecentApps().filter((item) => item.url !== tab.url)
  const next = [tab, ...current].slice(0, MAX_RECENT_APPS)
  try {
    localStorage.setItem(RECENT_APPS_STORAGE_KEY, JSON.stringify(next))
  } catch {}
  return next
}
