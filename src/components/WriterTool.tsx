import React, { useEffect, useRef, useState } from "react";
import {
  BookmarkCheck,
  BookmarkPlus,
  Check,
  Copy,
  Download,
  Languages,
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

interface WriterToolProps {
  defaultLanguage: LanguageOption;
  defaultAudience: AudienceOption;
  initialItem?: SavedItem | null;
  onSaveItem: (item: SavedItem) => void;
  onSendToTranslator: (text: string) => void;
  onClearInitial: () => void;
}

const MODES = [
  "Article",
  "Email",
  "Essay",
  "Business Proposal",
  "Cover Letter",
  "Blog Outline",
  "Rewrite & Polish",
  "Summarize",
];

const TONES = ["Professional", "Friendly", "Academic", "Persuasive", "Concise"];
const LENGTHS = ["Short", "Medium", "Detailed"];
const LANGUAGES: LanguageOption[] = ["English", "Urdu", "Roman Urdu", "Bilingual"];
const AUDIENCES: AudienceOption[] = ["Both", "Pakistan", "International"];

const STARTER_PROMPTS = [
  {
    label: "Freelance proposal",
    mode: "Business Proposal",
    tone: "Professional",
    audience: "International" as AudienceOption,
    language: "English" as LanguageOption,
    prompt: "Write a clear proposal to a UK e-commerce founder offering Shopify speed optimization and mobile checkout redesign, deliverable in 10 days.",
  },
  {
    label: "Formal Urdu application",
    mode: "Email",
    tone: "Professional",
    audience: "Pakistan" as AudienceOption,
    language: "Urdu" as LanguageOption,
    prompt: "یونیورسٹی کے پرنسپل کے نام تین دن کی بیماری کی چھٹی کے لیے باادب درخواست تحریر کریں۔",
  },
  {
    label: "Student essay outline",
    mode: "Blog Outline",
    tone: "Academic",
    audience: "Both" as AudienceOption,
    language: "English" as LanguageOption,
    prompt: "How affordable digital banking and remote freelancing are changing youth employment across South Asia.",
  },
];

export function WriterTool({
  defaultLanguage,
  defaultAudience,
  initialItem,
  onSaveItem,
  onSendToTranslator,
  onClearInitial,
}: WriterToolProps) {
  const [prompt, setPrompt] = useState("");
  const [mode, setMode] = useState("Article");
  const [tone, setTone] = useState("Professional");
  const [length, setLength] = useState("Medium");
  const [language, setLanguage] = useState<LanguageOption>(defaultLanguage);
  const [audience, setAudience] = useState<AudienceOption>(defaultAudience);

  const [output, setOutput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (initialItem && initialItem.kind === "writer") {
      setPrompt(initialItem.prompt);
      setOutput(initialItem.output);
      if (initialItem.meta.mode) setMode(initialItem.meta.mode);
      if (initialItem.meta.tone) setTone(initialItem.meta.tone);
      if (initialItem.meta.language) setLanguage(initialItem.meta.language as LanguageOption);
      if (initialItem.meta.audience) setAudience(initialItem.meta.audience as AudienceOption);
      setError("");
      onClearInitial();
    }
  }, [initialItem, onClearInitial]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  async function runGeneration(action?: "shorter" | "formal" | "friendly" | "grammar") {
    if (action && !output.trim()) return;
    if (!action && !prompt.trim()) {
      setError("Please describe what you would like to write.");
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError("");
    setSavedNotice(false);
    const previousOutput = output;
    setOutput("");

    try {
      await streamSSE(
        "/api/writer",
        {
          prompt: prompt.trim(),
          mode,
          tone,
          length,
          language,
          audience,
          action,
          existingText: action ? previousOutput : undefined,
        },
        (chunk) => {
          setOutput((prev) => prev + chunk);
        },
        controller.signal
      );
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        // User stopped streaming intentionally
      } else {
        setError(err instanceof Error ? err.message : "Could not generate draft.");
        if (action && previousOutput) {
          setOutput(previousOutput);
        }
      }
    } finally {
      setLoading(false);
    }
  }

  function handleStop() {
    abortRef.current?.abort();
    setLoading(false);
  }

  function handleSave() {
    if (!output.trim()) return;
    const item: SavedItem = {
      id: createId(),
      kind: "writer",
      title: makeItemTitle(prompt || output, `${mode} Draft`),
      prompt: prompt.trim(),
      output: output.trim(),
      meta: { mode, tone, language, audience },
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

  function handleReset() {
    abortRef.current?.abort();
    setPrompt("");
    setOutput("");
    setError("");
    setSavedNotice(false);
  }

  const outputIsUrdu = hasUrduScript(output) && language !== "Bilingual";
  const promptIsUrdu = hasUrduScript(prompt);
  const words = countWords(output);
  const chars = output.length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-navy-900">
            AI Writing Tool
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Draft, rewrite, and polish essays, emails, proposals, and articles in English, Urdu, or Roman Urdu.
          </p>
        </div>
        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-navy-900 transition-colors cursor-pointer self-start sm:self-auto whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-4 h-4" />
          New Draft
        </button>
      </div>

      {/* Starter prompt shortcuts */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-slate-500 mr-1">Try example:</span>
        {STARTER_PROMPTS.map((sample) => (
          <button
            key={sample.label}
            type="button"
            onClick={() => {
              setMode(sample.mode);
              setTone(sample.tone);
              setAudience(sample.audience);
              setLanguage(sample.language);
              setPrompt(sample.prompt);
              setError("");
            }}
            className="px-3 py-1.5 text-xs font-medium bg-slate-100 text-slate-700 hover:bg-blue-50 hover:text-blue-800 rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {sample.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left column: Controls & prompt */}
        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
          <div>
            <label htmlFor="writer-prompt" className="block text-sm font-semibold text-navy-900 mb-2">
              {mode === "Rewrite & Polish" || mode === "Summarize"
                ? "Paste your text"
                : "What would you like to write?"}
            </label>
            <textarea
              id="writer-prompt"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              dir={promptIsUrdu ? "rtl" : "ltr"}
              rows={6}
              placeholder="Example: Write a polite follow-up email to a client who requested a quotation for website design last Tuesday…"
              className={`w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-blue-600 focus:outline-none resize-y ${
                promptIsUrdu ? "font-urdu text-base" : "leading-relaxed"
              }`}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="writer-mode" className="block text-xs font-medium text-slate-600 mb-1.5">
                Format
              </label>
              <select
                id="writer-mode"
                value={mode}
                onChange={(e) => setMode(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {MODES.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="writer-tone" className="block text-xs font-medium text-slate-600 mb-1.5">
                Tone
              </label>
              <select
                id="writer-tone"
                value={tone}
                onChange={(e) => setTone(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {TONES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="writer-language" className="block text-xs font-medium text-slate-600 mb-1.5">
                Output language
              </label>
              <select
                id="writer-language"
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
              <label htmlFor="writer-audience" className="block text-xs font-medium text-slate-600 mb-1.5">
                Audience
              </label>
              <select
                id="writer-audience"
                value={audience}
                onChange={(e) => setAudience(e.target.value as AudienceOption)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {AUDIENCES.map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-600 mb-1.5">Length</span>
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
              {LENGTHS.map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setLength(l)}
                  className={`py-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    length === l
                      ? "bg-white text-navy-900 shadow-sm"
                      : "text-slate-600 hover:text-navy-900"
                  }`}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
              {error}
            </p>
          )}

          <div className="flex items-center gap-3 pt-1">
            {loading ? (
              <button
                type="button"
                onClick={handleStop}
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-slate-800 rounded-lg hover:bg-slate-900 transition-colors cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                Stop Generating
              </button>
            ) : (
              <button
                type="button"
                onClick={() => runGeneration()}
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors cursor-pointer"
              >
                Generate Draft
              </button>
            )}
          </div>
        </section>

        {/* Right column: Output canvas */}
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-2xl flex flex-col min-h-[500px]">
          <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 text-xs text-slate-500 tabular-nums">
              <span className="font-medium text-navy-900">Draft Output</span>
              <span aria-hidden="true">·</span>
              <span>{words} words</span>
              <span aria-hidden="true">·</span>
              <span>{chars} chars</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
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
                onClick={() => downloadTextFile(`hasnain-writer-${Date.now()}.txt`, output)}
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

          <div className="flex-1 p-5 sm:p-6 flex flex-col">
            {loading && !output ? (
              <div className="space-y-3 py-2">
                <div className="flex items-center gap-2 text-sm text-blue-700 mb-4">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Writing your draft…</span>
                </div>
                <div className="h-4 bg-slate-100 rounded w-11/12 animate-pulse" />
                <div className="h-4 bg-slate-100 rounded w-full animate-pulse" />
                <div className="h-4 bg-slate-100 rounded w-5/6 animate-pulse" />
                <div className="h-4 bg-slate-100 rounded w-3/4 animate-pulse" />
              </div>
            ) : output ? (
              <textarea
                value={output}
                onChange={(e) => setOutput(e.target.value)}
                dir={outputIsUrdu ? "rtl" : "ltr"}
                aria-label="Editable generated draft"
                className={`w-full flex-1 min-h-[340px] bg-transparent text-slate-900 focus:outline-none resize-none ${
                  outputIsUrdu ? "font-urdu text-lg" : "text-[15px] leading-relaxed"
                }`}
              />
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center py-12 px-4">
                <p className="font-display text-base font-semibold text-navy-900 mb-1">
                  Your draft will appear here
                </p>
                <p className="text-sm text-slate-500 max-w-sm">
                  Describe your topic, pick a format and language on the left, and click Generate Draft. You can edit the result directly afterwards.
                </p>
              </div>
            )}
          </div>

          {/* Quick refinement toolbar */}
          {output.trim() && !loading && (
            <div className="px-5 py-3 border-t border-slate-200 bg-ice-50/70 rounded-b-2xl flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-slate-500 mr-1">Refine:</span>
                {[
                  { id: "shorter" as const, label: "Make Shorter" },
                  { id: "formal" as const, label: "More Formal" },
                  { id: "friendly" as const, label: "More Friendly" },
                  { id: "grammar" as const, label: "Fix Grammar" },
                ].map((act) => (
                  <button
                    key={act.id}
                    type="button"
                    onClick={() => runGeneration(act.id)}
                    className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:border-blue-400 hover:text-blue-800 rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {act.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => onSendToTranslator(output)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-900 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Languages className="w-3.5 h-3.5" />
                Send to Translator
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
