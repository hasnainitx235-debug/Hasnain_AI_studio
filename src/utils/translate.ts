import type { TranslationResult } from "../types";

export const TRANSLATION_ERROR_MESSAGE = "Translation failed, please try again";

export const MYMEMORY_LANG_CODES: Record<string, string> = {
  "Auto-detect": "autodetect",
  Urdu: "ur",
  English: "en",
  "Roman Urdu": "ur",
  Hindi: "hi",
  Arabic: "ar",
  Chinese: "zh-CN",
  Punjabi: "pa",
  Pashto: "ps",
  Turkish: "tr",
  French: "fr",
  German: "de",
  Spanish: "es",
  Bengali: "bn",
  Tamil: "ta",
  Persian: "fa",
  Portuguese: "pt",
  Russian: "ru",
  Japanese: "ja",
  Korean: "ko",
  Italian: "it",
  Dutch: "nl",
  Indonesian: "id",
  Malay: "ms",
  Thai: "th",
  Vietnamese: "vi",
  Sindhi: "sd",
  Saraiki: "skr",
  Kashmiri: "ks",
  Gujarati: "gu",
  Marathi: "mr",
  Telugu: "te",
  Malayalam: "ml",
  Polish: "pl",
  Swedish: "sv",
  Greek: "el",
  Hebrew: "he",
  Swahili: "sw",
  Filipino: "tl",
  Ukrainian: "uk",
  Romanian: "ro",
  Czech: "cs",
  Hungarian: "hu",
  Finnish: "fi",
  Danish: "da",
  Norwegian: "no",
  Nepali: "ne",
  Sinhala: "si",
  Burmese: "my",
  Somali: "so",
  Uzbek: "uz",
  Kazakh: "kk",
  Azerbaijani: "az",
};

export function getMyMemoryLangCode(language: string): string {
  return MYMEMORY_LANG_CODES[language] || language.trim().toLowerCase() || "en";
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&#x2F;/g, "/")
    .replace(/&nbsp;/g, " ");
}

function splitIntoChunks(text: string, maxBytes = 420): string[] {
  const encoder = new TextEncoder();
  if (encoder.encode(text).length <= maxBytes) {
    return [text];
  }

  const sentences = text.split(/(?<=[.!?۔؟\n])\s+/);
  const chunks: string[] = [];
  let current = "";

  for (const sentence of sentences) {
    const candidate = current ? `${current} ${sentence}` : sentence;
    if (encoder.encode(candidate).length <= maxBytes) {
      current = candidate;
      continue;
    }

    if (current) {
      chunks.push(current);
      current = "";
    }

    if (encoder.encode(sentence).length <= maxBytes) {
      current = sentence;
    } else {
      const words = sentence.split(/\s+/);
      let wordChunk = "";
      for (const word of words) {
        const nextWordChunk = wordChunk ? `${wordChunk} ${word}` : word;
        if (encoder.encode(nextWordChunk).length <= maxBytes) {
          wordChunk = nextWordChunk;
        } else {
          if (wordChunk) chunks.push(wordChunk);
          wordChunk = word;
        }
      }
      if (wordChunk) current = wordChunk;
    }
  }

  if (current) chunks.push(current);
  return chunks.length > 0 ? chunks : [text];
}

interface MyMemoryMatch {
  translation?: string;
}

interface MyMemoryResponse {
  responseData?: {
    translatedText?: string;
  };
  responseStatus?: number | string;
  quotaFinished?: boolean;
  matches?: MyMemoryMatch[];
}

async function fetchMyMemoryChunk(
  chunk: string,
  langPair: string
): Promise<{ text: string; alternatives: string[] }> {
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(chunk)}&langpair=${encodeURIComponent(langPair)}`;

  const res = await fetch(url, {
    method: "GET",
    headers: { Accept: "application/json" },
  });

  if (!res.ok) {
    throw new Error(TRANSLATION_ERROR_MESSAGE);
  }

  const rawBody = await res.text();
  let data: MyMemoryResponse;
  try {
    data = JSON.parse(rawBody) as MyMemoryResponse;
  } catch {
    throw new Error(TRANSLATION_ERROR_MESSAGE);
  }

  const statusNum = Number(data?.responseStatus);
  const translatedRaw = data?.responseData?.translatedText;

  if (
    (Number.isFinite(statusNum) && statusNum !== 200) ||
    data?.quotaFinished ||
    typeof translatedRaw !== "string"
  ) {
    throw new Error(TRANSLATION_ERROR_MESSAGE);
  }

  const translated = decodeHtmlEntities(translatedRaw.trim());
  if (
    !translated ||
    translated.toUpperCase().includes("MYMEMORY WARNING") ||
    translated.toUpperCase().includes("QUERY LENGTH LIMIT") ||
    translated.toUpperCase().includes("PLEASE SELECT TWO DISTINCT LANGUAGES")
  ) {
    throw new Error(TRANSLATION_ERROR_MESSAGE);
  }

  const alternatives: string[] = [];
  if (Array.isArray(data.matches)) {
    const seen = new Set<string>([translated.toLowerCase()]);
    for (const match of data.matches) {
      if (typeof match?.translation !== "string") continue;
      const alt = decodeHtmlEntities(match.translation.trim());
      if (
        !alt ||
        seen.has(alt.toLowerCase()) ||
        alt.toUpperCase().includes("MYMEMORY WARNING")
      ) {
        continue;
      }
      seen.add(alt.toLowerCase());
      alternatives.push(alt);
      if (alternatives.length >= 2) break;
    }
  }

  return { text: translated, alternatives };
}

export async function translateWithMyMemory(
  text: string,
  fromLanguage: string,
  toLanguage: string
): Promise<TranslationResult> {
  const trimmed = text.trim();
  if (!trimmed) {
    throw new Error("Please enter some text to translate.");
  }

  const sourceCode = getMyMemoryLangCode(fromLanguage);
  const targetCode = getMyMemoryLangCode(toLanguage);

  if (sourceCode === targetCode) {
    return {
      translation: trimmed,
      transliteration: "",
      literalMeaning: "",
      toneNote: "",
      alternatives: [],
    };
  }

  const langPair = `${sourceCode}|${targetCode}`;
  const chunks = splitIntoChunks(trimmed);

  try {
    const results = await Promise.all(
      chunks.map((chunk) => fetchMyMemoryChunk(chunk, langPair))
    );

    const translation = results.map((r) => r.text).join(" ").trim();
    if (!translation) {
      throw new Error(TRANSLATION_ERROR_MESSAGE);
    }

    return {
      translation,
      transliteration: "",
      literalMeaning: "",
      toneNote: "",
      alternatives: chunks.length === 1 ? results[0].alternatives : [],
    };
  } catch {
    throw new Error(TRANSLATION_ERROR_MESSAGE);
  }
}
