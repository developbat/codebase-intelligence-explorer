import { useState } from "react";
import { Check, Globe2, Moon, Palette, Sparkles } from "lucide-react";
import { useI18n } from "../i18n";
import {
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
        <p className="appearance-font-hint">
          {t("Each area keeps its own size. Editor, chat, menus and preview scale independently.")}
        </p>
        <div className="appearance-font-grid">
          {([
            { key: "editorFontSize", label: "Editor", min: 11, max: 24 },
            { key: "chatFontSize", label: "Chat", min: 12, max: 24 },
            { key: "menuFontSize", label: "Menus", min: 9, max: 18 },
            { key: "sidebarFontSize", label: "Sidebar", min: 9, max: 18 },
            { key: "fontSize", label: "Preview", min: 14, max: 30 },
          ] as const).map((field) => {
            const sizes: number[] = [];
            for (let size = field.min; size <= field.max; size += 1) sizes.push(size);
            return (
              <label key={field.key} className="appearance-font-field">
                <span>{t(field.label)}</span>
                <select
                  className="settings-select"
                  value={appearance[field.key]}
                  onChange={(event) =>
                    choose({ ...appearance, [field.key]: Number(event.target.value) })
                  }
                >
                  {sizes.map((size) => (
                    <option key={size} value={size}>
                      {size} px
                    </option>
                  ))}
                </select>
              </label>
            );
          })}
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
