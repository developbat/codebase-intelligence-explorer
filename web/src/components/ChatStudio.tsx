import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowUp,
  Bot,
  Check,
  Copy,
  FilePlus2,
  FileText,
  Globe2,
  Image as ImageIcon,
  MessageSquare,
  MessageSquarePlus,
  Paperclip,
  Pencil,
  Plus,
  Save,
  Sparkles,
  Square,
  Trash2,
  User,
  X,
} from "lucide-react";
import type { AiProviderId, AiSettingsPublic, AiTokenUsage } from "../../../shared/ai";
import {
  modelsForStudio,
  preferredStudioModel,
  type StudioModelRow,
} from "../../../shared/modelCapabilities";
import { formatUsd } from "../../../shared/pricing";
import { api, type AnalysisResult, type RecentProject } from "../api";
import { useI18n } from "../i18n";
import { useOnline } from "../lib/online";
import { compactConversationHistory } from "../lib/chatContext";
import { MarkdownText } from "./MarkdownText";
import { LibraryPicker } from "./LibraryPicker";
import { StudioLeftPanel } from "./StudioLeftPanel";
import { makeEntry, useStudioSessions, type StudioEntry } from "../lib/studioSessions";

const MODEL_KEY = "cie:chat-studio:model";

interface ChatStudioProps {
  aiSettings: AiSettingsPublic | null;
  projectId?: string;
  analysis?: AnalysisResult | null;
  recent?: RecentProject[];
  onLoadRecent?: (project: RecentProject) => void;
  onRemoveRecent?: (id: string) => void;
  onOpenProject?: () => void;
  onOpenCodeStudio?: () => void;
  onOpenSettings?: () => void;
  onOpenReports?: () => void;
  initialPrompt?: string;
  autoRunInitialPrompt?: boolean;
  onInitialPromptConsumed?: () => void;
}

function formatTokens(value?: number): string {
  if (!value) return "0";
  return value >= 1_000 ? `${(value / 1_000).toFixed(1)}k` : String(value);
}

function urlsIn(text: string): string[] {
  return [...new Set(text.match(/https?:\/\/[^\s<>"')]+/gi) ?? [])].slice(0, 3);
}

export function ChatStudio({
  aiSettings,
  projectId,
  analysis,
  recent = [],
  onLoadRecent,
  onRemoveRecent,
  onOpenProject,
  onOpenCodeStudio,
  onOpenSettings,
  onOpenReports,
  initialPrompt,
  autoRunInitialPrompt = false,
  onInitialPromptConsumed,
}: ChatStudioProps) {
  const { t, locale } = useI18n();
  const {
    sessions,
    active,
    activeId,
    setActiveId,
    create,
    remove,
    update,
    append,
  } = useStudioSessions(projectId ?? "studio", "chat");
  const messages = active?.entries ?? [];
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const useWeb = true;
  const [attachment, setAttachment] = useState<{ name: string; content: string } | null>(null);
  const [noteMessage, setNoteMessage] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<{ path: string; content: string } | null>(null);
  const [previewDraft, setPreviewDraft] = useState("");
  const [previewEditing, setPreviewEditing] = useState(false);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [docList, setDocList] = useState<string[]>([]);
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [modelChoice, setModelChoice] = useState<{ provider: AiProviderId; model: string } | null>(
    () => {
      try {
        const raw = localStorage.getItem(MODEL_KEY) ?? localStorage.getItem("cie:studio-model:chat");
        return raw ? (JSON.parse(raw) as { provider: AiProviderId; model: string }) : null;
      } catch {
        return null;
      }
    },
  );
  const abortRef = useRef<AbortController | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const studioModels: StudioModelRow[] = useMemo(
    () => modelsForStudio(aiSettings, "chat"),
    [aiSettings],
  );
  const online = useOnline();
  const localModel = studioModels.find((row) => row.provider === "local");
  const chatRole = aiSettings?.agentRoles.find((role) => role.role === "chat");
  const chatRoleModel = chatRole
    ? { provider: chatRole.provider as AiProviderId, model: chatRole.model }
    : null;
  const model =
    !online && localModel
      ? localModel
      : modelChoice &&
          studioModels.some(
            (row) => row.provider === modelChoice.provider && row.model === modelChoice.model,
          )
        ? modelChoice
        : chatRoleModel &&
          studioModels.some(
            (row) =>
              row.provider === chatRoleModel.provider && row.model === chatRoleModel.model,
          )
        ? chatRoleModel
        : preferredStudioModel(aiSettings, "chat", modelChoice);

  const grouped = useMemo(() => {
    const map = new Map<string, { name: string; rows: StudioModelRow[] }>();
    for (const row of studioModels) {
      const group = map.get(row.provider) ?? { name: row.providerName, rows: [] };
      group.rows.push(row);
      map.set(row.provider, group);
    }
    return [...map.entries()];
  }, [studioModels]);

  const detectedUrls = useMemo(() => urlsIn(input), [input]);

  useEffect(() => {
    if (!model) return;
    localStorage.setItem(MODEL_KEY, JSON.stringify(model));
    localStorage.setItem("cie:studio-model:chat", JSON.stringify(model));
  }, [model]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, busy]);

  useEffect(() => {
    const files = (analysis?.files ?? [])
      .map((file) => file.path)
      .filter((path) => /\.(?:md|markdown|txt|json|html?)$/i.test(path))
      .slice(0, 300);
    setDocList(files);
  }, [analysis?.id, analysis?.files]);

  async function attachFile(file: File) {
    if (file.size > 400_000) {
      setError(t("Text file is too large (400 KB limit)."));
      return;
    }
    try {
      const content = await file.text();
      setAttachment({ name: file.name, content: content.slice(0, 200_000) });
      setError(null);
    } catch {
      setError(t("Could not read this file."));
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function sendMessage(
    textOverride?: string,
    attachmentOverride?: { name: string; content: string } | null,
  ) {
    const text = (textOverride ?? input).trim();
    const currentAttachment =
      attachmentOverride === undefined ? attachment : attachmentOverride;
    if ((!text && !currentAttachment) || busy || !model) return;
    const prompt = currentAttachment
      ? `${text}${text ? "\n\n" : ""}Attached file: ${currentAttachment.name}\n\n${currentAttachment.content}`
      : text;
    const previousSession = active;
    const draft = textOverride ?? input;
    const userEntry = makeEntry("user", "text", prompt, {
      provider: model.provider,
      model: model.model,
      attachment: currentAttachment?.name,
    });
    const withUser = active
      ? append(active, userEntry)
      : create("New chat", userEntry);
    const history = compactConversationHistory(
      [...withUser.entries].map((entry) => ({
        role: entry.role,
        content: entry.content,
      })),
      16,
    );
    setInput("");
    setAttachment(null);
    setBusy(true);
    setError(null);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const result = await api.chatStudio(
        {
          messages: history,
          provider: model.provider,
          model: model.model,
          language: locale,
          web: useWeb,
        },
        controller.signal,
      );
      append(
        withUser,
        makeEntry("assistant", "text", result.text, {
          provider: result.provider,
          model: result.model,
          tokenUsage: result.tokenUsage,
          costUsd: result.costUsd,
          sources: result.sources,
          searchProvider: result.searchProvider,
        } as Partial<StudioEntry>),
      );
    } catch (requestError) {
      if (controller.signal.aborted) {
        setError(t("Stopped."));
      } else {
        // No answer was produced. Roll back the optimistic user entry and put
        // the text back so a retry does not create a duplicate conversation.
        if (previousSession) {
          update(previousSession);
        } else {
          remove(withUser.id);
        }
        setInput((current) => (current.trim() ? current : draft));
        setAttachment((current) => current ?? currentAttachment);
        setError(
          requestError instanceof Error ? requestError.message : t("Chat request failed."),
        );
      }
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  }

  async function send() {
    await sendMessage();
  }

  const initialPromptRef = useRef("");
  useEffect(() => {
    if (!initialPrompt || initialPromptRef.current === initialPrompt) return;
    if (!model) {
      setInput(initialPrompt);
      return;
    }
    initialPromptRef.current = initialPrompt;
    setInput(initialPrompt);
    if (autoRunInitialPrompt && !busy) {
      void sendMessage(initialPrompt, null);
    }
    onInitialPromptConsumed?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPrompt, autoRunInitialPrompt, model, busy]);

  function stop() {
    abortRef.current?.abort();
  }

  async function copyMessage(entry: StudioEntry) {
    try {
      await navigator.clipboard.writeText(entry.content);
      setCopiedId(entry.id);
      window.setTimeout(() => setCopiedId((current) => (current === entry.id ? null : current)), 1_400);
    } catch {
      setError(t("Could not copy this message."));
    }
  }

  async function saveNotes(entries = active?.entries ?? []) {
    if (!projectId || !active || entries.length === 0) return;
    const transcript = entries
      .map(
        (entry) =>
          `## ${entry.role === "user" ? "User" : "Assistant"} · ${new Date(entry.createdAt).toLocaleString()}\n\n${entry.content}`,
      )
      .join("\n\n");
    try {
      const result = await api.saveStudioNote(projectId, {
        title: `Studio notes · ${active.title}`,
        content: `# ${active.title}\n\n${transcript}`,
      });
      setNoteMessage(t("Note saved: {path}", { path: result.path }));
    } catch (requestError) {
      setNoteMessage(
        requestError instanceof Error ? requestError.message : t("Could not save the note."),
      );
    }
  }

  function documentPath(title: string) {
    const slug =
      title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 42) || "chat-document";
    const stamp = new Date().toISOString().replace(/[-:TZ.]/g, "").slice(0, 14);
    return `docs/${stamp}-${slug}.md`;
  }

  async function saveMessageAsDocument(message: StudioEntry) {
    if (!projectId || previewBusy) return;
    const title =
      message.content
        .split(/\r?\n/)
        .map((line) => line.replace(/^#+\s*/, "").trim())
        .find(Boolean)
        ?.slice(0, 90) || t("Chat document");
    const sources =
      message.sources && message.sources.length > 0
        ? `\n\n## ${t("Sources")}\n\n${message.sources
            .map((source) => `- [${source.title || source.url}](${source.url})`)
            .join("\n")}`
        : "";
    const content = `# ${title}\n\n${message.content}${sources}\n`;
    const path = documentPath(title);
    setPreviewBusy(true);
    setPreviewError(null);
    try {
      await api.writeFile(projectId, path, content);
      setDocList((current) => [path, ...current.filter((item) => item !== path)]);
      setPreviewDoc({ path, content });
      setPreviewDraft(content);
      setPreviewEditing(false);
      setPreviewOpen(true);
      setNoteMessage(t("Document saved: {path}", { path }));
    } catch (requestError) {
      setPreviewError(
        requestError instanceof Error ? requestError.message : t("Could not save the document."),
      );
    } finally {
      setPreviewBusy(false);
    }
  }

  async function openDocument(path: string) {
    if (!projectId || !path || previewBusy) return;
    setPreviewBusy(true);
    setPreviewError(null);
    try {
      const file = await api.fileContent(projectId, path);
      setPreviewDoc({ path, content: file.content });
      setPreviewDraft(file.content);
      setPreviewEditing(false);
      setPreviewOpen(true);
    } catch (requestError) {
      setPreviewError(
        requestError instanceof Error ? requestError.message : t("Could not open this document."),
      );
    } finally {
      setPreviewBusy(false);
    }
  }

  async function savePreviewDocument() {
    if (!projectId || !previewDoc || previewBusy) return;
    setPreviewBusy(true);
    setPreviewError(null);
    try {
      await api.writeFile(projectId, previewDoc.path, previewDraft);
      setPreviewDoc({ ...previewDoc, content: previewDraft });
      setPreviewEditing(false);
      setNoteMessage(t("Document saved: {path}", { path: previewDoc.path }));
    } catch (requestError) {
      setPreviewError(
        requestError instanceof Error ? requestError.message : t("Could not save the document."),
      );
    } finally {
      setPreviewBusy(false);
    }
  }

  async function newPreviewDocument() {
    if (!projectId || previewBusy) return;
    const path = documentPath(t("New document"));
    const content = `# ${t("New document")}\n\n`;
    setPreviewBusy(true);
    setPreviewError(null);
    try {
      await api.writeFile(projectId, path, content);
      setDocList((current) => [path, ...current.filter((item) => item !== path)]);
      setPreviewDoc({ path, content });
      setPreviewDraft(content);
      setPreviewEditing(true);
      setPreviewOpen(true);
    } catch (requestError) {
      setPreviewError(
        requestError instanceof Error ? requestError.message : t("Could not create the document."),
      );
    } finally {
      setPreviewBusy(false);
    }
  }

  return (
    <div className={`studio-shell chat-studio ${previewOpen ? "has-preview" : ""}`}>
      <StudioLeftPanel
        analysis={analysis ?? null}
        recent={recent}
        sessions={sessions}
        activeId={activeId}
        kind="chat"
        onLoadRecent={onLoadRecent ?? (() => undefined)}
        onRemoveRecent={onRemoveRecent ?? (() => undefined)}
        onOpenProject={onOpenProject ?? (() => undefined)}
        onOpenCodeStudio={onOpenCodeStudio}
        onOpenSettings={onOpenSettings}
        onOpenReports={onOpenReports}
        onOpenLibrary={() => setLibraryOpen(true)}
        onSelect={setActiveId}
        onCreate={() => create()}
        onDelete={(id) => remove(id)}
      />

      <main className="chat-studio-main">
        <div className="chat-studio-head">
          <div>
            <h2>{active?.title ?? t("Chat")}</h2>
            <span>
              {model ? `${model.provider}/${model.model}` : t("Choose a model")}
            </span>
          </div>
          <div className="chat-studio-head-actions">
            <button
              className="ghost-button"
              onClick={() => setPreviewOpen((value) => !value)}
              title={previewOpen ? t("Hide preview") : t("Preview")}
            >
              <FileText size={12} /> {previewOpen ? t("Hide preview") : t("Preview")}
            </button>
            {messages.length > 0 ? (
              <button
                className="ghost-button"
                onClick={() => active && update({ ...active, entries: [] })}
                disabled={busy}
                title={t("Clear conversation")}
              >
                <Trash2 size={12} /> {t("Clear")}
              </button>
            ) : null}
          </div>
        </div>

        <div className="chat-studio-messages">
          {messages.length === 0 ? (
            <div className="chat-studio-empty">
              <img className="chat-studio-empty-logo" src="/aibudy_icon.png" alt="" />
              <h3>{t("What should we work on?")}</h3>
              <p>
                {t(
                  "Ask, research, summarize or plan. Web search can bring current results when needed.",
                )}
              </p>
            </div>
          ) : (
            messages.map((message, index) => (
              <article key={index} className={`chat-studio-message is-${message.role}`}>
                <div className="chat-studio-message-head">
                  {message.role === "user" ? <User size={12} /> : <Bot size={12} />}
                  <span>{message.role === "user" ? t("You") : message.model ?? t("Assistant")}</span>
                  {message.attachment ? (
                    <small>
                      <FileText size={9} /> {message.attachment}
                    </small>
                  ) : null}
                  {message.tokenUsage ? (
                    <small>
                      {formatTokens(message.tokenUsage.totalTokens)} {t("tokens")}
                      {message.costUsd ? ` · ${formatUsd(message.costUsd)}` : ""}
                    </small>
                  ) : null}
                  {message.role === "assistant" && message.searchProvider ? (
                    <small className="chat-studio-search-badge">
                      <Globe2 size={9} /> {message.searchProvider}
                      {message.sources?.length
                        ? ` · ${t("{count} sources", { count: message.sources.length })}`
                        : ""}
                    </small>
                  ) : null}
                  {message.role === "assistant" ? (
                    <button
                      className={`chat-studio-copy ${copiedId === message.id ? "is-copied" : ""}`}
                      onClick={() => void copyMessage(message)}
                      title={t("Copy response")}
                      aria-label={t("Copy response")}
                    >
                      {copiedId === message.id ? <Check size={9} /> : <Copy size={9} />}
                      {copiedId === message.id ? t("Copied") : t("Copy")}
                    </button>
                  ) : null}
                  {message.role === "assistant" ? (
                    <button
                      className="chat-studio-copy"
                      onClick={() => void saveMessageAsDocument(message)}
                      disabled={!projectId || previewBusy}
                      title={t("Save as document")}
                    >
                      <FilePlus2 size={9} /> {t("Document")}
                    </button>
                  ) : null}
                  <button
                    className="studio-message-note"
                    onClick={() => void saveNotes([message])}
                    disabled={!projectId}
                    title={t("Save this message as a project note")}
                  >
                    <FileText size={9} /> {t("Save note")}
                  </button>
                </div>
                <div className="chat-studio-message-body">
                  {message.role === "assistant" ? (
                    <MarkdownText value={message.content} />
                  ) : (
                    message.content
                  )}
                </div>
                {message.sources && message.sources.length > 0 ? (
                  <details
                    className="chat-studio-sources"
                    open={Boolean(message.searchProvider)}
                  >
                    <summary>
                      {message.searchProvider ? (
                        <span className="chat-studio-source-provider">{message.searchProvider}</span>
                      ) : null}
                      <span>
                        {t("{count} sources", { count: message.sources.length })}
                      </span>
                    </summary>
                    <div className="chat-studio-source-list">
                      {message.sources.map((source, sourceIndex) => (
                        <a
                          key={source.url}
                          href={source.url}
                          target="_blank"
                          rel="noreferrer"
                          title={source.error ?? source.url}
                        >
                          <b>{sourceIndex + 1}</b>
                          <span>
                            <strong>{source.title || source.url}</strong>
                            {source.snippet ? <small>{source.snippet}</small> : null}
                            {source.error ? <em>{source.error}</em> : null}
                          </span>
                        </a>
                      ))}
                    </div>
                  </details>
                ) : null}
              </article>
            ))
          )}
          {busy ? (
            <div className="chat-studio-thinking" role="status" aria-live="polite">
              <div className="studio-run-status-orb chat-studio-thinking-orb" aria-hidden="true">
                <span />
                <span />
                <span />
                <i className="studio-run-status-spark" />
                <Bot size={14} />
              </div>
              <span>{t("Thinking…")}</span>
            </div>
          ) : null}
          <div ref={bottomRef} />
        </div>

        {error ? (
          <div className="chat-studio-error">
            <AlertTriangle size={12} /> {error}
          </div>
        ) : null}
        {noteMessage ? <div className="chat-studio-note-message">{noteMessage}</div> : null}

        <div className="chat-studio-composer">
          {attachment ? (
            <div className="chat-studio-attachment">
              <FileText size={11} /> {attachment.name}
              <button onClick={() => setAttachment(null)} aria-label={t("Remove attachment")}>
                <X size={10} />
              </button>
            </div>
          ) : null}
          {detectedUrls.length > 0 && useWeb ? (
            <div className="chat-studio-urls">
              <Globe2 size={10} /> {detectedUrls.length} {t("URL(s) will be fetched")}
            </div>
          ) : null}
          <textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                void send();
              }
            }}
            rows={2}
            placeholder={t("Ask anything, paste a URL, or describe what you need…")}
            disabled={busy || !model}
          />
          <div className="studio-composer-bottom">
            <div className="studio-composer-left">
              <div className="studio-attach-wrap">
                <button
                  className="chat-studio-attach"
                  onClick={() => setAttachMenuOpen((value) => !value)}
                  disabled={busy}
                  title={t("Attach")}
                  aria-label={t("Attach")}
                >
                  <Paperclip size={14} />
                </button>
                {attachMenuOpen ? (
                  <div className="studio-attach-menu">
                    <button
                      onClick={() => {
                        setAttachMenuOpen(false);
                        fileRef.current?.click();
                      }}
                    >
                      <FileText size={11} /> {t("From file")}
                    </button>
                    <button
                      onClick={() => {
                        setAttachMenuOpen(false);
                        setLibraryOpen(true);
                      }}
                    >
                      <ImageIcon size={11} /> {t("From library")}
                    </button>
                  </div>
                ) : null}
                <input
                  ref={fileRef}
                  type="file"
                  hidden
                  accept=".txt,.md,.markdown,.json,.csv,.log,.html,.css,.js,.ts"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void attachFile(file);
                  }}
                />
              </div>
              <select
                className="studio-model-select"
                value={model ? `${model.provider}::${model.model}` : ""}
                onChange={(event) => {
                  const [provider, ...rest] = event.target.value.split("::");
                  setModelChoice({ provider, model: rest.join("::") });
                }}
                title={t("Model")}
              >
                {grouped.length === 0 ? <option value="">{t("No chat model configured")}</option> : null}
                {grouped.map(([provider, group]) => (
                  <optgroup key={provider} label={group.name}>
                    {group.rows.map((row) => (
                      <option key={`${row.provider}::${row.model}`} value={`${row.provider}::${row.model}`}>
                        {row.model}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>
            {busy ? (
              <button className="chat-studio-send is-stop" onClick={stop}>
                <Square size={12} /> {t("Stop")}
              </button>
            ) : (
              <button
                className="chat-studio-send"
                onClick={() => void send()}
                disabled={(!input.trim() && !attachment) || !model}
              >
                <ArrowUp size={14} /> {t("Send")}
              </button>
            )}
          </div>
        </div>
      </main>

      {previewOpen ? (
        <aside className="chat-studio-preview">
          <div className="chat-studio-preview-head">
            <strong>{t("Preview")}</strong>
            <div>
              {previewDoc ? (
                <button
                  className="ghost-button"
                  onClick={() => {
                    if (previewEditing) void savePreviewDocument();
                    else {
                      setPreviewDraft(previewDoc.content);
                      setPreviewEditing(true);
                    }
                  }}
                  disabled={previewBusy}
                >
                  {previewEditing ? <Save size={11} /> : <Pencil size={11} />}
                  {previewEditing ? t("Save") : t("Edit")}
                </button>
              ) : null}
              <button
                className="icon-button subtle"
                onClick={() => setPreviewOpen(false)}
                aria-label={t("Close preview")}
              >
                <X size={12} />
              </button>
            </div>
          </div>
          <select
            className="settings-select chat-studio-preview-select"
            value={previewDoc?.path ?? ""}
            onChange={(event) => void openDocument(event.target.value)}
          >
            <option value="">{t("Open document…")}</option>
            {docList.map((path) => (
              <option key={path} value={path}>
                {path}
              </option>
            ))}
          </select>
          {previewError ? (
            <div className="chat-studio-preview-error">
              <AlertTriangle size={11} /> {previewError}
            </div>
          ) : null}
          {previewDoc ? (
            previewEditing ? (
              <textarea
                className="chat-studio-preview-editor"
                value={previewDraft}
                onChange={(event) => setPreviewDraft(event.target.value)}
                spellCheck={false}
              />
            ) : /\.html?$/i.test(previewDoc.path) && projectId ? (
              <iframe
                className="chat-studio-preview-frame"
                src={`/api/projects/${projectId}/preview/${previewDoc.path
                  .split("/")
                  .map(encodeURIComponent)
                  .join("/")}`}
                title={previewDoc.path}
              />
            ) : (
              <div className="chat-studio-preview-body">
                <MarkdownText value={previewDoc.content} />
              </div>
            )
          ) : (
            <div className="chat-studio-preview-empty">
              <FileText size={20} />
              <p>{t("Save an answer as a document, or open a project document.")}</p>
              <button
                className="ghost-button"
                onClick={() => void newPreviewDocument()}
                disabled={!projectId || previewBusy}
              >
                <FilePlus2 size={11} /> {t("New document")}
              </button>
            </div>
          )}
        </aside>
      ) : null}

      <LibraryPicker
        open={libraryOpen}
        mode="select"
        onClose={() => setLibraryOpen(false)}
        onSelect={(asset) => {
          setInput((current) => `${current}${current ? "\n" : ""}[${asset.title}](${asset.url})`);
        }}
      />
    </div>
  );
}
