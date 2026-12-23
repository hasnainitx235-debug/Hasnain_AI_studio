import { useState } from "react";
import { FileText, Languages, Layers } from "lucide-react";

interface StudioImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel: string;
  fallbackKind?: "writer" | "translator" | "content" | "hero";
}

export function StudioImage({
  src,
  alt,
  className = "",
  fallbackLabel,
  fallbackKind = "hero",
}: StudioImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    const Icon =
      fallbackKind === "writer"
        ? FileText
        : fallbackKind === "translator"
          ? Languages
          : Layers;

    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-blue-50 via-white to-sky-100 text-blue-900 p-8 ${className}`}
        role="img"
        aria-label={alt}
      >
        <Icon className="w-10 h-10 text-blue-700 mb-3" strokeWidth={1.5} />
        <span className="font-display text-sm font-semibold text-center text-slate-800">
          {fallbackLabel}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
