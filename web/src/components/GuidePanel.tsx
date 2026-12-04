import { useEffect, useMemo, useState } from "react";
import {
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  Loader2,
  Search,
  X,
} from "lucide-react";

import { api } from "../api";
import { useI18n } from "../i18n";
import {
  GUIDE_SECTIONS,
  isMacPlatform,
  isWindowsPlatform,
  type GuideShortcut,
} from "../lib/guide";

interface ServerStatus {
  id: string;
  name: string;
  available: boolean;
  extensions: string[];
  install?: {
    npm?: string;
    brew?: string;
    winget?: string;
    choco?: string;
    gem?: string;
    dotnet?: string;
    url?: string;
  };
}

function Highlight({ text, query }: { text: string; query: string }) {
  const needle = query.trim();
  if (!needle) return <>{text}</>;
  const index = text.toLowerCase().indexOf(needle.toLowerCase());
  if (index < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, index)}
      <mark>{text.slice(index, index + needle.length)}</mark>
      {text.slice(index + needle.length)}
    </>
  );
}

function shortcutKeys(shortcut: GuideShortcut, isMac: boolean): string[] {
  return shortcut.keys.map((key) => (key === "mod" ? (isMac ? "Cmd" : "Ctrl") : key));
}

function installCommand(server: ServerStatus, isMac: boolean, isWindows: boolean): string | undefined {
  const hint = server.install;
  if (!hint) return undefined;
  if (isWindows) {
    if (hint.winget) return `winget install --id ${hint.winget}`;
    if (hint.choco) return `choco install ${hint.choco} -y`;
    if (hint.npm) return `npm install -g ${hint.npm}`;
    if (hint.dotnet) return `dotnet tool install --global ${hint.dotnet}`;
    if (hint.gem) return `gem install ${hint.gem}`;
  }
  if (isMac) {
    if (hint.brew) return `brew install ${hint.brew}`;
    if (hint.npm) return `npm install -g ${hint.npm}`;
    if (hint.gem) return `gem install ${hint.gem}`;
    if (hint.dotnet) return `dotnet tool install --global ${hint.dotnet}`;
  }
  if (hint.brew) return `brew install ${hint.brew}`;
  if (hint.npm) return `npm install -g ${hint.npm}`;
  if (hint.gem) return `gem install ${hint.gem}`;
  if (hint.dotnet) return `dotnet tool install --global ${hint.dotnet}`;
  return undefined;
}

export function GuidePanel() {
  const { t } = useI18n();
  const isMac = isMacPlatform();
  const isWindows = isWindowsPlatform();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<Set<string>>(
    () => new Set(["first-run", "shortcuts"]),
  );
  const [servers, setServers] = useState<ServerStatus[] | null>(null);
  const [serversError, setServersError] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    void api.lsp
      .status()
      .then((status) => setServers(status.servers))
      .catch(() => setServersError(true));
  }, []);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return GUIDE_SECTIONS.map((section) => {
      const haystack = [
        t(section.title),
        t(section.summary),
        ...section.points.map((point) => t(point)),
        ...(section.shortcuts ?? []).map((shortcut) => t(shortcut.label)),
      ]
        .join(" ")
        .toLowerCase();
      return { section, visible: !needle || haystack.includes(needle) };
    }).filter((item) => item.visible);
  }, [query, t]);

  const searching = query.trim().length > 0;

  function toggle(id: string) {
    setOpen((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function copy(value: string, id: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(id);
      window.setTimeout(() => setCopied((current) => (current === id ? null : current)), 1_500);
    } catch {
      setCopied(null);
    }
  }

  const availableCount = servers?.filter((server) => server.available).length ?? 0;

  return (
    <div className="guide-panel">
      <div className="guide-search">
        <Search size={14} />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t("Search the guide…")}
          aria-label={t("Search the guide")}
        />
        {query ? (
          <button onClick={() => setQuery("")} aria-label={t("Clear search")}>
            <X size={12} />
          </button>
        ) : null}
      </div>

      <div className="guide-toolbar">
        <span>
          {t("{count} sections", { count: filtered.length })}
          {servers ? ` · ${t("{count} language servers available", { count: availableCount })}` : ""}
        </span>
        <div>
          <button
            className="ghost-button"
            onClick={() => setOpen(new Set(GUIDE_SECTIONS.map((section) => section.id)))}
          >
            {t("Expand all")}
          </button>
          <button className="ghost-button" onClick={() => setOpen(new Set())}>
            {t("Collapse all")}
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="guide-empty">
          <Search size={18} />
          <span>{t("No guide section matches your search.")}</span>
        </div>
      ) : (
        <div className="guide-sections">
          {filtered.map(({ section }) => {
            const expanded = searching || open.has(section.id);
            return (
              <section
                key={section.id}
                className={`guide-section ${expanded ? "is-open" : ""}`}
              >
                <button
                  className="guide-section-head"
                  onClick={() => toggle(section.id)}
                  aria-expanded={expanded}
                >
                  <ChevronDown size={14} className="guide-chevron" />
                  <span>
                    <strong>{t(section.title)}</strong>
                    <small>{t(section.summary)}</small>
                  </span>
                </button>
                {expanded ? (
                  <div className="guide-section-body">
                    {section.shortcuts ? (
                      <div className="guide-shortcuts">
                        <span className="guide-subhead">{t("Shortcuts")}</span>
                        {section.shortcuts.map((shortcut) => (
                          <div key={shortcut.label} className="guide-shortcut">
                            <span className="guide-keys">
                              {shortcutKeys(shortcut, isMac).map((key, index) => (
                                <kbd key={`${shortcut.label}-${index}`}>{key}</kbd>
                              ))}
                            </span>
                            <span>{t(shortcut.label)}</span>
                          </div>
                        ))}
                      </div>
                    ) : null}
                    <ul>
                      {section.points.map((point) => (
                        <li key={point}>
                          <Highlight text={t(point)} query={query} />
                        </li>
                      ))}
                    </ul>
                    {section.id === "language" ? (
                      <div className="guide-servers">
                        <div className="guide-servers-head">
                          <span className="guide-subhead">{t("Language servers")}</span>
                          <small>
                            {servers
                              ? t("Detected on this machine")
                              : serversError
                                ? t("Status unavailable")
                                : t("Checking…")}
                          </small>
                        </div>
                        {servers ? (
                          <div className="guide-server-list">
                            {servers
                              .slice()
                              .sort(
                                (left, right) =>
                                  Number(right.available) - Number(left.available) ||
                                  left.name.localeCompare(right.name),
                              )
                              .map((server) => {
                                const command = installCommand(server, isMac, isWindows);
                                return (
                                  <div
                                    key={server.id}
                                    className={`guide-server ${server.available ? "is-ready" : ""}`}
                                  >
                                    <span className="guide-server-status">
                                      {server.available ? <Check size={11} /> : <span />}
                                    </span>
                                    <div className="guide-server-main">
                                      <div className="guide-server-title">
                                        <strong>{server.name}</strong>
                                        <span>
                                          {server.available
                                            ? t("Available")
                                            : t("Not installed")}
                                        </span>
                                      </div>
                                      <div className="guide-server-extensions">
                                        {server.extensions.slice(0, 8).join(" ")}
                                      </div>
                                      {!server.available && command ? (
                                        <div className="guide-server-install">
                                          <code>{command}</code>
                                          <button
                                            onClick={() => void copy(command, server.id)}
                                            aria-label={t("Copy install command")}
                                          >
                                            {copied === server.id ? (
                                              <Check size={11} />
                                            ) : (
                                              <Copy size={11} />
                                            )}
                                          </button>
                                        </div>
                                      ) : null}
                                      {!server.available && !command && server.install?.url ? (
                                        <a
                                          className="guide-server-link"
                                          href={server.install.url}
                                          target="_blank"
                                          rel="noreferrer"
                                        >
                                          {t("Open install page")}
                                          <ExternalLink size={10} />
                                        </a>
                                      ) : null}
                                    </div>
                                  </div>
                                );
                              })}
                          </div>
                        ) : (
                          <div className="guide-server-loading">
                            <Loader2 size={13} className="spin" /> {t("Checking…")}
                          </div>
                        )}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
