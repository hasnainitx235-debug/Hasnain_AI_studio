import { useCallback, useEffect, useState } from "react";
import {
  FileText,
  Home,
  Languages,
  Layers,
  LayoutDashboard,
  Menu,
  X,
} from "lucide-react";
import type {
  SavedItem,
  StudioPreferences,
  ViewId,
} from "./types";
import { HomePage } from "./components/HomePage";
import { DashboardView } from "./components/DashboardView";
import { WriterTool } from "./components/WriterTool";
import { TranslatorTool } from "./components/TranslatorTool";
import { ContentTool } from "./components/ContentTool";
import { WhatsAppButton } from "./components/WhatsAppButton";
import {
  loadHistory,
  loadPreferences,
  saveHistory,
  savePreferences,
} from "./utils/studio";

const WORKSPACE_NAV: { id: Exclude<ViewId, "home">; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "writer", label: "AI Writer", icon: FileText },
  { id: "translator", label: "AI Translator", icon: Languages },
  { id: "content", label: "Content Generator", icon: Layers },
];

export default function App() {
  const [view, setView] = useState<ViewId>("home");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [history, setHistory] = useState<SavedItem[]>(() => loadHistory());
  const [prefs, setPrefs] = useState<StudioPreferences>(() => loadPreferences());

  // Cross-tool handoff state
  const [reopenItem, setReopenItem] = useState<SavedItem | null>(null);
  const [translatorPrefill, setTranslatorPrefill] = useState<{
    text: string;
    fromLanguage?: string;
    toLanguage?: string;
  } | null>(null);

  useEffect(() => {
    saveHistory(history);
  }, [history]);

  useEffect(() => {
    savePreferences(prefs);
  }, [prefs]);

  const navigate = useCallback((nextView: ViewId) => {
    setView(nextView);
    setSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handleSaveItem = useCallback((item: SavedItem) => {
    setHistory((prev) => [item, ...prev]);
  }, []);

  const handleToggleFavorite = useCallback((id: string) => {
    setHistory((prev) =>
      prev.map((item) => (item.id === id ? { ...item, favorite: !item.favorite } : item))
    );
  }, []);

  const handleDeleteItem = useCallback((id: string) => {
    setHistory((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleClearAll = useCallback(() => {
    setHistory([]);
  }, []);

  const handleOpenItem = useCallback(
    (item: SavedItem) => {
      setReopenItem(item);
      navigate(item.kind);
    },
    [navigate]
  );

  const handleOpenTranslatorWithText = useCallback(
    (text: string, fromLanguage = "Urdu", toLanguage = "English") => {
      setTranslatorPrefill({ text, fromLanguage, toLanguage });
      navigate("translator");
    },
    [navigate]
  );

  const handleSendToWriter = useCallback(
    (text: string) => {
      const handoff: SavedItem = {
        id: "handoff",
        kind: "writer",
        title: "From Translator",
        prompt: "Polish and expand this translated text clearly for readers.",
        output: text,
        meta: { mode: "Rewrite & Polish", tone: "Professional", language: "English", audience: "Both" },
        wordCount: 0,
        favorite: false,
        createdAt: new Date().toISOString(),
      };
      setReopenItem(handoff);
      navigate("writer");
    },
    [navigate]
  );

  const clearInitial = useCallback(() => {
    setReopenItem(null);
    setTranslatorPrefill(null);
  }, []);

  if (view === "home") {
    return (
      <>
        <HomePage
          onNavigate={navigate}
          onOpenTranslatorWithText={handleOpenTranslatorWithText}
          savedCount={history.length}
        />
        <WhatsAppButton />
      </>
    );
  }

  const activeNavLabel = WORKSPACE_NAV.find((n) => n.id === view)?.label ?? "Workspace";

  return (
    <div className="min-h-screen bg-ice-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-white border-r border-slate-200 sticky top-0 h-screen">
        <div className="h-16 px-6 border-b border-slate-200 flex items-center">
          <button
            type="button"
            onClick={() => navigate("home")}
            className="font-display text-lg font-bold tracking-tight text-navy-900 whitespace-nowrap cursor-pointer"
          >
            Hasnain AI Studio
          </button>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1">
          {WORKSPACE_NAV.map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? "bg-blue-700 text-white"
                    : "text-slate-700 hover:bg-blue-50 hover:text-blue-800"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" strokeWidth={active ? 2 : 1.75} />
                <span>{item.label}</span>
              </button>
            );
          })}

          <div className="pt-4 mt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => navigate("home")}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-navy-900 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Home className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              <span>Homepage</span>
            </button>
          </div>
        </nav>

        <div className="px-5 py-4 border-t border-slate-200 bg-ice-50/50">
          <p className="text-xs font-semibold text-navy-900">Free Starter Plan</p>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            {history.length} saved {history.length === 1 ? "item" : "items"} on device
          </p>
        </div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-slate-900/40 backdrop-blur-[1px]"
          onClick={() => setSidebarOpen(false)}
        >
          <aside
            className="w-72 max-w-[82vw] h-full bg-white flex flex-col shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-16 px-5 border-b border-slate-200 flex items-center justify-between">
              <button
                type="button"
                onClick={() => navigate("home")}
                className="font-display text-base font-bold text-navy-900 whitespace-nowrap cursor-pointer"
              >
                Hasnain AI Studio
              </button>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Close sidebar"
                className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {WORKSPACE_NAV.map((item) => {
                const Icon = item.icon;
                const active = view === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                      active
                        ? "bg-blue-700 text-white"
                        : "text-slate-700 hover:bg-blue-50 hover:text-blue-800"
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
              <div className="pt-4 mt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => navigate("home")}
                  className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  <Home className="w-4 h-4 shrink-0" />
                  <span>Homepage</span>
                </button>
              </div>
            </nav>
            <div className="px-5 py-4 border-t border-slate-200 bg-ice-50/50">
              <p className="text-xs font-semibold text-navy-900">Free Starter Plan</p>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                {history.length} saved {history.length === 1 ? "item" : "items"} on device
              </p>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <button
                type="button"
                onClick={() => navigate("dashboard")}
                className="text-slate-500 hover:text-navy-900 transition-colors cursor-pointer hidden sm:inline whitespace-nowrap"
              >
                Workspace
              </button>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <span className="font-semibold text-navy-900 truncate">{activeNavLabel}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate("home")}
            className="text-xs font-medium text-slate-600 hover:text-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Back to Home
          </button>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {view === "dashboard" && (
            <DashboardView
              items={history}
              prefs={prefs}
              onUpdatePrefs={setPrefs}
              onNavigate={navigate}
              onOpenItem={handleOpenItem}
              onToggleFavorite={handleToggleFavorite}
              onDeleteItem={handleDeleteItem}
              onClearAll={handleClearAll}
            />
          )}

          {view === "writer" && (
            <WriterTool
              defaultLanguage={prefs.defaultLanguage}
              defaultAudience={prefs.defaultAudience}
              initialItem={reopenItem}
              onSaveItem={handleSaveItem}
              onSendToTranslator={(text) =>
                handleOpenTranslatorWithText(text, "English", "Urdu")
              }
              onClearInitial={clearInitial}
            />
          )}

          {view === "translator" && (
            <TranslatorTool
              initialItem={reopenItem}
              prefillText={translatorPrefill?.text}
              prefillFrom={translatorPrefill?.fromLanguage}
              prefillTo={translatorPrefill?.toLanguage}
              onSaveItem={handleSaveItem}
              onSendToWriter={handleSendToWriter}
              onClearInitial={clearInitial}
            />
          )}

          {view === "content" && (
            <ContentTool
              defaultLanguage={prefs.defaultLanguage}
              defaultAudience={prefs.defaultAudience}
              initialItem={reopenItem}
              onSaveItem={handleSaveItem}
              onClearInitial={clearInitial}
            />
          )}
        </main>
      </div>
      <WhatsAppButton />
    </div>
  );
}
