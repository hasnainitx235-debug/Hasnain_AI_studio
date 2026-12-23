import { useMemo, useState } from "react";
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Languages,
  Layers,
  Search,
  Settings2,
  Star,
  Trash2,
  X,
} from "lucide-react";
import type {
  AudienceOption,
  LanguageOption,
  SavedItem,
  StudioPreferences,
  ToolKind,
  ViewId,
} from "../types";
import {
  copyToClipboard,
  downloadJsonFile,
  downloadTextFile,
  formatRelativeDate,
  hasUrduScript,
} from "../utils/studio";

interface DashboardViewProps {
  items: SavedItem[];
  prefs: StudioPreferences;
  onUpdatePrefs: (prefs: StudioPreferences) => void;
  onNavigate: (view: ViewId) => void;
  onOpenItem: (item: SavedItem) => void;
  onToggleFavorite: (id: string) => void;
  onDeleteItem: (id: string) => void;
  onClearAll: () => void;
}

type FilterMode = "all" | ToolKind | "favorites";
type SortMode = "newest" | "oldest" | "words";

export function DashboardView({
  items,
  prefs,
  onUpdatePrefs,
  onNavigate,
  onOpenItem,
  onToggleFavorite,
  onDeleteItem,
  onClearAll,
}: DashboardViewProps) {
  const [filter, setFilter] = useState<FilterMode>("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortMode>("newest");
  const [previewItem, setPreviewItem] = useState<SavedItem | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showPrefs, setShowPrefs] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const stats = useMemo(() => {
    const totalWords = items.reduce((acc, item) => acc + (item.wordCount || 0), 0);
    const translations = items.filter((item) => item.kind === "translator").length;
    const favorites = items.filter((item) => item.favorite).length;
    return { total: items.length, totalWords, translations, favorites };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = items.filter((item) => {
      if (filter === "favorites" && !item.favorite) return false;
      if (filter !== "all" && filter !== "favorites" && item.kind !== filter) return false;
      if (q) {
        const hay = `${item.title} ${item.prompt} ${item.output} ${item.meta.mode || ""} ${item.meta.format || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sort === "oldest") return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      if (sort === "words") return b.wordCount - a.wordCount;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [items, filter, search, sort]);

  async function handleCopy(item: SavedItem) {
    const ok = await copyToClipboard(item.output);
    if (ok) {
      setCopiedId(item.id);
      setTimeout(() => setCopiedId((curr) => (curr === item.id ? null : curr)), 1800);
    }
  }

  function kindLabel(kind: ToolKind): string {
    if (kind === "writer") return "Writing";
    if (kind === "translator") return "Translation";
    return "Content";
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-navy-900">
            Welcome back, {prefs.displayName}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Free Starter Workspace · Saved drafts stay privately on this device.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowPrefs((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:border-blue-400 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Settings2 className="w-3.5 h-3.5" />
            Preferences
          </button>
          <button
            type="button"
            disabled={items.length === 0}
            onClick={() => downloadJsonFile("hasnain-ai-studio-backup.json", items)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:border-blue-400 disabled:opacity-40 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Backup JSON
          </button>
        </div>
      </div>

      {/* Preferences Panel (Collapsible) */}
      {showPrefs && (
        <section className="bg-ice-50 border border-slate-200 rounded-2xl p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-semibold text-navy-900">
              Workspace Preferences
            </h2>
            <button
              type="button"
              onClick={() => setShowPrefs(false)}
              aria-label="Close preferences"
              className="p-1 text-slate-500 hover:text-navy-900 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="pref-name" className="block text-xs font-medium text-slate-600 mb-1.5">
                Display name
              </label>
              <input
                id="pref-name"
                type="text"
                value={prefs.displayName}
                onChange={(e) => onUpdatePrefs({ ...prefs, displayName: e.target.value })}
                placeholder="Your name"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="pref-lang" className="block text-xs font-medium text-slate-600 mb-1.5">
                Default language
              </label>
              <select
                id="pref-lang"
                value={prefs.defaultLanguage}
                onChange={(e) =>
                  onUpdatePrefs({ ...prefs, defaultLanguage: e.target.value as LanguageOption })
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                <option value="English">English</option>
                <option value="Urdu">Urdu</option>
                <option value="Roman Urdu">Roman Urdu</option>
                <option value="Bilingual">Bilingual</option>
              </select>
            </div>
            <div>
              <label htmlFor="pref-aud" className="block text-xs font-medium text-slate-600 mb-1.5">
                Default audience
              </label>
              <select
                id="pref-aud"
                value={prefs.defaultAudience}
                onChange={(e) =>
                  onUpdatePrefs({ ...prefs, defaultAudience: e.target.value as AudienceOption })
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                <option value="Both">Both (Pakistan &amp; Global)</option>
                <option value="Pakistan">Pakistan</option>
                <option value="International">International</option>
              </select>
            </div>
          </div>

          {items.length > 0 && (
            <div className="mt-5 pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-600">
                Remove all {items.length} saved items from this browser&apos;s local storage.
              </p>
              {confirmClear ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onClearAll();
                      setConfirmClear(false);
                      setShowPrefs(false);
                    }}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-md cursor-pointer"
                  >
                    Confirm Delete All
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="text-xs font-medium text-red-700 hover:text-red-800 cursor-pointer"
                >
                  Clear saved history
                </button>
              )}
            </div>
          )}
        </section>
      )}

      {/* Metrics row — strictly derived from real saved history */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
          <p className="text-xs text-slate-500">Saved Items</p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-navy-900 mt-1 tabular-nums">
            {stats.total}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
          <p className="text-xs text-slate-500">Words Saved</p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-navy-900 mt-1 tabular-nums">
            {stats.totalWords.toLocaleString()}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
          <p className="text-xs text-slate-500">Translations</p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-navy-900 mt-1 tabular-nums">
            {stats.translations}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
          <p className="text-xs text-slate-500">Favorites</p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-navy-900 mt-1 tabular-nums">
            {stats.favorites}
          </p>
        </div>
      </section>

      {/* Quick Launch Row */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => onNavigate("writer")}
          className="text-left bg-white border border-slate-200 hover:border-blue-500 rounded-xl p-5 transition-colors group cursor-pointer"
        >
          <FileText className="w-5 h-5 text-blue-700 mb-3" strokeWidth={1.75} />
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-navy-900">AI Writing Tool</h2>
            <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-700 transition-colors" />
          </div>
          <p className="text-xs text-slate-600 mt-1">
            Essays, client emails, proposals &amp; polishing
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("translator")}
          className="text-left bg-white border border-slate-200 hover:border-blue-500 rounded-xl p-5 transition-colors group cursor-pointer"
        >
          <Languages className="w-5 h-5 text-blue-700 mb-3" strokeWidth={1.75} />
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-navy-900">AI Translator</h2>
            <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-700 transition-colors" />
          </div>
          <p className="text-xs text-slate-600 mt-1">
            Urdu, English, Roman Urdu &amp; world languages
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("content")}
          className="text-left bg-white border border-slate-200 hover:border-blue-500 rounded-xl p-5 transition-colors group cursor-pointer"
        >
          <Layers className="w-5 h-5 text-blue-700 mb-3" strokeWidth={1.75} />
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-navy-900">Content Generator</h2>
            <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-700 transition-colors" />
          </div>
          <p className="text-xs text-slate-600 mt-1">
            Social posts, YouTube scripts &amp; product copy
          </p>
        </button>
      </section>

      {/* Saved Library */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Interactive Segmented Filters */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
            {(
              [
                { id: "all", label: "All" },
                { id: "writer", label: "Writing" },
                { id: "translator", label: "Translations" },
                { id: "content", label: "Content" },
                { id: "favorites", label: "Favorites" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  filter === tab.id
                    ? "bg-white text-navy-900 shadow-sm"
                    : "text-slate-600 hover:text-navy-900"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Search & Sort */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search saved work…"
                aria-label="Search saved items"
                className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 bg-slate-50/50 text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-blue-600 focus:outline-none"
              />
            </div>
            <select
              aria-label="Sort saved items"
              value={sort}
              onChange={(e) => setSort(e.target.value as SortMode)}
              className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 focus:border-blue-600 focus:outline-none"
            >
              <option value="newest">Newest</option>
              <option value="oldest">Oldest</option>
              <option value="words">Most Words</option>
            </select>
          </div>
        </div>

        {items.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="font-display text-base font-semibold text-navy-900 mb-1">
              Your saved library is empty
            </p>
            <p className="text-sm text-slate-500 max-w-md mx-auto mb-6">
              Draft an article, translate Urdu text, or generate social posts and click &ldquo;Save&rdquo; to keep them organized here.
            </p>
            <button
              type="button"
              onClick={() => onNavigate("writer")}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
            >
              Create First Draft
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm text-slate-600 mb-3">No saved items match your current filter.</p>
            <button
              type="button"
              onClick={() => {
                setFilter("all");
                setSearch("");
              }}
              className="text-xs font-semibold text-blue-700 hover:text-blue-900 cursor-pointer"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/60 text-xs font-medium text-slate-500">
                  <th className="py-3 px-5">Title</th>
                  <th className="py-3 px-4 hidden sm:table-cell">Tool</th>
                  <th className="py-3 px-4 hidden md:table-cell text-right">Words</th>
                  <th className="py-3 px-4 hidden lg:table-cell">Saved</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredItems.map((item) => (
                  <tr key={item.id} className="hover:bg-ice-50/60 transition-colors">
                    <td className="py-3.5 px-5 max-w-xs sm:max-w-sm">
                      <button
                        type="button"
                        onClick={() => setPreviewItem(item)}
                        className={`font-medium text-navy-900 hover:text-blue-700 text-left truncate block w-full cursor-pointer ${
                          hasUrduScript(item.title) ? "font-urdu" : ""
                        }`}
                      >
                        {item.title}
                      </button>
                      <p className="text-xs text-slate-500 truncate mt-0.5 sm:hidden">
                        {kindLabel(item.kind)} · {item.wordCount} words · {formatRelativeDate(item.createdAt)}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 hidden sm:table-cell text-xs text-slate-600 whitespace-nowrap">
                      {kindLabel(item.kind)}
                      {item.meta.language ? ` · ${item.meta.language}` : ""}
                    </td>
                    <td className="py-3.5 px-4 hidden md:table-cell text-xs text-slate-600 text-right tabular-nums whitespace-nowrap">
                      {item.wordCount}
                    </td>
                    <td className="py-3.5 px-4 hidden lg:table-cell text-xs text-slate-500 whitespace-nowrap">
                      {formatRelativeDate(item.createdAt)}
                    </td>
                    <td className="py-3.5 px-5">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => onToggleFavorite(item.id)}
                          aria-label={item.favorite ? "Remove from favorites" : "Add to favorites"}
                          className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                            item.favorite
                              ? "text-blue-700 bg-blue-50"
                              : "text-slate-400 hover:text-blue-700 hover:bg-slate-100"
                          }`}
                        >
                          <Star className={`w-4 h-4 ${item.favorite ? "fill-current" : ""}`} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopy(item)}
                          aria-label="Copy output"
                          className="p-1.5 rounded-md text-slate-500 hover:text-navy-900 hover:bg-slate-100 transition-colors cursor-pointer"
                        >
                          {copiedId === item.id ? (
                            <Check className="w-4 h-4 text-blue-700" />
                          ) : (
                            <Copy className="w-4 h-4" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenItem(item)}
                          aria-label="Open in tool"
                          className="p-1.5 rounded-md text-slate-500 hover:text-blue-700 hover:bg-slate-100 transition-colors cursor-pointer"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteItem(item.id);
                            if (previewItem?.id === item.id) setPreviewItem(null);
                          }}
                          aria-label="Delete item"
                          className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Preview Modal */}
      {previewItem && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => setPreviewItem(null)}
        >
          <div
            className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs text-slate-500 mb-1">
                  {kindLabel(previewItem.kind)} · {previewItem.wordCount} words · {formatRelativeDate(previewItem.createdAt)}
                </p>
                <h3
                  className={`font-display text-lg font-bold text-navy-900 ${
                    hasUrduScript(previewItem.title) ? "font-urdu" : ""
                  }`}
                >
                  {previewItem.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                aria-label="Close preview"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto studio-scroll space-y-5">
              {previewItem.prompt && (
                <div>
                  <p className="text-xs font-medium text-slate-500 mb-1.5">Input prompt</p>
                  <p
                    dir={hasUrduScript(previewItem.prompt) ? "rtl" : "ltr"}
                    className={`text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 whitespace-pre-wrap ${
                      hasUrduScript(previewItem.prompt) ? "font-urdu text-base" : ""
                    }`}
                  >
                    {previewItem.prompt}
                  </p>
                </div>
              )}

              <div>
                <p className="text-xs font-medium text-slate-500 mb-1.5">Output</p>
                <p
                  dir={hasUrduScript(previewItem.output) ? "rtl" : "ltr"}
                  className={`text-[15px] text-navy-900 whitespace-pre-wrap leading-relaxed ${
                    hasUrduScript(previewItem.output) ? "font-urdu text-lg" : ""
                  }`}
                >
                  {previewItem.output}
                </p>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-200 bg-ice-50/60 rounded-b-2xl flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() =>
                  downloadTextFile(`${previewItem.kind}-${previewItem.id.slice(0, 6)}.txt`, previewItem.output)
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:border-blue-400 rounded-lg cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export .txt
              </button>
              <button
                type="button"
                onClick={() => handleCopy(previewItem)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:border-blue-400 rounded-lg cursor-pointer"
              >
                {copiedId === previewItem.id ? <Check className="w-3.5 h-3.5 text-blue-700" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedId === previewItem.id ? "Copied" : "Copy"}
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenItem(previewItem);
                  setPreviewItem(null);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
              >
                Open in Tool
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
