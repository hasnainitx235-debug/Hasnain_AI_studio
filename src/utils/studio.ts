import type { SavedItem, StudioPreferences, TranslationDirection } from "../types";

const HISTORY_KEY = "hasnain_ai_studio_history_v1";
const PREFS_KEY = "hasnain_ai_studio_prefs_v1";

export const DEFAULT_PREFS: StudioPreferences = {
  defaultLanguage: "English",
  defaultAudience: "Both",
  displayName: "Creator",
};

export function mapLegacyDirection(direction?: TranslationDirection): {
  fromLanguage: string;
  toLanguage: string;
} {
  switch (direction) {
    case "en-to-ur":
      return { fromLanguage: "English", toLanguage: "Urdu" };
    case "roman-ur-to-en":
      return { fromLanguage: "Roman Urdu", toLanguage: "English" };
    case "en-to-roman-ur":
      return { fromLanguage: "English", toLanguage: "Roman Urdu" };
    case "ur-to-en":
    default:
      return { fromLanguage: "Urdu", toLanguage: "English" };
  }
}

export function loadHistory(): SavedItem[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveHistory(items: SavedItem[]): void {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadPreferences(): StudioPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw);
    return {
      defaultLanguage: parsed.defaultLanguage || DEFAULT_PREFS.defaultLanguage,
      defaultAudience: parsed.defaultAudience || DEFAULT_PREFS.defaultAudience,
      displayName: typeof parsed.displayName === "string" && parsed.displayName.trim()
        ? parsed.displayName.trim()
        : DEFAULT_PREFS.displayName,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function savePreferences(prefs: StudioPreferences): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

export function hasUrduScript(text: string): boolean {
  return /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/.test(text);
}

export function hasRtlScript(text: string): boolean {
  return /[\u0590-\u05FF\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/.test(text);
}

export function formatRelativeDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Just now";
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export function makeItemTitle(prompt: string, fallback: string): string {
  const single = prompt.replace(/\s+/g, " ").trim();
  if (!single) return fallback;
  return single.length > 56 ? `${single.slice(0, 56).trim()}…` : single;
}

export function downloadTextFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadJsonFile(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export async function streamSSE(
  endpoint: string,
  payload: Record<string, unknown>,
  onDelta: (chunk: string) => void,
  signal?: AbortSignal
): Promise<string> {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal,
  });

  if (!res.ok) {
    let errMsg = "Request failed. Please try again.";
    try {
      const json = await res.json();
      if (json?.error) errMsg = json.error;
    } catch {
      // Keep default error
    }
    throw new Error(errMsg);
  }

  const reader = res.body?.getReader();
  if (!reader) {
    throw new Error("Streaming response is unavailable.");
  }

  const decoder = new TextDecoder("utf-8");
  let buffer = "";
  let accumulated = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split("\n\n");
    buffer = lines.pop() ?? "";

    for (const block of lines) {
      const trimmed = block.trim();
      if (!trimmed.startsWith("data:")) continue;
      const rawJson = trimmed.slice(5).trim();
      if (!rawJson) continue;
      const evt = JSON.parse(rawJson);
      if (evt.type === "delta" && typeof evt.text === "string") {
        accumulated += evt.text;
        onDelta(evt.text);
      } else if (evt.type === "error") {
        throw new Error(evt.error || "An error occurred during generation.");
      } else if (evt.type === "done" && typeof evt.text === "string" && !accumulated) {
        accumulated = evt.text;
      }
    }
  }

  return accumulated;
}

export function createId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `item_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}
