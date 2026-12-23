import React, { useEffect, useRef, useState } from "react";
import {
  BookmarkCheck,
  BookmarkPlus,
  Check,
  Copy,
  Download,
  Loader2,
  RotateCcw,
  Square,
} from "lucide-react";
import type { AudienceOption, LanguageOption, SavedItem } from "../types";
import {
  copyToClipboard,
  countWords,
  createId,
  downloadTextFile,
  hasUrduScript,
  makeItemTitle,
  streamSSE,
} from "../utils/studio";

interface ContentToolProps {
  defaultLanguage: LanguageOption;
  defaultAudience: AudienceOption;
  initialItem?: SavedItem | null;
  onSaveItem: (item: SavedItem) => void;
  onClearInitial: () => void;
}

const FORMATS = [
  "LinkedIn Post",
  "Instagram / Facebook Caption",
  "YouTube Script",
  "Product Description",
  "Ad Copy",
  "Blog Post Ideas",
  "WhatsApp Broadcast",
  "Newsletter",
];

const TONES = ["Professional", "Warm & Conversational", "Direct & Persuasive", "Educational", "Festive"];
const LANGUAGES: LanguageOption[] = ["English", "Urdu", "Roman Urdu", "Bilingual"];
const MARKETS: AudienceOption[] = ["Both", "Pakistan", "International"];

const PRESETS = [
  {
    label: "Apparel launch (Pakistan)",
    format: "Instagram / Facebook Caption",
    market: "Pakistan" as AudienceOption,
    language: "Roman Urdu" as LanguageOption,
    tone: "Warm & Conversational",
    topic: "Launching a breathable cotton summer collection priced between PKR 3,200 and PKR 4,800 with cash on delivery nationwide.",
    keywords: "cotton lawn, cash on delivery, free shipping",
    cta: "Order via WhatsApp or website link",
  },
  {
    label: "Developer LinkedIn post",
    format: "LinkedIn Post",
    market: "International" as AudienceOption,
    language: "English" as LanguageOption,
    tone: "Professional",
    topic: "Sharing 3 practical lessons learned from delivering remote React and Node.js projects for clients across London, Dubai, and Toronto.",
    keywords: "remote work, web development, client communication",
    cta: "Invite founders to connect for upcoming Q2 projects",
  },
  {
    label: "WhatsApp promo (Urdu)",
    format: "WhatsApp Broadcast",
    market: "Pakistan" as AudienceOption,
    language: "Urdu" as LanguageOption,
    tone: "Direct & Persuasive",
    topic: "آن لائن گرافک ڈیزائن اور ویب ڈویلپمنٹ کورس کے نئے بیچ کا آغاز، ابتدائی 20 طلباء کے لیے خصوصی رعایت۔",
    keywords: "آن لائن کورس، رجسٹریشن، سرٹیفکیٹ",
    cta: "مکمل تفصیلات کے لیے اسی میسج کا جواب دیں",
  },
];

export function ContentTool({
  defaultLanguage,
  defaultAudience,
  initialItem,
  onSaveItem,
  onClearInitial,
}: ContentToolProps) {
  const [topic, setTopic] = useState("");
  const [format, setFormat] = useState("LinkedIn Post");
  const [market, setMarket] = useState<AudienceOption>(defaultAudience);
  const [language, setLanguage] = useState<LanguageOption>(defaultLanguage);
  const [tone, setTone] = useState("Professional");
  const [keywords, setKeywords] = useState("");
  const [cta, setCta] = useState("");
  const [variations, setVariations] = useState(2);

  const [output, setOutput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (initialItem && initialItem.kind === "content") {
      setTopic(initialItem.prompt);
      setOutput(initialItem.output);
      if (initialItem.meta.format) setFormat(initialItem.meta.format);
      if (initialItem.meta.tone) setTone(initialItem.meta.tone);
      if (initialItem.meta.language) setLanguage(initialItem.meta.language as LanguageOption);
      if (initialItem.meta.audience) setMarket(initialItem.meta.audience as AudienceOption);
      setError("");
      onClearInitial();
    }
  }, [initialItem, onClearInitial]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (!topic.trim()) {
      setError("Please describe your topic, product, or campaign.");
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError("");
    setSavedNotice(false);
    setOutput("");

    try {
      await streamSSE(
        "/api/content",
        {
          topic: topic.trim(),
          format,
          market,
          language,
          tone,
          keywords: keywords.trim(),
          cta: cta.trim(),
          variations,
        },
        (chunk) => setOutput((prev) => prev + chunk),
        controller.signal
      );
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        // stopped by user
      } else {
        setError(err instanceof Error ? err.message : "Could not generate content.");
      }
    } finally {
      setLoading(false);
    }
  }

  function handleSave() {
    if (!output.trim()) return;
    const item: SavedItem = {
      id: createId(),
      kind: "content",
      title: makeItemTitle(topic, `${format} Copy`),
      prompt: topic.trim(),
      output: output.trim(),
      meta: { format, tone, language, audience: market },
      wordCount: countWords(output),
      favorite: false,
      createdAt: new Date().toISOString(),
    };
    onSaveItem(item);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2200);
  }

  async function handleCopy() {
    if (!output.trim()) return;
    const ok = await copyToClipboard(output);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  }

  const outputIsUrdu = hasUrduScript(output) && language !== "Bilingual";

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-navy-900">
            AI Content Generator
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Create ready-to-publish social posts, scripts, product copy, and broadcasts for Pakistani and international audiences.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            abortRef.current?.abort();
            setTopic("");
            setKeywords("");
            setCta("");
            setOutput("");
            setError("");
          }}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-navy-900 transition-colors cursor-pointer self-start sm:self-auto whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-4 h-4" />
          Clear
        </button>
      </div>

      {/* Presets */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-slate-500 mr-1">Templates:</span>
        {PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => {
              setFormat(preset.format);
              setMarket(preset.market);
              setLanguage(preset.language);
              setTone(preset.tone);
              setTopic(preset.topic);
              setKeywords(preset.keywords);
              setCta(preset.cta);
              setError("");
            }}
            className="px-3 py-1.5 text-xs font-medium bg-slate-100 text-slate-700 hover:bg-blue-50 hover:text-blue-800 rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {preset.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Form */}
        <form onSubmit={handleGenerate} className="xl:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
          <div>
            <label htmlFor="content-topic" className="block text-sm font-semibold text-navy-900 mb-2">
              Topic, product, or announcement
            </label>
            <textarea
              id="content-topic"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              dir={hasUrduScript(topic) ? "rtl" : "ltr"}
              rows={5}
              placeholder="Describe what you are promoting, teaching, or announcing…"
              className={`w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-blue-600 focus:outline-none resize-y ${
                hasUrduScript(topic) ? "font-urdu text-base" : "leading-relaxed"
              }`}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="content-format" className="block text-xs font-medium text-slate-600 mb-1.5">
                Format
              </label>
              <select
                id="content-format"
                value={format}
                onChange={(e) => setFormat(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {FORMATS.map((f) => (
                  <option key={f} value={f}>{f}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="content-market" className="block text-xs font-medium text-slate-600 mb-1.5">
                Target market
              </label>
              <select
                id="content-market"
                value={market}
                onChange={(e) => setMarket(e.target.value as AudienceOption)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {MARKETS.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="content-language" className="block text-xs font-medium text-slate-600 mb-1.5">
                Language
              </label>
              <select
                id="content-language"
                value={language}
                onChange={(e) => setLanguage(e.target.value as LanguageOption)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {LANGUAGES.map((l) => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="content-tone" className="block text-xs font-medium text-slate-600 mb-1.5">
                Brand tone
              </label>
              <select
                id="content-tone"
                value={tone}
                onChange={(e) => setTone(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {TONES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="content-keywords" className="block text-xs font-medium text-slate-600 mb-1.5">
                Keywords (optional)
              </label>
              <input
                id="content-keywords"
                type="text"
                value={keywords}
                onChange={(e) => setKeywords(e.target.value)}
                placeholder="e.g. free delivery, Lahore"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="content-cta" className="block text-xs font-medium text-slate-600 mb-1.5">
                Call to action (optional)
              </label>
              <input
                id="content-cta"
                type="text"
                value={cta}
                onChange={(e) => setCta(e.target.value)}
                placeholder="e.g. Message us to book"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-600 mb-1.5">Variations</span>
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
              {[1, 2, 3].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setVariations(n)}
                  className={`py-2 text-xs font-medium rounded-md transition-colors cursor-pointer tabular-nums ${
                    variations === n
                      ? "bg-white text-navy-900 shadow-sm"
                      : "text-slate-600 hover:text-navy-900"
                  }`}
                >
                  {n} {n === 1 ? "Option" : "Options"}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
              {error}
            </p>
          )}

          {loading ? (
            <button
              type="button"
              onClick={() => {
                abortRef.current?.abort();
                setLoading(false);
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-slate-800 rounded-lg hover:bg-slate-900 transition-colors cursor-pointer"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              Stop Generating
            </button>
          ) : (
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors cursor-pointer"
            >
              Generate Content
            </button>
          )}
        </form>

        {/* Output */}
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-2xl flex flex-col min-h-[500px]">
          <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 text-xs text-slate-500 tabular-nums">
              <span className="font-medium text-navy-900">{format}</span>
              <span aria-hidden="true">·</span>
              <span>{countWords(output)} words</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!output.trim() || loading}
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-blue-700" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? "Copied" : "Copy"}
              </button>
              <button
                type="button"
                disabled={!output.trim() || loading}
                onClick={() => downloadTextFile(`hasnain-content-${Date.now()}.txt`, output)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                Export
              </button>
              <button
                type="button"
                disabled={!output.trim() || loading}
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {savedNotice ? <BookmarkCheck className="w-3.5 h-3.5" /> : <BookmarkPlus className="w-3.5 h-3.5" />}
                {savedNotice ? "Saved" : "Save"}
              </button>
            </div>
          </div>

          <div className="flex-1 p-5 sm:p-6">
            {loading && !output ? (
              <div className="space-y-3 py-2">
                <div className="flex items-center gap-2 text-sm text-blue-700 mb-4">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Generating {variations} {variations === 1 ? "option" : "options"}…</span>
                </div>
                <div className="h-4 bg-slate-100 rounded w-11/12 animate-pulse" />
                <div className="h-4 bg-slate-100 rounded w-full animate-pulse" />
                <div className="h-4 bg-slate-100 rounded w-4/5 animate-pulse" />
              </div>
            ) : output ? (
              <textarea
                value={output}
                onChange={(e) => setOutput(e.target.value)}
                dir={outputIsUrdu ? "rtl" : "ltr"}
                aria-label="Editable generated content"
                className={`w-full h-full min-h-[380px] bg-transparent text-slate-900 focus:outline-none resize-none ${
                  outputIsUrdu ? "font-urdu text-lg" : "text-[15px] leading-relaxed"
                }`}
              />
            ) : (
              <div className="h-full min-h-[360px] flex flex-col items-center justify-center text-center py-12 px-4">
                <p className="font-display text-base font-semibold text-navy-900 mb-1">
                  Ready for your next post or campaign
                </p>
                <p className="text-sm text-slate-500 max-w-sm">
                  Pick a format, target market, and language — or try one of the templates above to generate polished options immediately.
                </p>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
