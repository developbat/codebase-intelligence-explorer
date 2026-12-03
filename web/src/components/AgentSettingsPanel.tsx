import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Bot,
  Brain,
  CheckCircle2,
  Loader2,
  MessageSquare,
  RefreshCw,
  Save,
  Sparkles,
  Zap,
} from "lucide-react";
import type {
  ModelFallbackEvent,
  ModelHealth,
  ModelHealthReport,
} from "../../../shared/modelHealth";
import { modelSupportsStudio } from "../../../shared/modelCapabilities";
import type {
  AiAgentAutoResult,
  AiAgentRole,
  AiAgentRoleConfig,
  AiProviderId,
  AiSettingsPublic,
} from "../../../shared/ai";
import { api } from "../api";
import { useI18n } from "../i18n";
import { readCache, writeCache } from "../lib/resourceCache";

interface AgentSettingsPanelProps {
  settings: AiSettingsPublic | null;
  onSaved: (settings: AiSettingsPublic) => void;
}

const ROLE_ORDER: AiAgentRole[] = ["main", "chat", "planner", "diagnosis", "fast", "reviewer"];

const ROLE_META: Record<AiAgentRole, { title: string; description: string; icon: typeof Bot }> = {
  main: {
    title: "Main coding model",
    description: "Implements normal and hard tasks, edits files, and runs verification.",
    icon: Bot,
  },
  chat: {
    title: "Chat model",
    description: "Free-form chat, explanations and questions. Kept separate from the coding model.",
    icon: MessageSquare,
  },
  planner: {
    title: "Task planner",
    description: "Breaks a goal into an ordered task queue and keeps task context.",
    icon: Sparkles,
  },
  diagnosis: {
    title: "Diagnosis / reasoning model",
    description: "Read-only root-cause analysis before planning: facts, designs, risks and verification. A reasoning model is recommended.",
    icon: Brain,
  },
  fast: {
    title: "Fast / economy model",
    description: "Handles small mechanical edits and short checks. Falls back to main if unavailable.",
    icon: Zap,
  },
  reviewer: {
    title: "Reviewer",
    description: "Reserved for review/verification passes in the task loop.",
    icon: CheckCircle2,
  },
};

export function AgentSettingsPanel({ settings, onSaved }: AgentSettingsPanelProps) {
  const { t } = useI18n();
  const [roles, setRoles] = useState<Partial<Record<AiAgentRole, AiAgentRoleConfig>>>({});
  const [busy, setBusy] = useState<"save" | "auto" | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [autoResult, setAutoResult] = useState<AiAgentAutoResult | null>(null);
  const [health, setHealth] = useState<ModelHealth[]>([]);
  const [fallbacks, setFallbacks] = useState<ModelFallbackEvent[]>([]);
  const [healthBusy, setHealthBusy] = useState(false);
  const [healthSettings, setHealthSettings] = useState({
    protocolFailureLimit: 2,
    emptyFailureLimit: 2,
    penaltyPerFailure: 10,
  });

  async function loadHealth() {
    setHealthBusy(true);
    try {
      const response = await api.ai.modelHealth();
      setHealth(response.models);
      setFallbacks(response.fallbacks ?? []);
      writeCache("model-health", response);
    } catch {
      setHealth([]);
      setFallbacks([]);
    } finally {
      setHealthBusy(false);
    }
  }

  useEffect(() => {
    const cached = readCache<ModelHealthReport>("model-health", 30_000);
    if (cached?.value && !cached.stale) {
      setHealth(cached.value.models);
      setFallbacks(cached.value.fallbacks ?? []);
      return;
    }
    void loadHealth();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!settings) return;
    const next: Partial<Record<AiAgentRole, AiAgentRoleConfig>> = {};
    for (const role of ROLE_ORDER) {
      const configured = settings.agentRoles.find((item) => item.role === role);
      if (configured) next[role] = { provider: configured.provider, model: configured.model };
    }
    setRoles(next);
    setHealthSettings(settings.modelHealth);
  }, [settings]);

  const providers = useMemo(
    () =>
      (settings?.providers ?? []).filter(
        (provider) =>
          provider.enabled !== false &&
          (provider.hasKey || provider.custom || provider.id === settings?.defaultProvider),
      ),
    [settings],
  );

  const modelOptions = (role: AiAgentRole, providerId: AiProviderId): string[] => {
    const configured = settings?.agentRoles.find((item) => item.role === role);
    const provider =
      settings?.providers.find((item) => item.id === providerId) ??
      settings?.providers.find((item) => item.id === configured?.provider);
    return (provider?.models ?? []).filter((model) =>
      modelSupportsStudio("code", providerId, model),
    );
  };

  function updateRole(role: AiAgentRole, patch: Partial<AiAgentRoleConfig>) {
    setRoles((current) => {
      const previous = current[role] ?? {
        provider: settings?.defaultProvider ?? "openai",
        model: settings?.defaultModel ?? "",
      };
      return { ...current, [role]: { ...previous, ...patch } };
    });
  }

  async function save() {
    setBusy("save");
    setMessage(null);
    try {
      const next = await api.ai.updateSettings({ agentRoles: roles });
      onSaved(next);
      setMessage({ ok: true, text: t("Agent roles saved.") });
    } catch (error) {
      setMessage({ ok: false, text: error instanceof Error ? error.message : t("Could not save agent roles.") });
    } finally {
      setBusy(null);
    }
  }

  async function saveHealthSettings() {
    setHealthBusy(true);
    setMessage(null);
    try {
      const next = await api.ai.updateSettings({ modelHealth: healthSettings });
      onSaved(next);
      setMessage({ ok: true, text: t("Model health thresholds saved.") });
    } catch (error) {
      setMessage({
        ok: false,
        text: error instanceof Error ? error.message : t("Could not save model health thresholds."),
      });
    } finally {
      setHealthBusy(false);
    }
  }

  async function autoPick() {
    setBusy("auto");
    setMessage(null);
    setAutoResult(null);
    try {
      const result = await api.ai.autoConfigureAgents();
      onSaved(result.settings);
      setAutoResult(result);
      setMessage({
        ok: true,
        text: t("Agent roles auto-configured from the saved model lists."),
      });
    } catch (error) {
      setMessage({ ok: false, text: error instanceof Error ? error.message : t("Could not auto-configure agents.") });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="agent-settings-panel">
      <div className="agent-settings-head">
        <div>
          <strong>
            <Bot size={14} /> {t("Agent workers")}
          </strong>
          <span>
            {t(
              "Workers are the roles that execute tasks. When Auto is on, saving selected models fills these roles automatically. Use Auto-assign workers to rebuild them, or edit a role manually.",
            )}
          </span>
        </div>
        <button className="ghost-button" onClick={() => void autoPick()} disabled={busy !== null}>
          {busy === "auto" ? <Loader2 size={12} className="spin" /> : <RefreshCw size={12} />}
          {t("Auto-assign workers")}
        </button>
      </div>

      <div className="agent-selected-models">
        <div>
          <strong>{t("Selected models")}</strong>
          <span>
            {t("These are chosen in Model selection. The first is the default; the order is the fallback chain.")}
          </span>
        </div>
        <div className="agent-selected-model-chips">
          {(settings?.fallback?.chain ?? []).length === 0 ? (
            <span className="agent-selected-auto">{t("Auto selection")}</span>
          ) : (
            (settings?.fallback?.chain ?? []).map((item, index) => (
              <span key={`${item.provider}::${item.model}`}>
                <b>{index + 1}</b>
                <code>{item.model}</code>
                <small>{item.provider}</small>
              </span>
            ))
          )}
        </div>
      </div>

      <div className="agent-budget-mode">
        <div>
          <strong>{t("Task budget behavior")}</strong>
          <small>
            {t("Usage is always recorded and reported. Off runs to completion (a hard lifetime safety cap still applies); warn only logs; stop at the limit.")}
          </small>
        </div>
        <select
          className="settings-select"
          value={settings?.taskBudgetMode ?? "off"}
          disabled={!settings || busy !== null}
          onChange={(event) => {
            const mode = event.target.value as "off" | "warn" | "stop";
            void api.ai
              .updateSettings({ taskBudgetMode: mode })
              .then((next) => {
                onSaved(next);
                setMessage({
                  ok: true,
                  text:
                    mode === "off"
                      ? t("Task budgets are off; runs continue to completion.")
                      : mode === "warn"
                        ? t("Task budgets warn but do not stop the run.")
                        : t("Task budgets stop the run at the limit."),
                });
              })
              .catch((error) =>
                setMessage({
                  ok: false,
                  text: error instanceof Error ? error.message : t("Could not save the budget mode."),
                }),
              );
          }}
        >
          <option value="off">{t("Off — run to completion")}</option>
          <option value="warn">{t("Warn only")}</option>
          <option value="stop">{t("Stop at the limit")}</option>
        </select>
      </div>

      <div className="agent-budget-mode">
        <div>
          <strong>{t("Agent output limit per step")}</strong>
          <small>
            {t("Maximum tokens the model may return in one tool call. Large files should be written in chunks.")}
          </small>
        </div>
        <input
          className="text-input"
          type="number"
          min={4000}
          max={64000}
          step={1000}
          value={settings?.agentMaxOutputTokens ?? 16000}
          disabled={!settings || busy !== null}
          onChange={(event) => {
            const value = Number(event.target.value);
            if (!Number.isFinite(value)) return;
            void api.ai
              .updateSettings({ agentMaxOutputTokens: value })
              .then((next) => {
                onSaved(next);
              })
              .catch(() => undefined);
          }}
        />
      </div>

      <label className="agent-review-toggle">
        <input
          type="checkbox"
          checked={settings?.reviewEdits !== false}
          disabled={!settings || busy !== null}
          onChange={(event) => {
            const value = event.target.checked;
            void api.ai
              .updateSettings({ reviewEdits: value })
              .then((next) => {
                onSaved(next);
                setMessage({
                  ok: true,
                  text: value
                    ? t("Edited files will get a second reviewer pass.")
                    : t("Reviewer pass disabled for edits."),
                });
              })
              .catch((error) =>
                setMessage({
                  ok: false,
                  text: error instanceof Error ? error.message : t("Could not save the review setting."),
                }),
              );
          }}
        />
        <span>
          <strong>{t("Review edited files with the reviewer model")}</strong>
          <small>
            {t("One short extra model call after a task changes files. It reports issues but does not rewrite code.")}
          </small>
        </span>
      </label>

      <div className="agent-settings-note">
        <Sparkles size={12} />
        <span>
          {t(
            "Auto-assign uses enabled providers, your selected fallback chain and local/free models for simple read-only work. Local models are not auto-assigned to file edits; those stay on the main model. Use Model providers to add keys, and Model selection to choose the active model.",
          )}
        </span>
      </div>

      <div className="agent-role-grid">
        {ROLE_ORDER.map((role) => {
          const meta = ROLE_META[role];
          const Icon = meta.icon;
          const configured = roles[role] ?? {
            provider: settings?.defaultProvider ?? "openai",
            model: settings?.defaultModel ?? "",
          };
          const provider = settings?.providers.find((item) => item.id === configured.provider);
          const models = modelOptions(role, configured.provider);
          return (
            <section key={role} className={`agent-role-card is-${role}`}>
              <div className="agent-role-title">
                <span>
                  <Icon size={14} />
                </span>
                <div>
                  <strong>{t(meta.title)}</strong>
                  <small>{t(meta.description)}</small>
                </div>
              </div>
              <label className="agent-role-field">
                <span>{t("Provider")}</span>
                <select
                  className="settings-select"
                  value={configured.provider}
                  onChange={(event) => {
                    const providerId = event.target.value;
                    const nextProvider = settings?.providers.find((item) => item.id === providerId);
                    updateRole(role, {
                      provider: providerId,
                      model: nextProvider?.models.includes(configured.model)
                        ? configured.model
                        : nextProvider?.models[0] ?? nextProvider?.model ?? "",
                    });
                  }}
                >
                  {providers.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                  {providers.every((item) => item.id !== configured.provider) ? (
                    <option value={configured.provider}>{configured.provider}</option>
                  ) : null}
                </select>
              </label>
              <label className="agent-role-field">
                <span>{t("Model")}</span>
                <input
                  className="text-input mono"
                  value={configured.model}
                  onChange={(event) => updateRole(role, { model: event.target.value })}
                  list={`agent-models-${role}`}
                  spellCheck={false}
                  placeholder={provider?.model || "model-id"}
                />
                <datalist id={`agent-models-${role}`}>
                  {models.map((model) => (
                    <option key={model} value={model} />
                  ))}
                </datalist>
                <small>
                  {models.length} {t("models ready")}
                  {provider?.modelsUpdatedAt
                    ? ` · ${t("updated {time}", {
                        time: new Date(provider.modelsUpdatedAt).toLocaleString(),
                      })}`
                    : ""}
                </small>
                {(() => {
                  const healthEntry = health.find(
                    (item) =>
                      item.provider === configured.provider && item.model === configured.model,
                  );
                  if (!healthEntry) return <small>{t("No agent history yet")}</small>;
                  return (
                    <small
                      className={
                        healthEntry.unavailable ||
                        healthEntry.protocolFailures >= healthSettings.protocolFailureLimit ||
                        healthEntry.emptyFailures >= healthSettings.emptyFailureLimit
                          ? "agent-health-bad"
                          : "agent-health-good"
                      }
                    >
                      {healthEntry.successCount}✓ · {healthEntry.protocolFailures} {t("protocol failures")} ·{" "}
                      {healthEntry.emptyFailures} {t("empty responses")}
                      {healthEntry.lastFailureAt
                        ? ` · ${t("last failure")} ${new Date(healthEntry.lastFailureAt).toLocaleString()}`
                        : ""}
                    </small>
                  );
                })()}
              </label>
            </section>
          );
        })}
      </div>

      {message ? (
        <div className={`ai-test-result ${message.ok ? "is-ok" : "is-error"}`}>
          {message.ok ? <CheckCircle2 size={13} /> : <AlertTriangle size={13} />}
          {message.text}
        </div>
      ) : null}

      {autoResult ? (
        <div className="agent-auto-result">
          {autoResult.picks.map((pick) => (
            <div key={pick.role}>
              <span>{t(pick.role)}</span>
              <code>
                {pick.provider} · {pick.model}
              </code>
              <small>{pick.reason}</small>
            </div>
          ))}
          {autoResult.warnings.map((warning) => (
            <p key={warning}>
              <AlertTriangle size={10} /> {warning}
            </p>
          ))}
        </div>
      ) : null}

      <details className="agent-advanced">
        <summary>{t("Advanced: model health and fallbacks")}</summary>
        <div className="agent-health-panel">
        <div className="agent-health-head">
          <strong>{t("Model health")}</strong>
          <button className="ghost-button" onClick={() => void loadHealth()} disabled={healthBusy}>
            {healthBusy ? <Loader2 size={11} className="spin" /> : <RefreshCw size={11} />}
            {t("Refresh")}
          </button>
        </div>
        <div className="agent-health-thresholds">
          <label>
            {t("Protocol failure limit")}
            <input
              type="number"
              min={1}
              max={10}
              value={healthSettings.protocolFailureLimit}
              onChange={(event) =>
                setHealthSettings((current) => ({
                  ...current,
                  protocolFailureLimit: Number(event.target.value) || 1,
                }))
              }
            />
          </label>
          <label>
            {t("Empty response limit")}
            <input
              type="number"
              min={1}
              max={10}
              value={healthSettings.emptyFailureLimit}
              onChange={(event) =>
                setHealthSettings((current) => ({
                  ...current,
                  emptyFailureLimit: Number(event.target.value) || 1,
                }))
              }
            />
          </label>
          <label>
            {t("Penalty per failure")}
            <input
              type="number"
              min={1}
              max={100}
              value={healthSettings.penaltyPerFailure}
              onChange={(event) =>
                setHealthSettings((current) => ({
                  ...current,
                  penaltyPerFailure: Number(event.target.value) || 1,
                }))
              }
            />
          </label>
          <button className="ghost-button" onClick={() => void saveHealthSettings()} disabled={healthBusy}>
            {t("Save thresholds")}
          </button>
        </div>
        {health.length === 0 ? (
          <p>{t("No model runs recorded yet.")}</p>
        ) : (
          <div className="agent-health-list">
            {health.slice(0, 12).map((item) => (
              <div
                key={`${item.provider}::${item.model}`}
                className={item.protocolFailures >= 2 ? "is-bad" : ""}
              >
                <code>{item.provider}</code>
                <span>{item.model}</span>
                <small>
                  {item.successCount}✓ · {item.protocolFailures} {t("protocol")} · {item.emptyFailures}{" "}
                  {t("empty")}
                  {item.lastFailureAt
                    ? ` · ${t("last failure")} ${new Date(item.lastFailureAt).toLocaleString()}`
                    : ""}
                  {item.unavailable ? ` · ${t("unavailable")}` : ""}
                </small>
              </div>
            ))}
          </div>
        )}
        <div className="agent-fallback-list">
          <div className="agent-health-head">
            <strong>{t("Recent model fallbacks")}</strong>
            <small>{fallbacks.length > 0 ? `${fallbacks.length} ${t("events")}` : ""}</small>
          </div>
          {fallbacks.length === 0 ? (
            <p>{t("No model fallbacks recorded yet.")}</p>
          ) : (
            fallbacks.slice(0, 10).map((event) => (
              <div key={`${event.at}-${event.fromModel}-${event.toModel}`}>
                <span>
                  <code>
                    {event.fromProvider}/{event.fromModel}
                  </code>
                  <b>→</b>
                  <code>
                    {event.toProvider}/{event.toModel}
                  </code>
                </span>
                <small>{new Date(event.at).toLocaleString()}</small>
                <small>{event.reason}</small>
              </div>
            ))
          )}
        </div>
        </div>
      </details>

      <div className="agent-settings-actions">
        <span>
          {t(
            "Task loop starts with a planner pass, then runs tasks sequentially until the queue is done or you press Stop.",
          )}
        </span>
        <button className="primary-button" onClick={() => void save()} disabled={busy !== null}>
          {busy === "save" ? <Loader2 size={13} className="spin" /> : <Save size={13} />}
          {t("Save agent roles")}
        </button>
      </div>
    </div>
  );
}
