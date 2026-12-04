import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2, RefreshCw } from "lucide-react";

import type { LspDiagnostic } from "../../../shared/lsp";
import { api } from "../api";
import { useI18n } from "../i18n";

interface ProblemsPanelProps {
  projectId: string;
  files: string[];
  activeFile: string | null;
  contents: Record<string, string>;
  /** Bumped by the parent to force a re-scan. */
  refreshToken?: number;
  onOpen: (filePath: string, line: number, character: number) => void;
}

interface Problem {
  diagnostic: LspDiagnostic;
  filePath: string;
}

const MAX_FILES = 8;

export function ProblemsPanel({
  projectId,
  files,
  activeFile,
  contents,
  refreshToken = 0,
  onOpen,
}: ProblemsPanelProps) {
  const { t } = useI18n();
  const [problems, setProblems] = useState<Problem[]>([]);
  const [loading, setLoading] = useState(false);
  const [scanned, setScanned] = useState(0);
  const [unsupported, setUnsupported] = useState<string[]>([]);
  const [nonce, setNonce] = useState(0);

  const targets = [activeFile, ...files].filter(
    (file): file is string => Boolean(file),
  );
  const uniqueTargets = [...new Set(targets)].slice(0, MAX_FILES);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    void Promise.all(
      uniqueTargets.map((filePath) =>
        api.lsp
          .diagnostics(projectId, filePath, contents[filePath])
          .then((result) => ({ filePath, result }))
          .catch(() => ({ filePath, result: null })),
      ),
    )
      .then((reports) => {
        if (cancelled) return;
        const next: Problem[] = [];
        const missing: string[] = [];
        for (const report of reports) {
          if (!report.result) continue;
          if (!report.result.supported) {
            missing.push(report.filePath);
            continue;
          }
          for (const diagnostic of report.result.diagnostics) {
            if (diagnostic.severity === "info" || diagnostic.severity === "hint") continue;
            next.push({ diagnostic, filePath: report.filePath });
          }
        }
        next.sort((left, right) => {
          const severity =
            (left.diagnostic.severity === "error" ? 0 : 1) -
            (right.diagnostic.severity === "error" ? 0 : 1);
          return (
            severity ||
            left.filePath.localeCompare(right.filePath) ||
            left.diagnostic.line - right.diagnostic.line
          );
        });
        setProblems(next);
        setUnsupported(missing);
        setScanned(reports.length);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // contents is intentionally read at scan time; edits are picked up by the nonce.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, uniqueTargets.join("|"), refreshToken, nonce]);

  const errorCount = problems.filter((item) => item.diagnostic.severity === "error").length;

  return (
    <div className="studio-problems-panel">
      <div className="studio-problems-head">
        <div>
          <strong>
            {errorCount > 0 ? <AlertTriangle size={13} /> : <CheckCircle2 size={13} />}{" "}
            {t("Problems")}
          </strong>
          <span>
            {t("{errors} errors · {warnings} warnings · {files} files scanned", {
              errors: errorCount,
              warnings: problems.length - errorCount,
              files: scanned,
            })}
          </span>
        </div>
        <button
          className="studio-check-settings"
          onClick={() => setNonce((value) => value + 1)}
          disabled={loading}
          title={t("Rescan open files")}
        >
          <RefreshCw size={10} className={loading ? "spin" : ""} /> {t("Rescan")}
        </button>
      </div>
      {problems.length === 0 && !loading ? (
        <div className="studio-problems-empty">
          <CheckCircle2 size={18} />
          <span>
            {unsupported.length > 0
              ? t("No problems in the files with a language server. {count} files have no LSP.", {
                  count: unsupported.length,
                })
              : t("No problems in the open files.")}
          </span>
        </div>
      ) : (
        <div className="studio-problems-list">
          {loading && problems.length === 0 ? (
            <div className="studio-problems-empty">
              <Loader2 size={16} className="spin" />
              <span>{t("Checking open files…")}</span>
            </div>
          ) : null}
          {problems.map((item) => (
            <button
              key={`${item.filePath}:${item.diagnostic.line}:${item.diagnostic.character}:${item.diagnostic.message.slice(0, 40)}`}
              className={`studio-problem-row is-${item.diagnostic.severity}`}
              onClick={() =>
                onOpen(
                  item.filePath,
                  item.diagnostic.line,
                  item.diagnostic.character,
                )
              }
              title={item.diagnostic.message}
            >
              <span className="studio-problem-severity">
                {item.diagnostic.severity === "error" ? (
                  <AlertTriangle size={11} />
                ) : (
                  <AlertTriangle size={11} />
                )}
              </span>
              <span className="studio-problem-message">{item.diagnostic.message}</span>
              <span className="studio-problem-file">
                {item.filePath.split("/").pop()}:{item.diagnostic.line}
              </span>
              {item.diagnostic.source ? (
                <span className="studio-problem-source">{item.diagnostic.source}</span>
              ) : null}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
