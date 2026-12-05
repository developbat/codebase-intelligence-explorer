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

  function fontSelect(
    key: "editorFontSize" | "chatFontSize" | "menuFontSize" | "sidebarFontSize" | "panelFontSize" | "fontSize",
    min: number,
    max: number,
    label: string,
  ) {
    const sizes: number[] = [];
    for (let size = min; size <= max; size += 1) sizes.push(size);
    return (
      <select
        className="settings-select appearance-mock-select"
        value={appearance[key]}
        onChange={(event) =>
          choose({ ...appearance, [key]: Number(event.target.value) })
        }
        aria-label={t(label)}
      >
        {sizes.map((size) => (
          <option key={size} value={size}>
            {size} px
          </option>
        ))}
      </select>
    );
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
        <div className="appearance-mock" aria-label={t("Text size preview")}>
          <div className="appearance-mock-top">
            <div className="appearance-mock-menu">
              <strong>AI Budy</strong>
              <span>{t("Files")}</span>
              <span>{t("Chats")}</span>
              <span>{t("Preview")}</span>
            </div>
            <label className="appearance-mock-control">
              <span>{t("Menus")}</span>
              {fontSelect("menuFontSize", 9, 18, "Menus")}
            </label>
          </div>

          <div className="appearance-mock-body">
            <div className="appearance-mock-pane appearance-mock-left">
              <div className="appearance-mock-pane-head">
                <span>{t("Sidebar")}</span>
                {fontSelect("sidebarFontSize", 9, 18, "Sidebar")}
              </div>
              <strong>{t("Chats")}</strong>
              <div className="appearance-mock-list">
                <span className="is-active">{t("Review")}</span>
                <span>{t("New chat")}</span>
              </div>
              <strong>{t("Files")}</strong>
              <div className="appearance-mock-list">
                <span>src/app.tsx</span>
                <span>styles.css</span>
              </div>
            </div>

            <div className="appearance-mock-pane appearance-mock-center">
              <div className="appearance-mock-pane-head">
                <span>{t("Editor")}</span>
                {fontSelect("editorFontSize", 11, 24, "Editor")}
              </div>
              <div className="appearance-mock-code" aria-hidden="true">
                <div><i>1</i><code><b>const</b> title = <em>"AI Budy"</em>;</code></div>
                <div><i>2</i><code><b>function</b> save() {"{"}</code></div>
                <div><i>3</i><code>  <span>return</span> title;</code></div>
                <div><i>4</i><code>{"}"}</code></div>
              </div>
              <div className="appearance-mock-chat">
                <div className="appearance-mock-pane-head">
                  <span>{t("Chat & response")}</span>
                  {fontSelect("chatFontSize", 12, 24, "Chat & response")}
                </div>
                <p>{t("Updated the title and styles.")}</p>
              </div>
            </div>

            <div className="appearance-mock-pane appearance-mock-right">
              <div className="appearance-mock-pane-head">
                <span>{t("Preview")}</span>
                {fontSelect("fontSize", 14, 30, "Preview")}
              </div>
              <div className="appearance-mock-preview">
                <span className="appearance-mock-card">
                  <b>Aa</b>
                  <small>{t("Preview")}</small>
                </span>
              </div>
            </div>
          </div>
          <div className="appearance-mock-tools">
            <div>
              <strong>{t("Panels & tools")}</strong>
              <span>Data Studio · Terminal · Tests · Settings</span>
            </div>
            {fontSelect("panelFontSize", 9, 18, "Panels & tools")}
          </div>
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
