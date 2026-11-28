import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  GitCommitHorizontal,
  Link2,
  Loader2,
  Upload,
} from "lucide-react";
import type { GitStatus } from "../../../shared/types";
import { api } from "../api";
import { useI18n } from "../i18n";

interface GitActionsProps {
  projectId: string;
  status: GitStatus;
  onChanged: () => void;
}

function defaultCommitMessage(): string {
  const stamp = new Date().toLocaleString(undefined, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
  return `chore: snapshot ${stamp}`;
}

export function GitActions({ projectId, status, onChanged }: GitActionsProps) {
  const { t } = useI18n();
  const [busy, setBusy] = useState<"init" | "commit" | "remote" | "push" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [commitOpen, setCommitOpen] = useState(false);
  const [commitMessage, setCommitMessage] = useState(() => defaultCommitMessage());
  const [remoteOpen, setRemoteOpen] = useState(false);
  const [remoteName, setRemoteName] = useState("origin");
  const [remoteUrl, setRemoteUrl] = useState("");
  const [remotes, setRemotes] = useState<{ name: string; url: string }[]>([]);

  async function loadRemotes() {
    if (!status.available) {
      setRemotes([]);
      return;
    }
    const result = await api.gitRemotes(projectId).catch(() => null);
    if (result) setRemotes(result.remotes);
  }

  useEffect(() => {
    void loadRemotes();
    // The status head changes after commits and init.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, status.available, status.head]);

  function resetMessages() {
    setError(null);
    setNotice(null);
  }

  async function initialize() {
    resetMessages();
    setBusy("init");
    try {
      const result = await api.gitInit(projectId);
      setNotice(
        result.initialized
          ? t("Local Git repository created.")
          : t("This project already has a Git repository."),
      );
      onChanged();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : t("Could not create the local Git repository."),
      );
    } finally {
      setBusy(null);
    }
  }

  async function commit() {
    resetMessages();
    setBusy("commit");
    try {
      const result = await api.gitCreateCommit(
        projectId,
        commitMessage.trim() || defaultCommitMessage(),
        { stageAll: true },
      );
      setNotice(
        result.commit
          ? t("Commit {hash} created.", { hash: result.commit })
          : t("Commit created."),
      );
      setCommitOpen(false);
      setCommitMessage(defaultCommitMessage());
      onChanged();
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : t("Could not create the commit."),
      );
    } finally {
      setBusy(null);
    }
  }

  async function connectRemote() {
    resetMessages();
    if (!remoteUrl.trim()) {
      setError(t("A remote URL is required."));
      return;
    }
    setBusy("remote");
    try {
      await api.gitSetRemote(projectId, remoteName.trim() || "origin", remoteUrl.trim());
      setNotice(t("Remote connected. You can push now."));
      setRemoteOpen(false);
      setRemoteUrl("");
      await loadRemotes();
      onChanged();
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : t("Could not connect the remote."),
      );
    } finally {
      setBusy(null);
    }
  }

  async function push() {
    resetMessages();
    setBusy("push");
    try {
      const result = await api.gitPush(projectId, {
        remote: remotes[0]?.name ?? "origin",
        branch: status.branch,
      });
      setNotice(t("Pushed to {remote}/{branch}.", result));
      onChanged();
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : t("Could not push to the remote."),
      );
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="git-actions">
      <div className="git-actions-row">
        {!status.available ? (
          <button className="primary-button" onClick={() => void initialize()} disabled={busy !== null}>
            {busy === "init" ? <Loader2 size={11} className="spin" /> : <GitCommitHorizontal size={11} />}
            {t("Create local repository")}
          </button>
        ) : (
          <>
            <button
              className="ghost-button"
              onClick={() => {
                resetMessages();
                setCommitOpen((open) => !open);
              }}
              disabled={busy !== null || status.clean}
              title={status.clean ? t("Working tree is clean.") : t("Commit a local snapshot")}
            >
              <GitCommitHorizontal size={11} /> {t("Commit snapshot")}
            </button>
            <button
              className="ghost-button"
              onClick={() => {
                resetMessages();
                setRemoteOpen((open) => !open);
              }}
              disabled={busy !== null}
            >
              <Link2 size={11} /> {remotes.length > 0 ? t("Remote") : t("Connect remote")}
            </button>
            {remotes.length > 0 ? (
              <button className="ghost-button" onClick={() => void push()} disabled={busy !== null}>
                {busy === "push" ? <Loader2 size={11} className="spin" /> : <Upload size={11} />}
                {t("Push")}
              </button>
            ) : null}
          </>
        )}
      </div>

      {!status.available ? (
        <small className="git-actions-hint">
          {t(
            "Local commits work without a GitHub account. You can connect a remote repository later.",
          )}
        </small>
      ) : null}

      {commitOpen ? (
        <div className="git-action-form">
          <input
            value={commitMessage}
            onChange={(event) => setCommitMessage(event.target.value)}
            placeholder={t("Commit message")}
            aria-label={t("Commit message")}
          />
          <button className="primary-button" onClick={() => void commit()} disabled={busy !== null}>
            {busy === "commit" ? <Loader2 size={11} className="spin" /> : <GitCommitHorizontal size={11} />}
            {t("Commit all changes")}
          </button>
        </div>
      ) : null}

      {remoteOpen ? (
        <div className="git-action-form git-remote-form">
          <input
            value={remoteName}
            onChange={(event) => setRemoteName(event.target.value)}
            placeholder="origin"
            aria-label={t("Remote name")}
          />
          <input
            value={remoteUrl}
            onChange={(event) => setRemoteUrl(event.target.value)}
            placeholder="https://github.com/owner/repo.git"
            aria-label={t("Remote URL")}
          />
          <button className="primary-button" onClick={() => void connectRemote()} disabled={busy !== null}>
            {busy === "remote" ? <Loader2 size={11} className="spin" /> : <Link2 size={11} />}
            {t("Connect")}
          </button>
          <small className="git-actions-hint git-remote-hint">
            {t(
              "Create an empty repository on GitHub or GitLab, then paste its URL here. Push needs configured credentials or an SSH key.",
            )}
          </small>
        </div>
      ) : null}

      {remotes.length > 0 ? (
        <div className="git-actions-remotes">
          {remotes.map((remote) => (
            <span key={remote.name} title={remote.url}>
              <b>{remote.name}</b>
              <code>{remote.url}</code>
            </span>
          ))}
        </div>
      ) : null}

      {notice ? (
        <div className="git-action-notice">
          <CheckCircle2 size={11} /> {notice}
        </div>
      ) : null}
      {error ? (
        <div className="git-action-error">
          <AlertTriangle size={11} /> {error}
        </div>
      ) : null}
    </div>
  );
}
