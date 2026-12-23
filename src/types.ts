export type ViewId = "home" | "dashboard" | "writer" | "translator" | "content";

export type ToolKind = "writer" | "translator" | "content";

export type LanguageOption = "English" | "Urdu" | "Roman Urdu" | "Bilingual";

export type AudienceOption = "Pakistan" | "International" | "Both";

export const FEATURED_LANGUAGES = [
  "Urdu",
  "English",
  "Roman Urdu",
  "Hindi",
  "Arabic",
  "Chinese",
  "Punjabi",
  "Pashto",
  "Turkish",
  "French",
  "German",
  "Spanish",
  "Bengali",
  "Tamil",
] as const;

export const MORE_LANGUAGES = [
  "Persian",
  "Portuguese",
  "Russian",
  "Japanese",
  "Korean",
  "Italian",
  "Dutch",
  "Indonesian",
  "Malay",
  "Thai",
  "Vietnamese",
  "Sindhi",
  "Saraiki",
  "Kashmiri",
  "Gujarati",
  "Marathi",
  "Telugu",
  "Malayalam",
  "Polish",
  "Swedish",
  "Greek",
  "Hebrew",
  "Swahili",
  "Filipino",
  "Ukrainian",
  "Romanian",
  "Czech",
  "Hungarian",
  "Finnish",
  "Danish",
  "Norwegian",
  "Nepali",
  "Sinhala",
  "Burmese",
  "Somali",
  "Uzbek",
  "Kazakh",
  "Azerbaijani",
] as const;

export const ALL_TRANSLATION_LANGUAGES: readonly string[] = [
  ...FEATURED_LANGUAGES,
  ...MORE_LANGUAGES,
];

export const ARABIC_SCRIPT_LANGUAGES = new Set([
  "Urdu",
  "Arabic",
  "Pashto",
  "Persian",
  "Sindhi",
  "Saraiki",
  "Kashmiri",
]);

export const RTL_LANGUAGES = new Set([
  ...ARABIC_SCRIPT_LANGUAGES,
  "Hebrew",
]);

export type TranslationDirection =
  | "ur-to-en"
  | "en-to-ur"
  | "roman-ur-to-en"
  | "en-to-roman-ur";

export interface TranslationResult {
  translation: string;
  transliteration: string;
  literalMeaning: string;
  toneNote: string;
  alternatives: string[];
}

export interface SavedItem {
  id: string;
  kind: ToolKind;
  title: string;
  prompt: string;
  output: string;
  meta: {
    mode?: string;
    tone?: string;
    language?: string;
    audience?: string;
    direction?: TranslationDirection;
    fromLanguage?: string;
    toLanguage?: string;
    style?: string;
    format?: string;
    transliteration?: string;
    literalMeaning?: string;
    toneNote?: string;
    alternatives?: string[];
  };
  wordCount: number;
  favorite: boolean;
  createdAt: string;
}

export interface StudioPreferences {
  defaultLanguage: LanguageOption;
  defaultAudience: AudienceOption;
  displayName: string;
}

export const STUDIO_IMAGES = {
  hero: "/src/assets/images/hero_studio_desk_1797867216143.jpg",
  writer: "/src/assets/images/tool_writer_workspace_1797867215102.jpg",
  translator: "/src/assets/images/tool_translator_bridge_1797867215548.jpg",
  content: "/src/assets/images/tool_content_studio_1797867214553.jpg",
} as const;
