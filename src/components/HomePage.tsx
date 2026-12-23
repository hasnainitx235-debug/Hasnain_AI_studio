import React, { useState } from "react";
import {
  ArrowLeftRight,
  ArrowRight,
  Check,
  Copy,
  Languages,
  Loader2,
  Menu,
  X,
} from "lucide-react";
import {
  ARABIC_SCRIPT_LANGUAGES,
  FEATURED_LANGUAGES,
  MORE_LANGUAGES,
  RTL_LANGUAGES,
  STUDIO_IMAGES,
} from "../types";
import type { TranslationResult, ViewId } from "../types";
import { StudioImage } from "./StudioImage";
import { copyToClipboard, hasRtlScript, hasUrduScript } from "../utils/studio";
import { WHATSAPP_URL } from "./WhatsAppButton";

interface HomePageProps {
  onNavigate: (view: ViewId) => void;
  onOpenTranslatorWithText: (text: string, fromLanguage: string, toLanguage: string) => void;
  savedCount: number;
}

const SAMPLE_PHRASES = [
  {
    label: "Urdu → English",
    text: "السلام علیکم، ہم آپ کی کمپنی کے ساتھ طویل مدتی کاروباری شراکت داری میں دلچسپی رکھتے ہیں۔",
    from: "Urdu",
    to: "English",
  },
  {
    label: "Roman Urdu → English",
    text: "Aaj hum ne apna naya online store launch kar diya hai, poore Pakistan mein delivery available hai.",
    from: "Roman Urdu",
    to: "English",
  },
  {
    label: "English → Arabic",
    text: "We are happy to assist you with your project and can deliver the final proposal tomorrow.",
    from: "English",
    to: "Arabic",
  },
];

export function HomePage({
  onNavigate,
  onOpenTranslatorWithText,
  savedCount,
}: HomePageProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Quick interactive translator preview state
  const [quickText, setQuickText] = useState(SAMPLE_PHRASES[0].text);
  const [quickFrom, setQuickFrom] = useState<string>(SAMPLE_PHRASES[0].from);
  const [quickTo, setQuickTo] = useState<string>(SAMPLE_PHRASES[0].to);
  const [quickResult, setQuickResult] = useState<TranslationResult | null>(null);
  const [quickLoading, setQuickLoading] = useState(false);
  const [quickError, setQuickError] = useState("");
  const [quickCopied, setQuickCopied] = useState(false);

  // Waitlist form state
  const [waitlistEmail, setWaitlistEmail] = useState("");
  const [waitlistStatus, setWaitlistStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [waitlistMessage, setWaitlistMessage] = useState("");

  const quickSourceIsArabic =
    ARABIC_SCRIPT_LANGUAGES.has(quickFrom) ||
    (quickFrom === "Auto-detect" && hasUrduScript(quickText));
  const quickSourceIsRtl =
    RTL_LANGUAGES.has(quickFrom) ||
    (quickFrom === "Auto-detect" && hasRtlScript(quickText));
  const quickTargetIsArabic =
    ARABIC_SCRIPT_LANGUAGES.has(quickTo) ||
    hasUrduScript(quickResult?.translation || "");
  const quickTargetIsRtl =
    RTL_LANGUAGES.has(quickTo) ||
    hasRtlScript(quickResult?.translation || "");

  function handleSwapQuick() {
    if (quickFrom === "Auto-detect") return;
    const prevFrom = quickFrom;
    const prevTo = quickTo;
    setQuickFrom(prevTo);
    setQuickTo(prevFrom);
    if (quickResult?.translation) {
      setQuickText(quickResult.translation);
      setQuickResult(null);
    }
    setQuickError("");
  }

  async function handleQuickTranslate(e: React.FormEvent) {
    e.preventDefault();
    if (!quickText.trim()) return;
    setQuickLoading(true);
    setQuickError("");
    setQuickResult(null);

    try {
      const res = await fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: quickText.trim(),
          fromLanguage: quickFrom,
          toLanguage: quickTo,
          style: "Natural",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Translation failed.");
      }
      setQuickResult(data);
    } catch (err) {
      setQuickError(err instanceof Error ? err.message : "Could not translate right now.");
    } finally {
      setQuickLoading(false);
    }
  }

  async function handleCopyQuick() {
    if (!quickResult?.translation) return;
    const ok = await copyToClipboard(quickResult.translation);
    if (ok) {
      setQuickCopied(true);
      setTimeout(() => setQuickCopied(false), 1800);
    }
  }

  async function handleWaitlistSubmit(e: React.FormEvent) {
    e.preventDefault();
    setWaitlistStatus("loading");
    setWaitlistMessage("");

    try {
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: waitlistEmail.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Please enter a valid email address.");
      }
      setWaitlistStatus("success");
      setWaitlistMessage(data.message || "You are on the early-access list.");
      setWaitlistEmail("");
    } catch (err) {
      setWaitlistStatus("error");
      setWaitlistMessage(err instanceof Error ? err.message : "Please enter a valid email address.");
    }
  }

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Sticky Top Bar — Strict 3-Zone Contract */}
      <header className="sticky top-0 z-40 h-16 bg-white/95 backdrop-blur-sm border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line brand wordmark */}
          <button
            type="button"
            onClick={() => onNavigate("home")}
            className="font-display text-lg font-bold tracking-tight text-navy-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700"
          >
            Hasnain AI Studio
          </button>

          {/* Zone 2: 4 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => onNavigate("writer")}
              className="hover:text-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              AI Writer
            </button>
            <button
              type="button"
              onClick={() => onNavigate("translator")}
              className="hover:text-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Translator
            </button>
            <button
              type="button"
              onClick={() => onNavigate("content")}
              className="hover:text-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Content
            </button>
            <button
              type="button"
              onClick={() => onNavigate("dashboard")}
              className="hover:text-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Dashboard
            </button>
          </nav>

          {/* Zone 3: 1 primary action (plus mobile menu toggle) */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate("dashboard")}
              className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Workspace
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-white border-b border-slate-200 px-4 py-4 space-y-1 shadow-sm">
            {[
              { id: "writer" as const, label: "AI Writer" },
              { id: "translator" as const, label: "Urdu Translator" },
              { id: "content" as const, label: "Content Generator" },
              { id: "dashboard" as const, label: "Dashboard" },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigate(item.id);
                }}
                className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-800 transition-colors cursor-pointer"
              >
                {item.label}
              </button>
            ))}
            <div className="pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigate("writer");
                }}
                className="w-full px-4 py-2.5 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors cursor-pointer"
              >
                Open Workspace
              </button>
            </div>
          </div>
        )}
      </header>

      <main>
        {/* Hero Split */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-12 lg:pt-20 lg:pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-sm font-medium text-blue-700 mb-4">
                Free Starter Edition · Built for Pakistan &amp; Worldwide
              </p>
              <h1
                className="font-display font-bold tracking-tight text-navy-900 leading-[1.12] mb-6"
                style={{ fontSize: "clamp(2.25rem, 4.2vw, 3.6rem)" }}
              >
                Write, translate, and publish in English and Urdu.
              </h1>
              <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl mb-8">
                A fast, clutter-free workspace combining an AI writing tool, a natural Urdu to English translator, and a practical content generator. Start free with zero sign-up barriers.
              </p>
              <div className="flex flex-wrap items-center gap-5">
                <button
                  type="button"
                  onClick={() => onNavigate("writer")}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Start Writing Free
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate("translator")}
                  className="text-sm font-semibold text-navy-900 underline underline-offset-4 decoration-blue-300 hover:decoration-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Try Urdu Translator
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[280px] sm:min-h-[360px] lg:min-h-[420px] rounded-2xl overflow-hidden border border-slate-200 bg-ice-50">
                <StudioImage
                  src={STUDIO_IMAGES.hero}
                  alt="Minimalist bright blue and white desk workspace representing Hasnain AI Studio"
                  fallbackLabel="Hasnain AI Studio Workspace"
                  fallbackKind="hero"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* Full-width 4-column summary strip below hero */}
          <div className="mt-12 lg:mt-16 pt-8 border-t border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-8">
            <div>
              <p className="font-display text-2xl font-bold text-navy-900 tabular-nums">PKR 0 / $0</p>
              <p className="text-sm text-slate-500 mt-1">Free version to start today</p>
            </div>
            <div>
              <p className="font-display text-2xl font-bold text-navy-900">English &amp; Urdu</p>
              <p className="text-sm text-slate-500 mt-1">Including Roman Urdu support</p>
            </div>
            <div>
              <p className="font-display text-2xl font-bold text-navy-900 tabular-nums">3 Core Tools</p>
              <p className="text-sm text-slate-500 mt-1">Writer, Translator &amp; Content</p>
            </div>
            <div>
              <p className="font-display text-2xl font-bold text-navy-900 tabular-nums">
                {savedCount > 0 ? `${savedCount} Saved` : "Local Library"}
              </p>
              <p className="text-sm text-slate-500 mt-1">Drafts stored privately on device</p>
            </div>
          </div>
        </section>

        {/* Interactive Quick Urdu Translator Preview */}
        <section className="bg-ice-50 border-y border-slate-200/80 py-14 lg:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-8">
              <p className="text-sm font-medium text-blue-700 mb-2">Live Preview</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-navy-900">
                Translate between any languages right here.
              </h2>
              <p className="text-slate-600 mt-2 leading-relaxed">
                Pick your source and target languages — Urdu, English, Roman Urdu, Hindi, Arabic, Chinese, Punjabi, Pashto, and more — for natural, context-aware translation.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-8">
              <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
                <div className="flex flex-wrap items-end gap-2 sm:gap-3">
                  <div className="flex flex-col gap-1">
                    <label htmlFor="quick-from-lang" className="text-[11px] font-semibold text-slate-500">
                      From Language
                    </label>
                    <select
                      id="quick-from-lang"
                      value={quickFrom}
                      onChange={(e) => {
                        setQuickFrom(e.target.value);
                        setQuickResult(null);
                      }}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-navy-900 focus:border-blue-600 focus:outline-none min-w-[140px]"
                    >
                      <option value="Auto-detect">Auto-detect</option>
                      <optgroup label="Popular Languages">
                        {FEATURED_LANGUAGES.map((lang) => (
                          <option key={lang} value={lang}>{lang}</option>
                        ))}
                      </optgroup>
                      <optgroup label="More Languages">
                        {MORE_LANGUAGES.map((lang) => (
                          <option key={lang} value={lang}>{lang}</option>
                        ))}
                      </optgroup>
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={handleSwapQuick}
                    disabled={quickFrom === "Auto-detect"}
                    aria-label="Swap languages"
                    title="Swap languages"
                    className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 bg-white text-slate-700 hover:border-blue-400 hover:text-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0"
                  >
                    <ArrowLeftRight className="w-4 h-4" />
                  </button>

                  <div className="flex flex-col gap-1">
                    <label htmlFor="quick-to-lang" className="text-[11px] font-semibold text-slate-500">
                      To Language
                    </label>
                    <select
                      id="quick-to-lang"
                      value={quickTo}
                      onChange={(e) => {
                        setQuickTo(e.target.value);
                        setQuickResult(null);
                      }}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-navy-900 focus:border-blue-600 focus:outline-none min-w-[140px]"
                    >
                      <optgroup label="Popular Languages">
                        {FEATURED_LANGUAGES.map((lang) => (
                          <option key={lang} value={lang}>{lang}</option>
                        ))}
                      </optgroup>
                      <optgroup label="More Languages">
                        {MORE_LANGUAGES.map((lang) => (
                          <option key={lang} value={lang}>{lang}</option>
                        ))}
                      </optgroup>
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {SAMPLE_PHRASES.map((sample) => (
                    <button
                      key={sample.label}
                      type="button"
                      onClick={() => {
                        setQuickText(sample.text);
                        setQuickFrom(sample.from);
                        setQuickTo(sample.to);
                        setQuickError("");
                        setQuickResult(null);
                      }}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        quickText === sample.text
                          ? "bg-blue-700 text-white"
                          : "bg-slate-100 text-slate-700 hover:bg-blue-50 hover:text-blue-800"
                      }`}
                    >
                      {sample.label}
                    </button>
                  ))}
                </div>
              </div>

              <form onSubmit={handleQuickTranslate} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="flex flex-col">
                  <label htmlFor="quick-urdu-input" className="text-xs font-medium text-slate-600 mb-2">
                    {quickFrom}
                  </label>
                  <textarea
                    id="quick-urdu-input"
                    value={quickText}
                    onChange={(e) => setQuickText(e.target.value)}
                    dir={quickSourceIsRtl ? "rtl" : "ltr"}
                    rows={4}
                    placeholder={`Type or paste ${quickFrom === "Auto-detect" ? "any" : quickFrom} text here...`}
                    className={`w-full flex-1 rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-3 text-base text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-blue-600 focus:outline-none resize-none ${
                      quickSourceIsArabic ? "font-urdu text-lg" : "leading-relaxed"
                    }`}
                  />
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <button
                      type="submit"
                      disabled={quickLoading || !quickText.trim()}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {quickLoading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Translating…
                        </>
                      ) : (
                        <>
                          <Languages className="w-4 h-4" />
                          Translate Now
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenTranslatorWithText(quickText, quickFrom, quickTo)}
                      className="text-sm font-medium text-blue-700 hover:text-blue-900 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Open full translator
                    </button>
                  </div>
                </div>

                <div className="flex flex-col">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-medium text-slate-600">{quickTo} translation</span>
                    {quickResult?.translation && (
                      <button
                        type="button"
                        onClick={handleCopyQuick}
                        className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-900 cursor-pointer"
                      >
                        {quickCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {quickCopied ? "Copied" : "Copy"}
                      </button>
                    )}
                  </div>
                  <div className="flex-1 min-h-[124px] rounded-xl border border-slate-200 bg-white px-4 py-3 flex flex-col justify-between">
                    {quickError ? (
                      <p className="text-sm text-red-700">{quickError}</p>
                    ) : quickLoading ? (
                      <div className="space-y-2.5 py-2">
                        <div className="h-4 bg-slate-100 rounded w-11/12 animate-pulse" />
                        <div className="h-4 bg-slate-100 rounded w-4/5 animate-pulse" />
                        <div className="h-4 bg-slate-100 rounded w-2/3 animate-pulse" />
                      </div>
                    ) : quickResult ? (
                      <div className="space-y-3">
                        <p
                          dir={quickTargetIsRtl ? "rtl" : "ltr"}
                          className={`text-navy-900 leading-relaxed font-medium ${
                            quickTargetIsArabic ? "font-urdu text-xl" : "text-base"
                          }`}
                        >
                          {quickResult.translation}
                        </p>
                        {quickResult.transliteration && (
                          <p className="text-xs text-slate-500 border-t border-slate-100 pt-2">
                            Transliteration: {quickResult.transliteration}
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="text-sm text-slate-400">
                        Click &ldquo;Translate Now&rdquo; to generate a clear, natural {quickTo} translation with tone notes and transliteration.
                      </p>
                    )}
                  </div>
                </div>
              </form>
            </div>

            <p className="mt-4 text-center text-sm text-slate-600">
              For business translation work, contact on{" "}
              <a
                href={WHATSAPP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[#16a34a] underline underline-offset-4 hover:text-[#15803d] transition-colors"
              >
                WhatsApp
              </a>
            </p>
          </div>
        </section>

        {/* Core Tools — Asymmetric Bento Grid */}
        <section id="tools" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
          <div className="max-w-2xl mb-12">
            <p className="text-sm font-medium text-blue-700 mb-2">Studio Tools</p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-navy-900">
              Everything you need for daily writing and bilingual work.
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* 01. AI Writing Tool — Large card */}
            <article className="lg:col-span-7 group bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col">
              <div className="aspect-[16/9] bg-ice-50 overflow-hidden">
                <StudioImage
                  src={STUDIO_IMAGES.writer}
                  alt="Clean white writing desk with notebook, fountain pen, and tablet"
                  fallbackLabel="AI Writing Tool"
                  fallbackKind="writer"
                  className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                />
              </div>
              <div className="p-6 sm:p-8 flex flex-col flex-1">
                <p className="text-xs text-slate-500 mb-2">
                  Articles · Emails · Proposals · Proofreading
                </p>
                <h3 className="font-display text-xl sm:text-2xl font-bold text-navy-900 mb-3">
                  01. AI Writing Tool
                </h3>
                <p className="text-slate-600 leading-relaxed mb-6 flex-1">
                  Draft clear essays, client emails, cover letters, and blog articles in English, Urdu, or Roman Urdu. Refine any output with one-click shortening, formal polishing, or grammar cleanup.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate("writer")}
                  className="inline-flex items-center gap-2 text-sm font-semibold text-blue-700 hover:text-blue-900 transition-colors cursor-pointer self-start"
                >
                  Open AI Writer
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </article>

            {/* 02. AI Multilingual Translator */}
            <article className="lg:col-span-5 group bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col">
              <div className="aspect-[4/3] bg-ice-50 overflow-hidden">
                <StudioImage
                  src={STUDIO_IMAGES.translator}
                  alt="Blue and white glass prisms representing clear multilingual translation"
                  fallbackLabel="AI Multilingual Translator"
                  fallbackKind="translator"
                  className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                />
              </div>
              <div className="p-6 sm:p-8 flex flex-col flex-1">
                <p className="text-xs text-slate-500 mb-2">
                  All Languages · Roman Urdu · Tone Notes
                </p>
                <h3 className="font-display text-xl sm:text-2xl font-bold text-navy-900 mb-3">
                  02. AI Multilingual Translator
                </h3>
                <p className="text-slate-600 leading-relaxed mb-6 flex-1">
                  Translate naturally between Urdu, English, Roman Urdu, Hindi, Arabic, Chinese, Punjabi, Pashto, Turkish, French, German, Spanish, Bengali, Tamil, and more — complete with an on-screen Urdu keyboard helper.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate("translator")}
                  className="inline-flex items-center gap-2 text-sm font-semibold text-blue-700 hover:text-blue-900 transition-colors cursor-pointer self-start"
                >
                  Open Translator
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </article>

            {/* 03. AI Content Generator */}
            <article className="lg:col-span-5 group bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col">
              <div className="aspect-[4/3] bg-ice-50 overflow-hidden">
                <StudioImage
                  src={STUDIO_IMAGES.content}
                  alt="Bright white content studio desk with microphone, phone, and navy planner"
                  fallbackLabel="AI Content Generator"
                  fallbackKind="content"
                  className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                />
              </div>
              <div className="p-6 sm:p-8 flex flex-col flex-1">
                <p className="text-xs text-slate-500 mb-2">
                  Social Posts · Scripts · Product Copy
                </p>
                <h3 className="font-display text-xl sm:text-2xl font-bold text-navy-900 mb-3">
                  03. AI Content Generator
                </h3>
                <p className="text-slate-600 leading-relaxed mb-6 flex-1">
                  Generate ready-to-publish LinkedIn updates, Instagram captions, YouTube scripts, ad copy, WhatsApp broadcasts, and e-commerce listings tuned for Pakistani or global buyers.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate("content")}
                  className="inline-flex items-center gap-2 text-sm font-semibold text-blue-700 hover:text-blue-900 transition-colors cursor-pointer self-start"
                >
                  Open Content Generator
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </article>

            {/* 04. Personal Dashboard — Typographic clean panel */}
            <article className="lg:col-span-7 bg-navy-900 text-white rounded-2xl p-6 sm:p-10 flex flex-col justify-between">
              <div>
                <p className="text-xs text-blue-200 mb-2">
                  Saved Drafts · Search &amp; Filters · Export
                </p>
                <h3 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mb-4">
                  04. Personal Dashboard
                </h3>
                <p className="text-slate-300 leading-relaxed max-w-xl mb-8">
                  Keep every important article, client email, Urdu translation, and marketing caption organized in one clean workspace. Filter by tool, star favorites, reopen drafts to refine, and export backups anytime.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-white/15 pt-6 mb-8">
                <div>
                  <p className="font-display text-lg font-semibold text-white">One-click reopen</p>
                  <p className="text-xs text-slate-300 mt-1">Continue editing in the original tool</p>
                </div>
                <div>
                  <p className="font-display text-lg font-semibold text-white">Instant export</p>
                  <p className="text-xs text-slate-300 mt-1">Download single drafts or full backups</p>
                </div>
                <div>
                  <p className="font-display text-lg font-semibold text-white">Device-first privacy</p>
                  <p className="text-xs text-slate-300 mt-1">Saved locally without forced accounts</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onNavigate("dashboard")}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-navy-900 bg-white rounded-lg hover:bg-blue-50 transition-colors cursor-pointer self-start whitespace-nowrap shrink-0"
              >
                Open Dashboard
                <ArrowRight className="w-4 h-4" />
              </button>
            </article>
          </div>
        </section>

        {/* Built for Pakistan & International Users */}
        <section className="border-t border-slate-200 bg-white py-16 lg:py-24">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
              <div className="lg:col-span-5">
                <p className="text-sm font-medium text-blue-700 mb-2">Who It Serves</p>
                <h2 className="font-display text-3xl font-bold tracking-tight text-navy-900 mb-4">
                  Practical tools shaped for Pakistani and global workflows.
                </h2>
                <p className="text-slate-600 leading-relaxed">
                  Whether you are pitching international clients from Lahore or Karachi, preparing university assignments, or running a bilingual online store, every tool adapts to your language and audience.
                </p>
              </div>

              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-x-10 gap-y-8">
                <div className="border-t border-slate-200 pt-5">
                  <h3 className="font-display text-base font-semibold text-navy-900 mb-2">
                    Freelancers &amp; Agencies
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Write clear client proposals, follow-up emails, and project updates that meet international business tone standards.
                  </p>
                </div>
                <div className="border-t border-slate-200 pt-5">
                  <h3 className="font-display text-base font-semibold text-navy-900 mb-2">
                    Students &amp; Researchers
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Translate academic passages between Urdu and English, summarize long readings, and polish essays without clutter.
                  </p>
                </div>
                <div className="border-t border-slate-200 pt-5">
                  <h3 className="font-display text-base font-semibold text-navy-900 mb-2">
                    Local &amp; Online Businesses
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Create product descriptions, WhatsApp messages, and seasonal ad copy in English, Urdu, or Roman Urdu.
                  </p>
                </div>
                <div className="border-t border-slate-200 pt-5">
                  <h3 className="font-display text-base font-semibold text-navy-900 mb-2">
                    Creators &amp; Marketers
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Draft YouTube scripts, LinkedIn posts, and multi-option campaign captions tailored to your preferred audience.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Free Version & Early Access Waitlist */}
        <section className="bg-ice-50 border-t border-slate-200 py-16 lg:py-24">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 sm:p-10">
                <p className="text-sm font-medium text-blue-700 mb-2">Current Plan</p>
                <div className="flex flex-wrap items-baseline justify-between gap-4 pb-6 border-b border-slate-200">
                  <div>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-navy-900">
                      Free Starter Version
                    </h2>
                    <p className="text-sm text-slate-600 mt-1">
                      For individuals, students, freelancers, and small teams
                    </p>
                  </div>
                  <p className="font-display text-3xl font-bold text-navy-900 tabular-nums">
                    $0 <span className="text-sm font-normal text-slate-500">/ PKR 0</span>
                  </p>
                </div>

                <ul className="mt-6 space-y-3 text-sm text-slate-700">
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                    <span>Full access to the AI Writing Tool with English, Urdu, Roman Urdu, and Bilingual modes</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                    <span>Any-to-any multilingual translator (Urdu, English, Roman Urdu, Hindi, Arabic, Chinese &amp; more) with transliteration and tone notes</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                    <span>AI Content Generator with up to 3 variations per prompt for social, web, and e-commerce</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                    <span>Personal dashboard with search, favorites, local privacy storage, and TXT / JSON export</span>
                  </li>
                </ul>

                <div className="mt-8">
                  <button
                    type="button"
                    onClick={() => onNavigate("writer")}
                    className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors cursor-pointer"
                  >
                    Launch Free Workspace
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8">
                <p className="text-sm font-medium text-slate-500 mb-2">Coming Later</p>
                <h3 className="font-display text-xl font-bold text-navy-900 mb-3">
                  Hasnain AI Studio Pro updates
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed mb-6">
                  We are starting free for everyone. Leave your email if you would like to hear when cloud sync, team folders, and expanded workspace features arrive.
                </p>

                <form onSubmit={handleWaitlistSubmit} className="space-y-3" noValidate>
                  <div>
                    <label htmlFor="waitlist-email" className="block text-xs font-medium text-slate-600 mb-1.5">
                      Email address
                    </label>
                    <input
                      id="waitlist-email"
                      type="email"
                      required
                      value={waitlistEmail}
                      onChange={(e) => setWaitlistEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={waitlistStatus === "loading"}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {waitlistStatus === "loading" ? "Submitting…" : "Join Early Access List"}
                  </button>
                  {waitlistMessage && (
                    <p
                      className={`text-xs ${
                        waitlistStatus === "error" ? "text-red-700" : "text-blue-800"
                      }`}
                    >
                      {waitlistMessage}
                    </p>
                  )}
                </form>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="bg-white border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <p className="font-display text-base font-bold text-navy-900">Hasnain AI Studio</p>
            <p className="text-xs text-slate-500 mt-1">
              AI writing, Urdu translation, and content tools · © 2026
            </p>
          </div>
          <nav className="flex flex-wrap items-center gap-6 text-sm text-slate-600">
            <button
              type="button"
              onClick={() => onNavigate("writer")}
              className="hover:text-blue-700 transition-colors cursor-pointer"
            >
              AI Writer
            </button>
            <button
              type="button"
              onClick={() => onNavigate("translator")}
              className="hover:text-blue-700 transition-colors cursor-pointer"
            >
              Translator
            </button>
            <button
              type="button"
              onClick={() => onNavigate("content")}
              className="hover:text-blue-700 transition-colors cursor-pointer"
            >
              Content Generator
            </button>
            <button
              type="button"
              onClick={() => onNavigate("dashboard")}
              className="hover:text-blue-700 transition-colors cursor-pointer"
            >
              Dashboard
            </button>
          </nav>
        </div>
      </footer>
    </div>
  );
}
