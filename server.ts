import "dotenv/config";
import express from "express";
import type { Request, Response } from "express";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = "gemini-helium";

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    throw new Error("GEMINI_API_KEY is not configured. Please check Settings > Secrets.");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

function extractErrorMessage(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes("GEMINI_API_KEY is not configured")) {
    return {
      status: 500,
      message: "API key is not configured yet. Please check Settings > Secrets.",
    };
  }
  if (raw.includes("API_KEY_INVALID") || raw.includes("PERMISSION_DENIED") || raw.includes("403")) {
    return {
      status: 403,
      message: "Gemini API key was rejected. Please verify your key in Settings > Secrets.",
    };
  }
  if (raw.includes("RESOURCE_EXHAUSTED") || raw.includes("429")) {
    return {
      status: 429,
      message: "Rate limit reached for the free tier. Please wait a moment and try again.",
    };
  }
  return {
    status: 500,
    message: raw.length > 220 ? "The AI service encountered an error. Please try again." : raw,
  };
}

function initSSE(res: Response) {
  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();
}

function sendSSE(res: Response, payload: Record<string, unknown>) {
  res.write(`data: ${JSON.stringify(payload)}\n\n`);
}

async function callWithRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient = msg.includes("503") || msg.includes("500") || msg.includes("UNAVAILABLE") || msg.includes("DEADLINE");
      if (!isTransient || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
    }
  }
  throw lastError;
}

function clampString(val: unknown, maxLen: number): string {
  if (typeof val !== "string") return "";
  return val.trim().slice(0, maxLen);
}

const app = express();
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_req: Request, res: Response) => {
  res.json({
    ok: true,
    service: "Hasnain AI Studio",
    configured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== "MY_GEMINI_API_KEY"),
  });
});

// 1. AI Writing Tool (SSE Streaming)
app.post("/api/writer", async (req: Request, res: Response) => {
  const prompt = clampString(req.body?.prompt, 6000);
  const mode = clampString(req.body?.mode, 80) || "Article";
  const tone = clampString(req.body?.tone, 60) || "Professional";
  const length = clampString(req.body?.length, 40) || "Medium";
  const language = clampString(req.body?.language, 60) || "English";
  const audience = clampString(req.body?.audience, 60) || "International";
  const action = clampString(req.body?.action, 60);
  const existingText = clampString(req.body?.existingText, 12000);

  if (!prompt && !existingText) {
    res.status(400).json({ error: "Please enter a topic or text to work with." });
    return;
  }

  let lengthGuide = "around 250 to 400 words";
  if (length === "Short") lengthGuide = "concise, around 100 to 160 words";
  if (length === "Detailed") lengthGuide = "thorough and well-structured, around 550 to 800 words";

  let audienceGuide = "globally accessible international readers";
  if (audience === "Pakistan") {
    audienceGuide = "Pakistani readers (using locally relevant idioms, currency PKR when appropriate, and culturally natural framing)";
  } else if (audience === "Both") {
    audienceGuide = "both Pakistani and international readers clearly and naturally";
  }

  const languageGuide =
    language === "Urdu"
      ? "Write strictly in natural, fluent, grammatically correct Urdu script (Nastaliq-friendly phrasing). Do not mix unnecessary English unless technical terms require it."
      : language === "Roman Urdu"
        ? "Write in natural, clear Roman Urdu using standard everyday Pakistani spelling."
        : language === "Bilingual"
          ? "Provide the main draft in clear English first, followed by a clean Urdu script version separated by a heading."
          : "Write in clear, natural English.";

  const systemInstruction = [
    "You are the writing engine inside Hasnain AI Studio, a polished productivity workspace for Pakistani and international users.",
    `Writing format: ${mode}.`,
    `Tone: ${tone}.`,
    `Target length: ${lengthGuide}.`,
    `Target audience: ${audienceGuide}.`,
    `Language instruction: ${languageGuide}`,
    "Output clean, ready-to-use text without preamble like 'Sure, here is your draft'. Use clear headings or paragraph breaks where helpful. Do not use excessive markdown clutter or decorative emojis.",
  ].join(" ");

  let userInput = prompt;
  if (action && existingText) {
    const actionInstructions: Record<string, string> = {
      shorter: "Rewrite the following text to be significantly more concise while preserving every key point:",
      formal: "Rewrite the following text in a more polished, formal, and executive tone:",
      friendly: "Rewrite the following text so it feels warmer, clearer, and more approachable:",
      grammar: "Proofread and polish the grammar, spelling, punctuation, and sentence flow of the following text while keeping the author's meaning:",
    };
    userInput = `${actionInstructions[action] || "Improve the following text:"}\n\n${existingText}`;
  } else if (mode === "Rewrite & Polish") {
    userInput = `Rewrite and polish the following text clearly:\n\n${prompt}`;
  } else if (mode === "Summarize") {
    userInput = `Summarize the following text clearly with key takeaways:\n\n${prompt}`;
  }

  initSSE(res);

  try {
    const ai = createGeminiClient();
    const stream = await callWithRetry(() =>
      ai.interactions.create({
        model: MODEL_NAME,
        system_instruction: systemInstruction,
        input: userInput,
        stream: true,
        store: false,
      })
    );

    let fullText = "";
    for await (const event of stream) {
      if (event.event_type === "step.delta" && event.delta.type === "text" && event.delta.text) {
        fullText += event.delta.text;
        sendSSE(res, { type: "delta", text: event.delta.text });
      }
    }

    sendSSE(res, { type: "done", text: fullText });
    res.end();
  } catch (err) {
    const { message } = extractErrorMessage(err);
    sendSSE(res, { type: "error", error: message });
    res.end();
  }
});

// 2. Multilingual Translator (Structured JSON via response_format)
app.post("/api/translate", async (req: Request, res: Response) => {
  const text = clampString(req.body?.text, 6000);
  const direction = clampString(req.body?.direction, 40);
  const style = clampString(req.body?.style, 40) || "Natural";

  const legacyMap: Record<string, { from: string; to: string }> = {
    "ur-to-en": { from: "Urdu", to: "English" },
    "en-to-ur": { from: "English", to: "Urdu" },
    "roman-ur-to-en": { from: "Roman Urdu", to: "English" },
    "en-to-roman-ur": { from: "English", to: "Roman Urdu" },
  };
  const fallback = legacyMap[direction] || legacyMap["ur-to-en"];

  const fromLanguage = clampString(req.body?.fromLanguage, 60) || fallback.from;
  const toLanguage = clampString(req.body?.toLanguage, 60) || fallback.to;

  if (!text) {
    res.status(400).json({ error: "Please enter text to translate." });
    return;
  }

  const styleMap: Record<string, string> = {
    Natural: "Idiomatic, everyday natural phrasing that sounds native.",
    Formal: "Formal, respectful, official phrasing suitable for letters, government, or academic documents.",
    Business: "Crisp, courteous professional phrasing suitable for client emails, proposals, and corporate communication.",
    Literary: "Eloquent, expressive phrasing honoring the emotional weight and poetic nuance of the source.",
  };

  const sourceDesc =
    fromLanguage === "Auto-detect"
      ? "Auto-detect the source language of the input text"
      : fromLanguage === "Roman Urdu"
        ? "Translate from Roman Urdu (Urdu written in the Latin alphabet as commonly used in Pakistan)"
        : fromLanguage === "Urdu"
          ? "Translate from Urdu (Urdu script, or Roman Urdu if entered)"
          : `Translate from ${fromLanguage}`;

  const targetDesc =
    toLanguage === "Roman Urdu"
      ? "into natural everyday Roman Urdu written in the Latin alphabet as used in Pakistan."
      : toLanguage === "Urdu"
        ? "into fluent, natural, grammatically sound Urdu script."
        : toLanguage === "Punjabi"
          ? "into natural, fluent Punjabi (use Shahmukhi/Gurmukhi matching the user context, defaulting to natural Shahmukhi Urdu script when translating from Urdu/Roman Urdu or Gurmukhi when translating from Hindi, otherwise clear standard Punjabi)."
          : `into natural, accurate, fluent ${toLanguage} using its standard native script.`;

  const systemInstruction = [
    "You are an expert multilingual translator working inside Hasnain AI Studio.",
    `${sourceDesc} ${targetDesc}`,
    fromLanguage === toLanguage && fromLanguage !== "Auto-detect"
      ? "Since the source and target language are the same, refine and polish the text naturally in the requested style while preserving its exact meaning."
      : "",
    `Style register: ${styleMap[style] || styleMap.Natural}`,
    "Preserve names, numbers, dates, and cultural nuance accurately.",
    "In `transliteration`, provide a clean Latin/Roman transliteration of the translated output when the target language uses a non-Latin script (for example: Roman Urdu for Urdu, Pinyin for Chinese, Romanized Hindi/Arabic/Punjabi/Pashto/Bengali/Tamil/etc.). If the target uses Latin script and the source uses a non-Latin script, provide a clean Roman transliteration of the source text. Otherwise return an empty string.",
    "In `literalMeaning`, briefly explain any idiom or cultural phrase if relevant, or return an empty string if the translation is straightforward.",
    "In `toneNote`, provide one short sentence noting the register and best use case (e.g., polite client email, official letter, everyday conversation).",
    "In `alternatives`, return 1 or 2 alternate valid phrasings in the target language for variety.",
  ]
    .filter(Boolean)
    .join(" ");

  try {
    const ai = createGeminiClient();
    const interaction = await callWithRetry(() =>
      ai.interactions.create({
        model: MODEL_NAME,
        system_instruction: systemInstruction,
        input: text,
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              translation: {
                type: "string",
                description: "The primary accurate translation in the target language.",
              },
              transliteration: {
                type: "string",
                description: "Clean Roman/Latin transliteration when a non-Latin script is involved, otherwise empty string.",
              },
              literalMeaning: {
                type: "string",
                description: "Short note on literal or idiomatic nuance when helpful, otherwise empty string.",
              },
              toneNote: {
                type: "string",
                description: "Brief note on the register and best usage context.",
              },
              alternatives: {
                type: "array",
                items: { type: "string" },
                description: "Up to two natural alternative translations in the target language.",
              },
            },
            required: ["translation", "transliteration", "literalMeaning", "toneNote", "alternatives"],
          },
        },
      })
    );

    const raw = interaction.output_text?.trim();
    if (!raw) {
      res.status(502).json({ error: "No translation was returned. Please try again." });
      return;
    }

    const parsed = JSON.parse(raw);
    res.json({
      translation: String(parsed.translation || ""),
      transliteration: String(parsed.transliteration || ""),
      literalMeaning: String(parsed.literalMeaning || ""),
      toneNote: String(parsed.toneNote || ""),
      alternatives: Array.isArray(parsed.alternatives)
        ? parsed.alternatives.slice(0, 2).map((item: unknown) => String(item))
        : [],
    });
  } catch (err) {
    const { status, message } = extractErrorMessage(err);
    res.status(status).json({ error: message });
  }
});

// 3. AI Content Generator (SSE Streaming)
app.post("/api/content", async (req: Request, res: Response) => {
  const topic = clampString(req.body?.topic, 4000);
  const format = clampString(req.body?.format, 80) || "LinkedIn Post";
  const market = clampString(req.body?.market, 60) || "Both";
  const language = clampString(req.body?.language, 60) || "English";
  const tone = clampString(req.body?.tone, 60) || "Professional";
  const keywords = clampString(req.body?.keywords, 400);
  const cta = clampString(req.body?.cta, 240);
  const variations = Math.min(3, Math.max(1, Number(req.body?.variations) || 2));

  if (!topic) {
    res.status(400).json({ error: "Please describe the topic, product, or campaign." });
    return;
  }

  const marketGuide =
    market === "Pakistan"
      ? "Tailor specifically for Pakistani audiences (local context, cultural relevance, PKR pricing norms when relevant)."
      : market === "International"
        ? "Tailor for a global international audience with universal clarity and phrasing."
        : "Make the copy relatable and polished for both Pakistani and international audiences.";

  const languageGuide =
    language === "Urdu"
      ? "Write strictly in natural, engaging Urdu script."
      : language === "Roman Urdu"
        ? "Write in natural, crisp Roman Urdu suitable for modern Pakistani social platforms."
        : language === "Bilingual"
          ? "Provide an English version followed by a crisp Urdu script version for each variation."
          : "Write in clear, modern English.";

  const systemInstruction = [
    "You are a senior digital copywriter inside Hasnain AI Studio.",
    `Content format: ${format}.`,
    `Number of distinct variations to write: ${variations}. Label them clearly as "Option 1", "Option 2", etc.`,
    `Tone: ${tone}.`,
    marketGuide,
    languageGuide,
    keywords ? `Naturally weave in these keywords: ${keywords}.` : "",
    cta ? `End each variation with a natural call-to-action inspired by: ${cta}.` : "",
    "Avoid generic hype words like 'unlock', 'supercharge', 'revolutionize', or 'game-changer'. Produce ready-to-publish, authentic copy with clean spacing.",
  ]
    .filter(Boolean)
    .join(" ");

  initSSE(res);

  try {
    const ai = createGeminiClient();
    const stream = await callWithRetry(() =>
      ai.interactions.create({
        model: MODEL_NAME,
        system_instruction: systemInstruction,
        input: topic,
        stream: true,
        store: false,
      })
    );

    let fullText = "";
    for await (const event of stream) {
      if (event.event_type === "step.delta" && event.delta.type === "text" && event.delta.text) {
        fullText += event.delta.text;
        sendSSE(res, { type: "delta", text: event.delta.text });
      }
    }

    sendSSE(res, { type: "done", text: fullText });
    res.end();
  } catch (err) {
    const { message } = extractErrorMessage(err);
    sendSSE(res, { type: "error", error: message });
    res.end();
  }
});

// 4. Optional waitlist confirmation endpoint (validates email cleanly)
app.post("/api/waitlist", (req: Request, res: Response) => {
  const email = clampString(req.body?.email, 160).toLowerCase();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    res.status(400).json({ error: "Please enter a valid email address." });
    return;
  }
  res.json({ ok: true, email, message: "You are on the early-access list for Hasnain AI Studio Pro." });
});

async function startServer() {
  const isProd = process.env.NODE_ENV === "production";

  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("*", (_req: Request, res: Response) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Hasnain AI Studio running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
