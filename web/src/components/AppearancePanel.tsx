import { useState } from "react";
import { Check, Globe2, Moon, Palette, Sparkles } from "lucide-react";
import { useI18n } from "../i18n";
import {
  APPEARANCE_FONT_SCALES,
  APPEARANCE_PATTERNS,
  APPEARANCE_THEMES,
  DEFAULT_APPEARANCE,
  readAppearance,
  saveAppearance,
  type Appearance,
} from "../lib/appearance";

export function AppearancePanel() {
  const { t } = useI18n();
  const [appearance, setAppearance] = useState<Appearance>(() => readAppearance());

  function choose(next: Appearance) {
    setAppearance(next);
    saveAppearance(next);
  }

  return (
    <div className="appearance-panel">
      <div className="appearance-head">
        <span className="appearance-title">
          <Palette size={15} />
          {t("Appearance")}
        </span>
        <p>
          {t(
            "Pick a background theme and a subtle pattern. The change applies immediately and is remembered across launches.",
          )}
        </p>
        <a
          className="appearance-site"
          href="https://ai-budy.com"
          target="_blank"
          rel="noreferrer"
        >
          <Globe2 size={11} /> ai-budy.com
        </a>
      </div>

      <section className="appearance-section">
        <h3><Moon size={12} /> {t("Theme")}</h3>
        <div className="appearance-themes">
          {APPEARANCE_THEMES.map((theme) => (
            <button
              key={theme.id}
              className={`appearance-theme${appearance.theme === theme.id ? " is-active" : ""}`}
              onClick={() => choose({ ...appearance, theme: theme.id })}
            >
              <span className="appearance-swatches">
                {theme.swatches.map((color) => (
                  <i key={color} style={{ background: color }} />
                ))}
              </span>
              <strong>{theme.label}</strong>
              <small>{theme.description}</small>
              {appearance.theme === theme.id ? (
                <span className="appearance-check"><Check size={10} /></span>
              ) : null}
            </button>
          ))}
        </div>
      </section>

      <section className="appearance-section">
        <h3><Sparkles size={12} /> {t("Background pattern")}</h3>
        <div className="appearance-patterns">
          {APPEARANCE_PATTERNS.map((pattern) => (
            <button
              key={pattern.id}
              className={`appearance-pattern-card${appearance.pattern === pattern.id ? " is-active" : ""}`}
              onClick={() => choose({ ...appearance, pattern: pattern.id })}
              title={pattern.description}
            >
              <span
                className="appearance-pattern-preview"
                data-theme={appearance.theme}
                data-pattern={pattern.id}
              />
              <strong>{pattern.label}</strong>
              {appearance.pattern === pattern.id ? (
                <span className="appearance-check"><Check size={10} /></span>
              ) : null}
            </button>
          ))}
        </div>
      </section>

      <section className="appearance-section">
        <h3><Palette size={12} /> {t("Text size")}</h3>
        <div className="appearance-font-scales">
          {APPEARANCE_FONT_SCALES.map((scale) => (
            <button
              key={scale.id}
              className={`appearance-font-scale${appearance.fontScale === scale.id ? " is-active" : ""}`}
              onClick={() => choose({ ...appearance, fontScale: scale.id })}
              title={scale.description}
            >
              <strong>{scale.label}</strong>
              <small>{scale.description}</small>
            </button>
          ))}
        </div>
      </section>

      <button
        className="appearance-reset"
        onClick={() => choose(DEFAULT_APPEARANCE)}
      >
        {t("Reset appearance")}
      </button>
    </div>
  );
}
