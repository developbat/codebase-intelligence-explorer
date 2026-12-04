import { useEffect, useState } from "react";

export type AppearanceTheme = "midnight" | "forest" | "sunset" | "mono" | "light" | "standard";
export type AppearanceFontScale = "compact" | "normal" | "large";
export type AppearancePattern = "aurora" | "grid" | "dots" | "waves" | "none";

export interface Appearance {
  theme: AppearanceTheme;
  pattern: AppearancePattern;
  /** Legacy menu density setting; retained when reading old saves. */
  fontScale: AppearanceFontScale;
  /** Content font size in CSS pixels, 16–30. */
  fontSize: number;
}

const STORAGE_KEY = "cie:appearance";

export const APPEARANCE_THEMES: Array<{
  id: AppearanceTheme;
  label: string;
  description: string;
  swatches: string[];
}> = [
  {
    id: "midnight",
    label: "Gece Mavisi",
    description: "Varsayılan koyu mavi arayüz.",
    swatches: ["#070a10", "#0b111a", "#6ea8fe"],
  },
  {
    id: "forest",
    label: "Orman",
    description: "Yeşil tonlu sakin arayüz.",
    swatches: ["#06110d", "#0a1712", "#4ade80"],
  },
  {
    id: "sunset",
    label: "Gün Batımı",
    description: "Sıcak turuncu ve mor tonlar.",
    swatches: ["#120a0a", "#1a0f12", "#fb923c"],
  },
  {
    id: "mono",
    label: "Mono",
    description: "Nötr gri, düşük kontrast.",
    swatches: ["#0a0a0a", "#141414", "#cbd5e1"],
  },
  {
    id: "light",
    label: "Beyaz",
    description: "Açık gri, gündüz arayüzü.",
    swatches: ["#f4f6fb", "#ffffff", "#2563eb"],
  },
  {
    id: "standard",
    label: "Standart",
    description: "Nötr açık gri, klasik IDE görünümü.",
    swatches: ["#e9edf3", "#f8fafc", "#475569"],
  },
];

export const APPEARANCE_FONT_SCALES: Array<{
  id: AppearanceFontScale;
  label: string;
  description: string;
}> = [
  { id: "compact", label: "Küçük", description: "Daha sık, daha küçük menüler." },
  { id: "normal", label: "Normal", description: "Varsayılan yazı boyutu." },
  { id: "large", label: "Büyük", description: "Menü ve içerik yazıları daha okunur." },
];

export const APPEARANCE_PATTERNS: Array<{
  id: AppearancePattern;
  label: string;
  description: string;
}> = [
  { id: "aurora", label: "Aurora", description: "Yumuşak ışık lekeleri." },
  { id: "grid", label: "Izgara", description: "İnce teknik ızgara." },
  { id: "dots", label: "Noktalar", description: "Hafif nokta dokusu." },
  { id: "waves", label: "Dalgalar", description: "Yatay dalga çizgileri." },
  { id: "none", label: "Düz", description: "Arka plan deseni yok." },
];

export const DEFAULT_APPEARANCE: Appearance = {
  theme: "midnight",
  pattern: "aurora",
  fontScale: "normal",
  fontSize: 16,
};

export function readAppearance(): Appearance {
  if (typeof window === "undefined") return DEFAULT_APPEARANCE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_APPEARANCE;
    const parsed = JSON.parse(raw) as Partial<Appearance>;
    const theme = APPEARANCE_THEMES.some((item) => item.id === parsed.theme)
      ? (parsed.theme as AppearanceTheme)
      : DEFAULT_APPEARANCE.theme;
    const pattern = APPEARANCE_PATTERNS.some((item) => item.id === parsed.pattern)
      ? (parsed.pattern as AppearancePattern)
      : DEFAULT_APPEARANCE.pattern;
    const fontScale = ["compact", "normal", "large"].includes(parsed.fontScale ?? "")
      ? (parsed.fontScale as AppearanceFontScale)
      : DEFAULT_APPEARANCE.fontScale;
    const fontSize = Number.isFinite(Number(parsed.fontSize))
      ? Math.max(16, Math.min(30, Math.round(Number(parsed.fontSize))))
      : DEFAULT_APPEARANCE.fontSize;
    return { theme, pattern, fontScale, fontSize };
  } catch {
    return DEFAULT_APPEARANCE;
  }
}

export function applyAppearance(appearance: Appearance): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const lightLike = appearance.theme === "light" || appearance.theme === "standard";
  root.dataset.appTheme = lightLike ? "light" : appearance.theme;
  root.dataset.appPalette = appearance.theme;
  root.dataset.appPattern = appearance.pattern;
  const fontSize = Math.max(16, Math.min(30, Math.round(appearance.fontSize || 16)));
  root.dataset.appFontSize = String(fontSize);
  root.dataset.appFontScale =
    fontSize >= 24 ? "large" : fontSize <= 17 ? "compact" : "normal";
  root.style.setProperty("--content-font-size", `${fontSize}px`);
  root.style.setProperty(
    "--menu-font-size",
    `${Math.max(10, Math.min(16, Math.round(fontSize * 0.65)))}px`,
  );
}

export function saveAppearance(appearance: Appearance): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(appearance));
  } catch {
    // storage may be unavailable
  }
  applyAppearance(appearance);
}

export function useAppTheme(): AppearanceTheme {
  const [theme, setTheme] = useState<AppearanceTheme>(() => {
    if (typeof document === "undefined") return DEFAULT_APPEARANCE.theme;
    const current = document.documentElement.dataset.appTheme;
    if (current && APPEARANCE_THEMES.some((item) => item.id === current)) {
      return current as AppearanceTheme;
    }
    return readAppearance().theme;
  });

  useEffect(() => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    const sync = () => {
      const current = root.dataset.appTheme;
      if (current && APPEARANCE_THEMES.some((item) => item.id === current)) {
        setTheme(current as AppearanceTheme);
      }
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ["data-app-theme"] });
    return () => observer.disconnect();
  }, []);

  return theme;
}
