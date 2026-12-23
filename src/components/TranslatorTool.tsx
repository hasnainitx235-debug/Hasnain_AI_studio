import React, { useEffect, useState } from "react";
import {
  ArrowLeftRight,
  BookmarkCheck,
  BookmarkPlus,
  Check,
  Copy,
  FileText,
  Keyboard,
  Loader2,
  RotateCcw,
} from "lucide-react";
import {
  ARABIC_SCRIPT_LANGUAGES,
  FEATURED_LANGUAGES,
  MORE_LANGUAGES,
  RTL_LANGUAGES,
} from "../types";
import type { SavedItem, TranslationDirection, TranslationResult } from "../types";
import {
  copyToClipboard,
  countWords,
  createId,
  hasRtlScript,
  hasUrduScript,
  makeItemTitle,
  mapLegacyDirection,
} from "../utils/studio";
import { WHATSAPP_URL } from "./WhatsAppButton";

interface TranslatorToolProps {
  initialItem?: SavedItem | null;
  prefillText?: string;
  prefillFrom?: string;
  prefillTo?: string;
  prefillDirection?: TranslationDirection;
  onSaveItem: (item: SavedItem) => void;
  onSendToWriter: (text: string) => void;
  onClearInitial: () => void;
}

const STYLES = ["Natural", "Formal", "Business", "Literary"];

const URDU_KEYS = [
  "ا", "آ", "ب", "پ", "ت", "ٹ", "ث", "ج", "چ", "ح", "خ", "د", "ڈ", "ذ",
  "ر", "ڑ", "ز", "ژ", "س", "ش", "ص", "ض", "ط", "ظ", "ع", "غ", "ف", "ق",
  "ک", "گ", "ل", "م", "ن", "ں", "و", "ہ", "ھ", "ء", "ی", "ے", "۔", "،", "؟",
];

const SAMPLE_PRESETS: { label: string; from: string; to: string; text: string }[] = [
  {
    label: "Urdu → English",
    from: "Urdu",
    to: "English",
    text: "آپ کی ای میل کا شکریہ۔ ہم کل صبح دس بجے تک حتمی رپورٹ ارسال کر دیں گے۔",
  },
  {
    label: "English → Urdu",
    from: "English",
    to: "Urdu",
    text: "We are pleased to share our project proposal outlining the timeline, deliverables, and transparent pricing for your website redesign.",
  },
  {
    label: "Roman Urdu → English",
    from: "Roman Urdu",
    to: "English",
    text: "Aap ka order confirm ho gaya hai aur 3 se 5 working days mein aap ke address par deliver kar diya jaye ga.",
  },
  {
    label: "English → Arabic",
    from: "English",
    to: "Arabic",
    text: "Thank you for reaching out. We look forward to building a successful partnership with your team.",
  },
  {
    label: "Hindi → French",
    from: "Hindi",
    to: "French",
    text: "नमस्ते, क्या आप मुझे कल की मीटिंग का समय बता सकते हैं?",
  },
];

function getPlaceholder(fromLanguage: string): string {
  switch (fromLanguage) {
    case "Urdu":
      return "یہاں اردو متن لکھیں یا پیسٹ کریں...";
    case "Roman Urdu":
      return "Yahan Roman Urdu likhein (e.g. Kal meeting 11 baje hogi)...";
    case "Arabic":
      return "اكتب أو الصق النص العربي هنا...";
    case "Pashto":
      return "دلته پښتو متن ولیکئ یا پیسټ کړئ...";
    case "Hindi":
      return "यहाँ हिंदी में टेक्स्ट लिखें या पेस्ट करें...";
    case "Chinese":
      return "在此输入或粘贴中文文本...";
    case "Auto-detect":
      return "Enter or paste text in any language...";
    default:
      return `Enter ${fromLanguage} text to translate...`;
  }
}

export function TranslatorTool({
  initialItem,
  prefillText,
  prefillFrom,
  prefillTo,
  prefillDirection,
  onSaveItem,
  onSendToWriter,
  onClearInitial,
}: TranslatorToolProps) {
  const [fromLanguage, setFromLanguage] = useState<string>("Urdu");
  const [toLanguage, setToLanguage] = useState<string>("English");
  const [style, setStyle] = useState("Natural");
  const [sourceText, setSourceText] = useState("");
  const [result, setResult] = useState<TranslationResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [showKeyboard, setShowKeyboard] = useState(false);

  useEffect(() => {
    if (initialItem && initialItem.kind === "translator") {
      setSourceText(initialItem.prompt);
      if (initialItem.meta.fromLanguage && initialItem.meta.toLanguage) {
        setFromLanguage(initialItem.meta.fromLanguage);
        setToLanguage(initialItem.meta.toLanguage);
      } else {
        const mapped = mapLegacyDirection(initialItem.meta.direction);
        setFromLanguage(mapped.fromLanguage);
        setToLanguage(mapped.toLanguage);
      }
      if (initialItem.meta.style) setStyle(initialItem.meta.style);
      setResult({
        translation: initialItem.output,
        transliteration: initialItem.meta.transliteration || "",
        literalMeaning: initialItem.meta.literalMeaning || "",
        toneNote: initialItem.meta.toneNote || "",
        alternatives: initialItem.meta.alternatives || [],
      });
      setError("");
      onClearInitial();
    } else if (prefillText) {
      setSourceText(prefillText);
      if (prefillFrom && prefillTo) {
        setFromLanguage(prefillFrom);
        setToLanguage(prefillTo);
      } else if (prefillDirection) {
        const mapped = mapLegacyDirection(prefillDirection);
        setFromLanguage(mapped.fromLanguage);
        setToLanguage(mapped.toLanguage);
      }
      setResult(null);
      setError("");
      onClearInitial();
    }
  }, [initialItem, prefillText, prefillFrom, prefillTo, prefillDirection, onClearInitial]);

  const sourceIsUrdu = fromLanguage === "Urdu";
  const sourceIsArabicScript =
    ARABIC_SCRIPT_LANGUAGES.has(fromLanguage) ||
    (fromLanguage === "Auto-detect" && hasUrduScript(sourceText));
  const sourceIsRtl =
    RTL_LANGUAGES.has(fromLanguage) ||
    (fromLanguage === "Auto-detect" && hasRtlScript(sourceText));

  const targetIsArabicScript =
    ARABIC_SCRIPT_LANGUAGES.has(toLanguage) ||
    hasUrduScript(result?.translation || "");
  const targetIsRtl =
    RTL_LANGUAGES.has(toLanguage) ||
    hasRtlScript(result?.translation || "");

  const pairLabel = `${fromLanguage} → ${toLanguage}`;
  const isUrduTranslit = toLanguage === "Urdu" || (fromLanguage === "Urdu" && toLanguage === "English");

  function handleSwapLanguages() {
    if (fromLanguage === "Auto-detect") return;
    const prevFrom = fromLanguage;
    const prevTo = toLanguage;
    setFromLanguage(prevTo);
    setToLanguage(prevFrom);
    if (result?.translation) {
      setSourceText(result.translation);
      setResult(null);
    }
    setError("");
  }

  async function handleTranslate(e?: React.FormEvent) {
    e?.preventDefault();
    if (!sourceText.trim()) {
      setError("Please enter some text to translate.");
      return;
    }

    setLoading(true);
    setError("");
    setSavedNotice(false);

    try {
      const res = await fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: sourceText.trim(),
          fromLanguage,
          toLanguage,
          style,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Translation failed.");
      }
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not complete translation.");
    } finally {
      setLoading(false);
    }
  }

  async function handleCopy() {
    if (!result?.translation) return;
    const ok = await copyToClipboard(result.translation);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  }

  function handleSave() {
    if (!result?.translation) return;
    const item: SavedItem = {
      id: createId(),
      kind: "translator",
      title: makeItemTitle(sourceText, `${pairLabel} Translation`),
      prompt: sourceText.trim(),
      output: result.translation,
      meta: {
        fromLanguage,
        toLanguage,
        style,
        language: toLanguage,
        transliteration: result.transliteration,
        literalMeaning: result.literalMeaning,
        toneNote: result.toneNote,
        alternatives: result.alternatives,
      },
      wordCount: countWords(result.translation),
      favorite: false,
      createdAt: new Date().toISOString(),
    };
    onSaveItem(item);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2200);
  }

  function appendUrduChar(char: string) {
    setSourceText((prev) => prev + char);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-navy-900">
            AI Multilingual Translator
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Translate naturally between Urdu, English, Roman Urdu, Hindi, Arabic, Chinese, Punjabi, Pashto, and world languages with register control.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setSourceText("");
            setResult(null);
            setError("");
            setSavedNotice(false);
          }}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-navy-900 transition-colors cursor-pointer self-start sm:self-auto whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-4 h-4" />
          Clear
        </button>
      </div>

      {/* Presets */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-slate-500 mr-1">Samples:</span>
        {SAMPLE_PRESETS.map((sample) => (
          <button
            key={sample.label}
            type="button"
            onClick={() => {
              setFromLanguage(sample.from);
              setToLanguage(sample.to);
              setSourceText(sample.text);
              setResult(null);
              setError("");
            }}
            className="px-3 py-1.5 text-xs font-medium bg-slate-100 text-slate-700 hover:bg-blue-50 hover:text-blue-800 rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {sample.label}
          </button>
        ))}
      </div>

      {/* Main Translator Card */}
      <form onSubmit={handleTranslate} className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        {/* Controls Bar */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200 bg-ice-50/70 flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-wrap items-end gap-2 sm:gap-3">
            <div className="flex flex-col gap-1">
              <label htmlFor="from-language-select" className="text-[11px] font-semibold text-slate-500">
                From Language
              </label>
              <select
                id="from-language-select"
                aria-label="From Language"
                value={fromLanguage}
                onChange={(e) => {
                  setFromLanguage(e.target.value);
                  setResult(null);
                }}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-navy-900 focus:border-blue-600 focus:outline-none min-w-[148px]"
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
              onClick={handleSwapLanguages}
              disabled={fromLanguage === "Auto-detect"}
              title={fromLanguage === "Auto-detect" ? "Select a specific From Language to swap" : "Swap languages"}
              aria-label="Swap languages"
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 bg-white text-slate-700 hover:border-blue-400 hover:text-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeftRight className="w-4 h-4" />
            </button>

            <div className="flex flex-col gap-1">
              <label htmlFor="to-language-select" className="text-[11px] font-semibold text-slate-500">
                To Language
              </label>
              <select
                id="to-language-select"
                aria-label="To Language"
                value={toLanguage}
                onChange={(e) => {
                  setToLanguage(e.target.value);
                  setResult(null);
                }}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-navy-900 focus:border-blue-600 focus:outline-none min-w-[148px]"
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

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500">Style:</span>
            <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg overflow-x-auto">
              {STYLES.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStyle(s)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    style === s
                      ? "bg-blue-700 text-white"
                      : "text-slate-600 hover:text-navy-900"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Dual Translation Panes */}
        <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
          {/* Source Pane */}
          <div className="p-5 sm:p-6 flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <label htmlFor="translator-source" className="text-xs font-semibold text-slate-600">
                {fromLanguage}
              </label>
              {sourceIsUrdu && (
                <button
                  type="button"
                  onClick={() => setShowKeyboard((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-900 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Keyboard className="w-3.5 h-3.5" />
                  {showKeyboard ? "Hide Urdu Keys" : "Urdu Keys"}
                </button>
              )}
            </div>

            <textarea
              id="translator-source"
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              dir={sourceIsRtl ? "rtl" : "ltr"}
              rows={7}
              placeholder={getPlaceholder(fromLanguage)}
              className={`w-full flex-1 bg-transparent text-slate-900 placeholder:text-slate-400 focus:outline-none resize-none ${
                sourceIsArabicScript ? "font-urdu text-xl" : "text-base leading-relaxed"
              }`}
            />

            {sourceIsUrdu && showKeyboard && (
              <div className="mt-4 pt-4 border-t border-slate-100">
                <div className="flex flex-wrap gap-1.5 justify-end" dir="rtl">
                  {URDU_KEYS.map((ch) => (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => appendUrduChar(ch)}
                      className="font-urdu w-9 h-9 flex items-center justify-center rounded-md border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-400 text-base text-navy-900 transition-colors cursor-pointer"
                    >
                      {ch}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => appendUrduChar(" ")}
                    className="px-3 h-9 rounded-md border border-slate-200 bg-slate-50 hover:bg-blue-50 text-xs font-medium text-slate-700 cursor-pointer"
                  >
                    Space
                  </button>
                  <button
                    type="button"
                    onClick={() => setSourceText((prev) => prev.slice(0, -1))}
                    className="px-3 h-9 rounded-md border border-slate-200 bg-slate-50 hover:bg-red-50 hover:text-red-700 text-xs font-medium text-slate-700 cursor-pointer"
                  >
                    Backspace
                  </button>
                </div>
              </div>
            )}

            <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-slate-500 tabular-nums">
                {sourceText.length} characters
              </span>
              <button
                type="submit"
                disabled={loading || !sourceText.trim()}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Translating…
                  </>
                ) : (
                  "Translate"
                )}
              </button>
            </div>
          </div>

          {/* Target Pane */}
          <div className="p-5 sm:p-6 flex flex-col bg-slate-50/40">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-slate-600">{toLanguage}</span>
              {result?.translation && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-blue-700 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-blue-700" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? "Copied" : "Copy"}
                  </button>
                  <button
                    type="button"
                    onClick={handleSave}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-900 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {savedNotice ? <BookmarkCheck className="w-3.5 h-3.5" /> : <BookmarkPlus className="w-3.5 h-3.5" />}
                    {savedNotice ? "Saved" : "Save"}
                  </button>
                </div>
              )}
            </div>

            <div className="flex-1 min-h-[200px]">
              {error ? (
                <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
                  {error}
                </p>
              ) : loading ? (
                <div className="space-y-3 py-2">
                  <div className="h-5 bg-slate-200/70 rounded w-11/12 animate-pulse" />
                  <div className="h-5 bg-slate-200/70 rounded w-4/5 animate-pulse" />
                  <div className="h-4 bg-slate-200/50 rounded w-1/2 animate-pulse mt-4" />
                </div>
              ) : result ? (
                <div className="space-y-5">
                  <p
                    dir={targetIsRtl ? "rtl" : "ltr"}
                    className={`text-navy-900 ${
                      targetIsArabicScript ? "font-urdu text-2xl" : "text-lg leading-relaxed font-medium"
                    }`}
                  >
                    {result.translation}
                  </p>

                  {result.transliteration && (
                    <div className="pt-3 border-t border-slate-200/80">
                      <p className="text-xs font-medium text-slate-500 mb-1">
                        {isUrduTranslit ? "Roman Urdu transliteration" : "Transliteration"}
                      </p>
                      <p className="text-sm text-slate-700 leading-relaxed">{result.transliteration}</p>
                    </div>
                  )}

                  {(result.toneNote || result.literalMeaning) && (
                    <div className="pt-3 border-t border-slate-200/80 space-y-2 text-xs text-slate-600">
                      {result.toneNote && (
                        <p>
                          <span className="font-semibold text-navy-900">Register:</span> {result.toneNote}
                        </p>
                      )}
                      {result.literalMeaning && (
                        <p>
                          <span className="font-semibold text-navy-900">Nuance:</span> {result.literalMeaning}
                        </p>
                      )}
                    </div>
                  )}

                  {result.alternatives && result.alternatives.length > 0 && (
                    <div className="pt-3 border-t border-slate-200/80">
                      <p className="text-xs font-medium text-slate-500 mb-2">Alternative phrasings</p>
                      <ul className="space-y-1.5">
                        {result.alternatives.map((alt, i) => (
                          <li
                            key={`${i}-${alt.slice(0, 12)}`}
                            dir={targetIsRtl ? "rtl" : "ltr"}
                            className={`text-sm text-slate-700 bg-white border border-slate-200 rounded-lg px-3 py-2 ${
                              targetIsArabicScript ? "font-urdu text-base" : ""
                            }`}
                          >
                            {alt}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-sm text-slate-400">
                  Your translation, transliteration, and register notes will appear here.
                </p>
              )}
            </div>

            {result?.translation && !loading && (
              <div className="mt-4 pt-4 border-t border-slate-200/80 flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => onSendToWriter(result.translation)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-900 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Continue in AI Writer
                </button>
              </div>
            )}
          </div>
        </div>
      </form>

      <p className="text-center text-sm text-slate-600">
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
  );
}
