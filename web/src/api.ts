import type { BuiltinResult, BuiltinToolSpec } from "../../shared/builtinTools";
import type {
  AnalysisResult,
  BackgroundJob,
  BackgroundJobRead,
  DevCommandSuggestion,
  ChangeReport,
  CodeSearchResponse,
  FolderListing,
  GitCommitDetail,
  GitCommitHistory,
  GitDiffResult,
  GitStatus,
  GraphNodeKind,
  PathChangeResult,
  ProjectIndexHit,
  ProjectIndexStatus,
  ProjectTemplate,
  RecentProject,
  RunCommandResult,
  RunStreamEvent,
  ScaffoldProjectRequest,
  ScaffoldProjectResult,
  SourceFileContent,
  SourceResponse,
  TerminalSessionInfo,
  TerminalStreamEvent,
  TestDiscovery,
  TestRunResult,
  TestStreamEvent,
} from "../../shared/types";
import type { ContentInventory } from "../../shared/contentInventory";
import type { ProjectBrainView } from "../../shared/projectBrain";
import type { ProjectDiagnosisView } from "../../shared/diagnosis";
import type { SystemStats } from "../../shared/system";
import type { ModelProbeMap, ModelProbeResult } from "../../shared/modelProbe";
import type {
  AiAgentEvent,
  AiAgentResult,
  AiBusinessFlowsResult,
  AiChatResult,
  AiProjectSummary,
  AiScopeSummary,
  AiPromptDefinition,
  AiPromptVersionContent,
  AiAgentAutoResult,
  AiPlanSummary,
  AiProviderId,
  AiReviewResult,
  AiSettingsInput,
  AiSettingsPublic,
  AiSymbolAnalysis,
  AiTestGenerationResult,
  AiUsageReport,
  AiTestResult,
  AiUnresolvedAnalysis,
} from "../../shared/ai";
import type {
  ProjectTask,
  ProjectTaskHistoryEntry,
  ProjectTaskQueue,
} from "../../shared/tasks";
import type { IntentAnalysis } from "../../shared/intent";
import type {
  LspCompletionItem,
  LspDiagnostic,
  LspHover,
  LspLocation,
} from "../../shared/lsp";
import type {
  CatalogImportResult,
  ModelCatalog,
} from "../../shared/catalog";
import type {
  BrowserCheckOptions,
  BrowserCheckResult,
} from "../../shared/browserCheck";
import type { GameCheckOptions, GameCheckResult } from "../../shared/gameCheck";
import type {
  GraphicCheckResult,
  GraphicRequest,
  GraphicResult,
} from "../../shared/graphics";
import type { ModelHealthReport } from "../../shared/modelHealth";
import type { ProjectCheckpoint, RestoreCheckpointResult } from "../../shared/checkpoints";
import type {
  MobileBootResult,
  MobileCheckOptions,
  MobileCheckResult,
  MobileDeviceReport,
  MobileInstallResult,
  MobileLaunchResult,
  MobileLogsResult,
  MobileOpenUrlResult,
  MobileScreenshotResult,
} from "../../shared/mobileDevices";
import type {
  PlaceholderAssetRequest,
  PlaceholderAssetResult,
} from "../../shared/assetPlaceholder";
import type { ProjectTool, ProjectToolList } from "../../shared/projectTools";
import type { PricingReport } from "../../shared/pricing";
import type {
  ToolchainInstallResult,
  ToolchainReport,
} from "../../shared/toolchains";
import type {
  SkillAuditResponse,
  SkillCatalogResponse,
  SkillFeedbackSummary,
  SkillDetail,
  SkillFileResponse,
  SkillInstallRequest,
  SkillInstallResult,
  SkillListResponse,
  SkillRecord,
  SkillSourcePreview,
} from "../../shared/skills";

export interface ProjectChatStore {
  version: 1;
  tabs: Array<{ id: string; title: string; createdAt: string; updatedAt: string }>;
  activeId: string;
  messages: Record<string, unknown[]>;
  /** File mtime used to detect changes from another window or the packaged app. */
  updatedAt?: string;
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const body = (await response.json()) as { error?: string };
      if (body.error) message = body.error;
    } catch {
      // keep generic message
    }
    throw new Error(message);
  }
  return (await response.json()) as T;
}

export const api = {
  systemStats: () => request<SystemStats>("/api/system/stats"),

  appVersion: () =>
    request<{
      version: string;
      commit: string | null;
      branch: string | null;
      dirty: boolean;
      remote: string | null;
      releaseUrl: string | null;
      platform: string;
      arch: string;
      node: string;
      electron: string | null;
    }>("/api/app/version"),

  checkUpdate: () =>
    request<{
      current: string;
      latest: string | null;
      updateAvailable: boolean;
      source: "git-tags" | "unavailable";
      releaseUrl: string | null;
      note: string;
    }>("/api/app/update-check"),

  clearRecent: () =>
    request<{ cleared: number }>("/api/recent", { method: "DELETE" }),

  checkpoints: (id: string) =>
    request<{ checkpoints: ProjectCheckpoint[] }>(`/api/projects/${id}/checkpoints`),

  restoreCheckpoint: (id: string, checkpointId: string) =>
    request<RestoreCheckpointResult>(`/api/projects/${id}/checkpoints/${checkpointId}/restore`, {
      method: "POST",
    }),

  analyze: (projectPath: string) =>
    request<AnalysisResult>("/api/analyze", {
      method: "POST",
      body: JSON.stringify({ path: projectPath }),
    }),

  projectTemplates: () => request<{ templates: ProjectTemplate[] }>("/api/project-templates"),

  scaffoldProject: (input: ScaffoldProjectRequest) =>
    request<ScaffoldProjectResult>("/api/projects/scaffold", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  quickProject: () =>
    request<ScaffoldProjectResult>("/api/projects/quick", {
      method: "POST",
    }),

  recent: () => request<{ projects: RecentProject[] }>("/api/recent"),

  project: (id: string) => request<AnalysisResult>(`/api/projects/${id}`),

  projectLists: {
    load: (id: string, kind: "todo" | "notes" | "reminders") =>
      request<{ items: Array<Record<string, unknown>> }>(`/api/projects/${id}/lists/${kind}`),
    save: (id: string, kind: "todo" | "notes" | "reminders", items: Array<Record<string, unknown>>) =>
      request<{ ok: boolean }>(`/api/projects/${id}/lists/${kind}`, {
        method: "PUT",
        body: JSON.stringify({ items }),
      }),
  },

  builtinTools: {
    list: () => request<{ tools: BuiltinToolSpec[] }>("/api/tools/builtin"),
    run: (id: string, input: unknown, projectId?: string) =>
      request<BuiltinResult>("/api/tools/builtin/run", {
        method: "POST",
        body: JSON.stringify({ id, input, projectId }),
      }),
  },

  projectChats: {
    load: (id: string) => request<ProjectChatStore>(`/api/projects/${id}/chats`),
    save: (id: string, payload: ProjectChatStore) =>
      request<{ ok: boolean; updatedAt?: string }>(`/api/projects/${id}/chats`, {
        method: "PUT",
        body: JSON.stringify(payload),
      }),
  },

  projectBrain: (id: string) => request<ProjectBrainView>(`/api/projects/${id}/brain`),

  refreshProjectBrain: (id: string) =>
    request<ProjectBrainView>(`/api/projects/${id}/brain/refresh`, { method: "POST" }),

  projectDiagnosis: (id: string) =>
    request<ProjectDiagnosisView>(`/api/projects/${id}/diagnosis`),

  runProjectDiagnosis: (
    id: string,
    goal: string,
    options: { provider?: string; model?: string; language?: string; constraints?: string[] } = {},
  ) =>
    request<
      ProjectDiagnosisView & {
        usedFallback?: boolean;
        provider?: string;
        model?: string;
        tokenUsage?: { inputTokens: number; outputTokens: number; totalTokens: number };
        costUsd?: number;
      }
    >(`/api/projects/${id}/diagnosis`, {
      method: "POST",
      body: JSON.stringify({ goal, ...options }),
    }),

  projectIconUrl: (id: string, version?: string) => {
    const query = version ? `?v=${encodeURIComponent(version)}` : "";
    return `/api/projects/${id}/icon${query}`;
  },

  rescan: (id: string) => request<AnalysisResult>(`/api/projects/${id}/rescan`, { method: "POST" }),

  source: (id: string, file: string, start?: number, end?: number) => {
    const params = new URLSearchParams({ file });
    if (start) params.set("start", String(start));
    if (end) params.set("end", String(end));
    return request<SourceResponse>(`/api/projects/${id}/source?${params.toString()}`);
  },

  fileContent: (id: string, filePath: string) => {
    const params = new URLSearchParams({ path: filePath });
    return request<SourceFileContent>(`/api/projects/${id}/file?${params.toString()}`);
  },

  writeFile: (id: string, filePath: string, content: string) =>
    request<{ filePath: string; bytes: number; backupPath?: string }>(`/api/projects/${id}/file`, {
      method: "PUT",
      body: JSON.stringify({ filePath, content }),
    }),

  restoreFile: (id: string, filePath: string) =>
    request<{ filePath: string; backupPath: string; bytes: number; backupOfCurrent?: string }>(
      `/api/projects/${id}/file/restore`,
      {
        method: "POST",
        body: JSON.stringify({ filePath }),
      },
    ),

  createFile: (id: string, filePath: string) =>
    request<SourceFileContent>(`/api/projects/${id}/files`, {
      method: "POST",
      body: JSON.stringify({ filePath }),
    }),

  uploadAsset: (id: string, filePath: string, dataBase64: string) =>
    request<{ filePath: string; bytes: number }>(`/api/projects/${id}/assets`, {
      method: "POST",
      body: JSON.stringify({ filePath, dataBase64 }),
    }),

  checkSyntax: (id: string, filePath: string) =>
    request<{
      filePath: string;
      supported: boolean;
      command?: string;
      ok: boolean;
      exitCode: number | null;
      output: string;
    }>(`/api/projects/${id}/checks/syntax`, {
      method: "POST",
      body: JSON.stringify({ filePath }),
    }),

  scanDuplications: (id: string, windowLines = 6) =>
    request<{
      filesScanned: number;
      windowLines: number;
      blocks: {
        hash: string;
        lines: number;
        sample: string;
        occurrences: { path: string; startLine: number; endLine: number }[];
      }[];
      duplicatedLines: number;
      generatedAt: string;
    }>(`/api/projects/${id}/checks/duplication?windowLines=${windowLines}`),

  formatFile: (id: string, filePath: string) =>
    request<{
      filePath: string;
      command?: string;
      exitCode: number | null;
      stdout: string;
      stderr: string;
      content: string;
      formatted: boolean;
    }>(`/api/projects/${id}/format`, {
      method: "POST",
      body: JSON.stringify({ filePath }),
    }),

  renamePath: (id: string, from: string, to: string) =>
    request<PathChangeResult>(`/api/projects/${id}/fs/rename`, {
      method: "POST",
      body: JSON.stringify({ path: from, newPath: to }),
    }),

  deletePath: (id: string, pathToDelete: string) =>
    request<{ path: string; kind: "file" | "directory" }>(`/api/projects/${id}/fs/delete`, {
      method: "POST",
      body: JSON.stringify({ path: pathToDelete }),
    }),

  runCommand: (id: string, command: string, cwd?: string) =>
    request<RunCommandResult>(`/api/projects/${id}/run`, {
      method: "POST",
      body: JSON.stringify({ command, cwd }),
    }),

  runCommandStream: async (
    id: string,
    command: string,
    options: { cwd?: string; timeoutMs?: number },
    onEvent: (event: RunStreamEvent) => void,
    signal?: AbortSignal,
  ): Promise<void> => {
    const response = await fetch(`/api/projects/${id}/run/stream`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ command, ...options }),
      signal,
    });
    if (!response.ok || !response.body) {
      const message = await response
        .json()
        .then((value: { error?: string }) => value.error)
        .catch(() => null);
      throw new Error(message ?? `Command request failed with status ${response.status}.`);
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let newline = buffer.indexOf("\n");
        while (newline >= 0) {
          const line = buffer.slice(0, newline);
          buffer = buffer.slice(newline + 1);
          if (line.trim()) onEvent(JSON.parse(line) as RunStreamEvent);
          newline = buffer.indexOf("\n");
        }
      }
      if (buffer.trim()) onEvent(JSON.parse(buffer) as RunStreamEvent);
    } finally {
      reader.releaseLock();
    }
  },

  tests: (id: string) => request<TestDiscovery>(`/api/projects/${id}/tests`),

  downloadReport: async (projectId: string): Promise<void> => {
    const response = await fetch(`/api/projects/${projectId}/report`);
    if (!response.ok) {
      throw new Error("Could not download the report.");
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `bad-report-${projectId}-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  },

  usage: (id: string) => request<AiUsageReport>(`/api/projects/${id}/usage`),

  indexStatus: (id: string) =>
    request<ProjectIndexStatus>(`/api/projects/${id}/index/status`),

  buildIndex: (id: string) =>
    request<ProjectIndexStatus>(`/api/projects/${id}/index/build`, { method: "POST" }),

  importConversations: (
    id: string,
    pairs: { question: string; answer: string; chatId?: string }[],
  ) =>
    request<{ imported: number }>(`/api/projects/${id}/conversations/import`, {
      method: "POST",
      body: JSON.stringify({ pairs }),
    }),

  searchIndex: (id: string, query: string, limit = 20) =>
    request<{ query: string; results: ProjectIndexHit[] }>(
      `/api/projects/${id}/index/search?q=${encodeURIComponent(query)}&limit=${limit}`,
    ),

  processes: {
    devCommands: (id: string) =>
      request<{ commands: DevCommandSuggestion[] }>(`/api/projects/${id}/dev-commands`),
    list: (id: string) =>
      request<{ jobs: BackgroundJob[] }>(`/api/projects/${id}/processes`),
    start: (id: string, command: string, cwd?: string, autoRestart = false) =>
      request<BackgroundJob>(`/api/projects/${id}/processes`, {
        method: "POST",
        body: JSON.stringify({ command, cwd, autoRestart }),
      }),
    read: (id: string, jobId: string, offset = 0) =>
      request<BackgroundJobRead>(
        `/api/projects/${id}/processes/${encodeURIComponent(jobId)}?offset=${offset}`,
      ),
    stop: (id: string, jobId: string) =>
      request<BackgroundJob>(
        `/api/projects/${id}/processes/${encodeURIComponent(jobId)}`,
        { method: "DELETE" },
      ),
    remove: (id: string, jobId: string) =>
      request<{ ok: boolean }>(
        `/api/projects/${id}/processes/${encodeURIComponent(jobId)}/remove`,
        { method: "DELETE" },
      ),
  },

  skills: {
    list: (id: string) => request<SkillListResponse>(`/api/projects/${id}/skills`),

    generateProject: (id: string) =>
      request<{ name: string; key: string; path: string; content: string }>(
        `/api/projects/${id}/skills/generate-project`,
        { method: "POST", body: JSON.stringify({}) },
      ),

    search: (id: string, query: string, owner?: string) =>
      request<SkillCatalogResponse>(
        `/api/projects/${id}/skills/search?q=${encodeURIComponent(query)}${
          owner ? `&owner=${encodeURIComponent(owner)}` : ""
        }`,
      ),

    audits: (id: string, skillId: string) =>
      request<SkillAuditResponse>(
        `/api/projects/${id}/skills/audit?id=${encodeURIComponent(skillId)}`,
      ),

    previewSource: (id: string, source: string, ref?: string) =>
      request<SkillSourcePreview>(`/api/projects/${id}/skills/preview`, {
        method: "POST",
        body: JSON.stringify({ source, ref }),
      }),

    install: (id: string, input: SkillInstallRequest) =>
      request<SkillInstallResult>(`/api/projects/${id}/skills/install`, {
        method: "POST",
        body: JSON.stringify(input),
      }),

    update: (id: string, key: string) =>
      request<{ key: string; name: string; directory: string; scope: string; source: string; ref: string; hash: string; enabled: boolean }>(
        `/api/projects/${id}/skills/update`,
        {
          method: "POST",
          body: JSON.stringify({ key }),
        },
      ),

    remove: (id: string, key: string) =>
      request<{ ok: boolean }>(`/api/projects/${id}/skills/remove`, {
        method: "POST",
        body: JSON.stringify({ key }),
      }),

    runScript: (id: string, key: string, path: string, args: string[] = []) =>
      request<{
        command: string;
        output: string;
        exitCode: number | null;
        durationMs: number;
      }>(`/api/projects/${id}/skills/${encodeURIComponent(key)}/run`, {
        method: "POST",
        body: JSON.stringify({ path, args }),
      }),

    get: (id: string, key: string) =>
      request<SkillDetail>(`/api/projects/${id}/skills/${encodeURIComponent(key)}`),

    setEnabled: (id: string, key: string, enabled: boolean) =>
      request<SkillRecord>(`/api/projects/${id}/skills/${encodeURIComponent(key)}`, {
        method: "PATCH",
        body: JSON.stringify({ enabled }),
      }),

    readFile: (id: string, key: string, filePath: string) =>
      request<SkillFileResponse>(
        `/api/projects/${id}/skills/${encodeURIComponent(key)}/file?path=${encodeURIComponent(filePath)}`,
      ),

    feedback: (id: string, key: string, vote: "up" | "down" | "clear") =>
      request<SkillFeedbackSummary>(
        `/api/projects/${id}/skills/${encodeURIComponent(key)}/feedback`,
        { method: "POST", body: JSON.stringify({ vote }) },
      ),
  },

  saveStudioNote: (projectId: string, input: { title: string; content: string }) =>
    request<{ path: string; title: string; bytes: number }>(
      `/api/projects/${projectId}/studio/notes`,
      { method: "POST", body: JSON.stringify(input) },
    ),

  library: {
    list: (kind?: "image" | "video") =>
      request<{
        assets: {
          id: string;
          kind: "image" | "video";
          title: string;
          prompt?: string;
          url: string;
          fileName?: string;
          mime?: string;
          bytes?: number;
          provider?: string;
          model?: string;
          createdAt: string;
        }[];
      }>(`/api/library${kind ? `?kind=${kind}` : ""}`),
    import: (input: {
      url: string;
      kind: "image" | "video";
      title?: string;
      prompt?: string;
      fileName?: string;
      mime?: string;
      bytes?: number;
      provider?: string;
      model?: string;
      projectId?: string;
    }) =>
      request<{ id: string; url: string; title: string }>("/api/library/import", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    copy: (input: { assetId: string; projectId: string; targetPath?: string }) =>
      request<{ path: string; bytes: number }>("/api/library/copy", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    remove: (id: string) =>
      request<{ ok: boolean }>(`/api/library/${encodeURIComponent(id)}`, { method: "DELETE" }),
  },

  chatStudio: (
    input: {
      messages: { role: "user" | "assistant"; content: string }[];
      provider?: string;
      model?: string;
      language?: string;
      web?: boolean;
    },
    signal?: AbortSignal,
  ) =>
    request<{
      ok: boolean;
      provider: string;
      model: string;
      text: string;
      tokenUsage?: { inputTokens: number; outputTokens: number; totalTokens: number };
      costUsd?: number;
      searchProvider?: string;
      sources: {
        url: string;
        title?: string;
        status?: number;
        error?: string;
        snippet?: string;
      }[];
    }>("/api/ai/studio/chat", {
      method: "POST",
      body: JSON.stringify(input),
      signal,
    }),

  webSearch: (query: string, language?: string, limit = 6) =>
    request<{
      query: string;
      provider: "google-cse" | "google-news" | "duckduckgo";
      results: { title: string; url: string; snippet?: string; source?: string; publishedAt?: string }[];
      fetchedAt: string;
      warning?: string;
    }>(`/api/web/search?q=${encodeURIComponent(query)}&limit=${limit}&language=${encodeURIComponent(
      language ?? "en",
    )}`),

  imageStudio: (input: {
    prompt: string;
    provider?: string;
    model?: string;
    width?: number;
    height?: number;
    seed?: number;
    referenceUrl?: string;
  }) =>
    request<{
      ok: boolean;
      url: string;
      fileName: string;
      bytes: number;
      provider: string;
      model: string;
      width: number;
      height: number;
      seed: number;
    }>("/api/ai/studio/image", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  videoStudio: (input: {
    prompt: string;
    provider?: string;
    model?: string;
    duration?: number;
    referenceUrl?: string;
  }) =>
    request<{
      ok: boolean;
      url: string;
      fileName: string;
      bytes: number;
      provider: string;
      model: string;
      duration: number;
    }>("/api/ai/studio/video", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  videoTransform: (input: {
    projectId: string;
    path: string;
    outputPath?: string;
    action: "trim" | "convert" | "resize" | "extract-audio";
    startSeconds?: number;
    endSeconds?: number;
    format?: "mp4" | "webm" | "mov" | "gif" | "mp3" | "m4a";
    maxWidth?: number;
  }) =>
    request<{
      input: { path: string; bytes: number; durationSeconds?: number; width?: number; height?: number };
      output: { path: string; bytes: number; durationSeconds?: number; width?: number; height?: number };
      command: string;
    }>("/api/ai/studio/video/transform", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  runTests: (id: string, command?: string) =>
    request<TestRunResult>(`/api/projects/${id}/tests/run`, {
      method: "POST",
      body: JSON.stringify({ command }),
    }),

  terminals: {
    list: (id: string) =>
      request<{ sessions: TerminalSessionInfo[] }>(`/api/projects/${id}/terminals`),

    create: (id: string, size?: { cols?: number; rows?: number }) =>
      request<TerminalSessionInfo>(`/api/projects/${id}/terminals`, {
        method: "POST",
        body: JSON.stringify(size ?? {}),
      }),

    resize: (id: string, sessionId: string, cols: number, rows: number) =>
      request<{ ok: boolean }>(`/api/projects/${id}/terminals/${sessionId}/resize`, {
        method: "POST",
        body: JSON.stringify({ cols, rows }),
      }),

    input: (id: string, sessionId: string, data: string) =>
      request<{ ok: boolean }>(`/api/projects/${id}/terminals/${sessionId}/input`, {
        method: "POST",
        body: JSON.stringify({ data }),
      }),

    interrupt: (id: string, sessionId: string) =>
      request<{ ok: boolean }>(`/api/projects/${id}/terminals/${sessionId}/interrupt`, {
        method: "POST",
        body: JSON.stringify({}),
      }),

    close: (id: string, sessionId: string) =>
      request<TerminalSessionInfo>(`/api/projects/${id}/terminals/${sessionId}`, {
        method: "DELETE",
      }),

    stream: async (
      id: string,
      sessionId: string,
      onEvent: (event: TerminalStreamEvent) => void,
      signal?: AbortSignal,
    ): Promise<void> => {
      const response = await fetch(`/api/projects/${id}/terminals/${sessionId}/stream`, {
        method: "GET",
        signal,
      });
      if (!response.ok || !response.body) {
        const message = await response
          .json()
          .then((value: { error?: string }) => value.error)
          .catch(() => null);
        throw new Error(message ?? `Terminal stream failed with status ${response.status}.`);
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          let newline = buffer.indexOf("\n");
          while (newline >= 0) {
            const line = buffer.slice(0, newline);
            buffer = buffer.slice(newline + 1);
            if (line.trim()) onEvent(JSON.parse(line) as TerminalStreamEvent);
            newline = buffer.indexOf("\n");
          }
        }
        if (buffer.trim()) onEvent(JSON.parse(buffer) as TerminalStreamEvent);
      } finally {
        reader.releaseLock();
      }
    },
  },

  runTestsStream: async (
    id: string,
    command: string,
    options: { timeoutSeconds?: number },
    onEvent: (event: TestStreamEvent) => void,
    signal?: AbortSignal,
  ): Promise<void> => {
    const response = await fetch(`/api/projects/${id}/tests/stream`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ command, ...options }),
      signal,
    });
    if (!response.ok || !response.body) {
      const message = await response
        .json()
        .then((value: { error?: string }) => value.error)
        .catch(() => null);
      throw new Error(message ?? `Test request failed with status ${response.status}.`);
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let newline = buffer.indexOf("\n");
        while (newline >= 0) {
          const line = buffer.slice(0, newline);
          buffer = buffer.slice(newline + 1);
          if (line.trim()) onEvent(JSON.parse(line) as TestStreamEvent);
          newline = buffer.indexOf("\n");
        }
      }
      if (buffer.trim()) onEvent(JSON.parse(buffer) as TestStreamEvent);
    } finally {
      reader.releaseLock();
    }
  },

  remove: (id: string) => request<{ ok: boolean }>(`/api/projects/${id}`, { method: "DELETE" }),

  gitStatus: (id: string) => request<GitStatus>(`/api/projects/${id}/git`),
  gitInit: (
    id: string,
    options: { initialCommit?: boolean; message?: string } = {},
  ) =>
    request<{ initialized: boolean; commit?: string; output: string }>(
      `/api/projects/${id}/git/init`,
      { method: "POST", body: JSON.stringify(options) },
    ),
  gitRemotes: (id: string) =>
    request<{ remotes: { name: string; url: string }[] }>(
      `/api/projects/${id}/git/remotes`,
    ),
  gitCreateCommit: (
    id: string,
    message: string,
    options: { stageAll?: boolean; files?: string[] } = {},
  ) =>
    request<{ output: string; commit?: string }>(`/api/projects/${id}/git/commit`, {
      method: "POST",
      body: JSON.stringify({ message, ...options }),
    }),
  gitSetRemote: (
    id: string,
    name: string,
    url: string,
    remove = false,
  ) =>
    request<{ ok: boolean; output: string }>(`/api/projects/${id}/git/remote`, {
      method: "POST",
      body: JSON.stringify({ name, url, remove }),
    }),
  gitPush: (
    id: string,
    options: { remote?: string; branch?: string; setUpstream?: boolean } = {},
  ) =>
    request<{ output: string; remote: string; branch: string }>(
      `/api/projects/${id}/git/push`,
      { method: "POST", body: JSON.stringify(options) },
    ),

  gitDiff: (id: string, file: string, base?: string) => {
    const params = new URLSearchParams({ file });
    if (base) params.set("base", base);
    return request<GitDiffResult>(`/api/projects/${id}/git/diff?${params.toString()}`);
  },

  gitCommits: (id: string, limit = 20, skip = 0) => {
    const params = new URLSearchParams({ limit: String(limit), skip: String(skip) });
    return request<GitCommitHistory>(`/api/projects/${id}/git/commits?${params.toString()}`);
  },

  gitCommit: (id: string, hash: string) =>
    request<GitCommitDetail>(`/api/projects/${id}/git/commits/${encodeURIComponent(hash)}`),

  gitCommitDiff: (id: string, hash: string, file: string) => {
    const params = new URLSearchParams({ file });
    return request<GitDiffResult>(
      `/api/projects/${id}/git/commits/${encodeURIComponent(hash)}/diff?${params.toString()}`,
    );
  },

  changes: (id: string) =>
    request<{ report: ChangeReport; analysis: AnalysisResult }>(`/api/projects/${id}/changes`, {
      method: "POST",
    }),

  contentInventory: (id: string) =>
    request<ContentInventory>(`/api/projects/${id}/content-inventory`),

  search: (projectId: string, query: string, limit = 20) =>
    request<CodeSearchResponse>(`/api/projects/${projectId}/search`, {
      method: "POST",
      body: JSON.stringify({ query, limit }),
    }),

  fs: {
    list: (folderPath?: string) => {
      const params = new URLSearchParams();
      if (folderPath) params.set("path", folderPath);
      return request<FolderListing>(`/api/fs/list?${params.toString()}`);
    },
  },

  mobileDevices: () => request<MobileDeviceReport>("/api/mobile/devices"),

  toolchains: (refresh = false, projectId?: string) => {
    const params = new URLSearchParams();
    if (refresh) params.set("refresh", "1");
    if (projectId) params.set("projectId", projectId);
    const query = params.toString();
    return request<ToolchainReport>(`/api/toolchains${query ? `?${query}` : ""}`);
  },

  installToolchain: (id: string, projectId?: string) =>
    request<ToolchainInstallResult>("/api/toolchains/install", {
      method: "POST",
      body: JSON.stringify({ id, projectId }),
    }),

  installRecommendedTools: (projectId?: string) =>
    request<{ results: ToolchainInstallResult[]; report: ToolchainReport }>(
      "/api/toolchains/install-recommended",
      {
        method: "POST",
        body: JSON.stringify({ projectId }),
      },
    ),

  mobileBoot: (projectId: string, platform: "ios" | "android", id: string) =>
    request<MobileBootResult>(`/api/projects/${projectId}/mobile/devices/boot`, {
      method: "POST",
      body: JSON.stringify({ platform, id }),
    }),

  mobileScreenshot: (projectId: string, platform: "ios" | "android", id: string) =>
    request<MobileScreenshotResult>(`/api/projects/${projectId}/mobile/devices/screenshot`, {
      method: "POST",
      body: JSON.stringify({ platform, id }),
    }),

  mobileOpenUrl: (projectId: string, platform: "ios" | "android", id: string, url: string) =>
    request<MobileOpenUrlResult>(`/api/projects/${projectId}/mobile/devices/open-url`, {
      method: "POST",
      body: JSON.stringify({ platform, id, url }),
    }),

  mobileLogs: (projectId: string, platform: "ios" | "android", id: string, limit = 200) =>
    request<MobileLogsResult>(`/api/projects/${projectId}/mobile/devices/logs`, {
      method: "POST",
      body: JSON.stringify({ platform, id, limit }),
    }),

  mobileCheck: (projectId: string, options: MobileCheckOptions) =>
    request<MobileCheckResult>(`/api/projects/${projectId}/mobile/check`, {
      method: "POST",
      body: JSON.stringify(options),
    }),

  mobileInstall: (projectId: string, platform: "ios" | "android", id: string, pathValue: string) =>
    request<MobileInstallResult>(`/api/projects/${projectId}/mobile/devices/install`, {
      method: "POST",
      body: JSON.stringify({ platform, id, path: pathValue }),
    }),

  mobileLaunch: (projectId: string, platform: "ios" | "android", id: string, target: string) =>
    request<MobileLaunchResult>(`/api/projects/${projectId}/mobile/devices/launch`, {
      method: "POST",
      body: JSON.stringify({ platform, id, target }),
    }),

  placeholderAsset: (projectId: string, input: PlaceholderAssetRequest) =>
    request<PlaceholderAssetResult>(`/api/projects/${projectId}/assets/placeholder`, {
      method: "POST",
      body: JSON.stringify(input),
    }),

  projectTools: (projectId: string) =>
    request<ProjectToolList>(`/api/projects/${projectId}/tools`),
  toolRegistry: (projectId: string) =>
    request<{
      builtIn: {
        action: string;
        groups: string[];
        description: string;
        whenToUse: string;
        example: string;
        permission?: "write" | "command";
        destructive?: boolean;
        tryable: boolean;
      }[];
      project: ProjectToolList["tools"];
    }>(`/api/projects/${projectId}/tool-registry`),
  tryBuiltinTool: (
    projectId: string,
    action: string,
    args: Record<string, unknown>,
    options: { allowWrite?: boolean; allowCommands?: boolean; confirmDestructive?: boolean } = {},
  ) =>
    request<{
      ok: boolean;
      observation: string;
      changedFiles: string[];
      evidence: { path: string; label?: string }[];
    }>(`/api/projects/${projectId}/tools/try`, {
      method: "POST",
      body: JSON.stringify({ action, args, ...options }),
    }),

  runProjectTool: (projectId: string, name: string, input?: Record<string, unknown>) =>
    request<{ tool: ProjectTool; result: RunCommandResult; input?: Record<string, unknown> }>(
      `/api/projects/${projectId}/tools/run`,
      {
        method: "POST",
        body: JSON.stringify({ name, input }),
      },
    ),

  checkGraphic: (projectId: string, pathValue: string, expectText?: string) =>
    request<GraphicCheckResult>(`/api/projects/${projectId}/graphics/check`, {
      method: "POST",
      body: JSON.stringify({ path: pathValue, expectText }),
    }),

  createGraphic: (projectId: string, input: GraphicRequest) =>
    request<GraphicResult>(`/api/projects/${projectId}/graphics`, {
      method: "POST",
      body: JSON.stringify(input),
    }),

  gameCheck: (projectId: string, options: GameCheckOptions = {}) =>
    request<GameCheckResult>(`/api/projects/${projectId}/game-check`, {
      method: "POST",
      body: JSON.stringify(options),
    }),

  browserCheck: (projectId: string, options: BrowserCheckOptions = {}) =>
    request<BrowserCheckResult>(`/api/projects/${projectId}/browser-check`, {
      method: "POST",
      body: JSON.stringify(options),
    }),

  browserCheckStatus: () =>
    request<{ available: boolean }>("/api/browser-check/status"),

  tasks: {
    get: (projectId: string) =>
      request<{ queue: ProjectTaskQueue | null; history?: ProjectTaskHistoryEntry[] }>(
        `/api/projects/${projectId}/tasks`,
      ),
    update: (
      projectId: string,
      taskId: string,
      patch: Partial<
        Pick<
          ProjectTask,
          | "title"
          | "detail"
          | "acceptance"
          | "status"
          | "effort"
          | "role"
          | "tokenBudget"
          | "costBudgetUsd"
          | "dependsOn"
          | "notes"
        >
      >,
    ) =>
      request<{ queue: ProjectTaskQueue }>(
        `/api/projects/${projectId}/tasks/${encodeURIComponent(taskId)}`,
        { method: "PATCH", body: JSON.stringify(patch) },
      ),
    remove: (projectId: string, taskId: string) =>
      request<{ queue: ProjectTaskQueue }>(
        `/api/projects/${projectId}/tasks/${encodeURIComponent(taskId)}`,
        { method: "DELETE" },
      ),
    reorder: (projectId: string, order: string[]) =>
      request<{ queue: ProjectTaskQueue }>(`/api/projects/${projectId}/tasks/reorder`, {
        method: "POST",
        body: JSON.stringify({ order }),
      }),
    plan: (projectId: string, instruction: string, language?: string, replan = false) =>
      request<ProjectTaskQueue>(`/api/projects/${projectId}/tasks/plan`, {
        method: "POST",
        body: JSON.stringify({ instruction, language, replan }),
      }),
    loopStream: async (
      projectId: string,
      instruction: string,
      options: {
        activeFile?: string;
        provider?: AiProviderId;
        model?: string;
        allowWrite?: boolean;
        allowCommands?: boolean;
        language?: string;
        maxTasks?: number;
        maxMinutes?: number;
        parallelTasks?: number;
        replan?: boolean;
        retryFailed?: boolean;
        resetBudgets?: boolean;
        agentProfile?: string;
        clarified?: boolean;
        confirmed?: boolean;
        intent?: IntentAnalysis;
        workspaceMode?: "ask" | "plan" | "build" | "research";
        specVerify?: boolean;
        tokenBudget?: number;
        costBudgetUsd?: number;
        history?: { role: "user" | "assistant"; content: string }[];
        liveBrowser?: boolean;
      },
      onEvent: (event: AiAgentEvent) => void,
      signal?: AbortSignal,
    ): Promise<void> => {
      const response = await fetch(`/api/projects/${projectId}/ai/loop/stream`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ instruction, ...options }),
        signal,
      });
      if (!response.ok || !response.body) {
        const message = await response
          .json()
          .then((value: { error?: string }) => value.error)
          .catch(() => null);
        throw new Error(message ?? `Task loop failed with status ${response.status}.`);
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          let newline = buffer.indexOf("\n");
          while (newline >= 0) {
            const line = buffer.slice(0, newline);
            buffer = buffer.slice(newline + 1);
            if (line.trim()) onEvent(JSON.parse(line) as AiAgentEvent);
            newline = buffer.indexOf("\n");
          }
        }
        if (buffer.trim()) onEvent(JSON.parse(buffer) as AiAgentEvent);
      } finally {
        reader.releaseLock();
      }
    },
  },

  lsp: {
    status: () =>
      request<{
        available: boolean;
        languages: string[];
        servers: {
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
        }[];
      }>("/api/lsp/status"),
    diagnostics: (projectId: string, path: string, content?: string) =>
      request<{ supported: boolean; diagnostics: LspDiagnostic[]; reason?: string }>(
        `/api/projects/${projectId}/lsp/diagnostics`,
        { method: "POST", body: JSON.stringify({ path, content }) },
      ),
    hover: (
      projectId: string,
      path: string,
      line: number,
      character: number,
      content?: string,
    ) =>
      request<{ hover: LspHover | null }>(`/api/projects/${projectId}/lsp/hover`, {
        method: "POST",
        body: JSON.stringify({ path, line, character, content }),
      }),
    completion: (
      projectId: string,
      path: string,
      line: number,
      character: number,
      content?: string,
    ) =>
      request<{ items: LspCompletionItem[] }>(
        `/api/projects/${projectId}/lsp/completion`,
        { method: "POST", body: JSON.stringify({ path, line, character, content }) },
      ),
    definition: (
      projectId: string,
      path: string,
      line: number,
      character: number,
      content?: string,
    ) =>
      request<{ locations: LspLocation[] }>(
        `/api/projects/${projectId}/lsp/definition`,
        { method: "POST", body: JSON.stringify({ path, line, character, content }) },
      ),
    references: (
      projectId: string,
      path: string,
      line: number,
      character: number,
      content?: string,
    ) =>
      request<{ locations: LspLocation[] }>(
        `/api/projects/${projectId}/lsp/references`,
        { method: "POST", body: JSON.stringify({ path, line, character, content }) },
      ),
  },

  plans: {
    list: (projectId: string) =>
      request<{ plans: AiPlanSummary[] }>(`/api/projects/${projectId}/plans`),
    get: (projectId: string, name: string) =>
      request<{ path: string; content: string }>(
        `/api/projects/${projectId}/plans/${encodeURIComponent(name)}`,
      ),
    project: (projectId: string) =>
      request<{ path: string; content: string }>(
        `/api/projects/${projectId}/project-plan`,
      ),
  },

  ai: {
    stop: (projectId: string) =>
      request<{ stopped: number }>(`/api/projects/${projectId}/ai/stop`, {
        method: "POST",
      }),

    autoConfigureAgents: () =>
      request<AiAgentAutoResult>("/api/ai/agents/auto", {
        method: "POST",
        body: JSON.stringify({}),
      }),

    catalog: () => request<{ catalog: ModelCatalog | null }>("/api/ai/catalog"),
    probes: () => request<{ models: ModelProbeMap }>("/api/ai/probes"),

    probeModel: (provider: string, model: string) =>
      request<ModelProbeResult>("/api/ai/probes", {
        method: "POST",
        body: JSON.stringify({ provider, model }),
      }),


    modelHealth: () => request<ModelHealthReport>("/api/ai/model-health"),

    localModels: () =>
      request<{
        installed: boolean;
        running: boolean;
        models: string[];
        diskModels: string[];
        baseUrl: string;
        modelsDir: string;
        fromDisk: boolean;
        modelSizes: Record<string, number>;
        cacheBytes: number;
        disk: { path: string; totalBytes: number; freeBytes: number };
        error?: string;
      }>("/api/ai/local/status"),
    discoverLocalModels: () =>
      request<{ dirs: { dir: string; models: string[]; sizeBytes: number }[] }>(
        "/api/ai/local/discover",
      ),
    startLocalModels: () =>
      request<{
        installed: boolean;
        running: boolean;
        models: string[];
        diskModels: string[];
        baseUrl: string;
        modelsDir: string;
        fromDisk: boolean;
        modelSizes: Record<string, number>;
        cacheBytes: number;
        disk: { path: string; totalBytes: number; freeBytes: number };
        error?: string;
      }>("/api/ai/local/start", { method: "POST", body: "{}" }),
    pullLocalModel: (model: string) =>
      request<{ ok: boolean; model: string; output: string }>("/api/ai/local/pull", {
        method: "POST",
        body: JSON.stringify({ model }),
      }),

    pricing: () => request<PricingReport>("/api/ai/pricing"),

    refreshPricing: () =>
      request<PricingReport>("/api/ai/pricing/refresh", {
        method: "POST",
      }),

    importCatalog: (input: { json?: string; url?: string; replace?: boolean }) =>
      request<CatalogImportResult>("/api/ai/catalog/import", {
        method: "POST",
        body: JSON.stringify(input),
      }),

    clearCatalog: () => request<{ ok: boolean }>("/api/ai/catalog", { method: "DELETE" }),

    settings: () => request<AiSettingsPublic>("/api/ai/settings"),

    updateSettings: (input: AiSettingsInput) =>
      request<AiSettingsPublic>("/api/ai/settings", {
        method: "PUT",
        body: JSON.stringify(input),
      }),

    test: (provider?: AiProviderId, model?: string) =>
      request<AiTestResult>("/api/ai/test", {
        method: "POST",
        body: JSON.stringify({ provider, model }),
      }),

    prompts: (projectId?: string) =>
      request<{ prompts: AiPromptDefinition[] }>(
        `/api/prompts${projectId ? `?projectId=${encodeURIComponent(projectId)}` : ""}`,
      ),

    promptVersionContent: (
      id: string,
      version: number,
      scope: "global" | "project",
      projectId?: string,
    ) => {
      const params = new URLSearchParams({ scope });
      if (projectId) params.set("projectId", projectId);
      return request<AiPromptVersionContent>(
        `/api/prompts/${encodeURIComponent(id)}/versions/${version}?${params.toString()}`,
      );
    },

    savePrompt: (id: string, system: string, projectId?: string) =>
      request<AiPromptDefinition>(`/api/prompts/${encodeURIComponent(id)}`, {
        method: "PUT",
        body: JSON.stringify({ system, projectId }),
      }),

    resetPrompt: (id: string, projectId?: string) =>
      request<AiPromptDefinition>(
        `/api/prompts/${encodeURIComponent(id)}${projectId ? `?projectId=${encodeURIComponent(projectId)}` : ""}`,
        { method: "DELETE" },
      ),

    previewPrompt: (
      id: string,
      projectId?: string,
      variables?: Record<string, string>,
    ) =>
      request<AiPromptDefinition & { preview: string }>(
        `/api/prompts/${encodeURIComponent(id)}/preview`,
        {
          method: "POST",
          body: JSON.stringify({ projectId, variables }),
        },
      ),

    testPrompt: (
      id: string,
      input: { projectId?: string; system?: string; message?: string; variables?: Record<string, string> },
    ) =>
      request<{
        ok: boolean;
        provider: string;
        model: string;
        latencyMs: number;
        text: string;
        tokenUsage?: { inputTokens: number; outputTokens: number; totalTokens: number };
        preview: string;
      }>(`/api/prompts/${encodeURIComponent(id)}/test`, {
        method: "POST",
        body: JSON.stringify(input),
      }),

    models: (provider: AiProviderId, refresh = false) =>
      request<{ models: string[] }>(
        `/api/ai/models?provider=${encodeURIComponent(provider)}${refresh ? "&refresh=1" : ""}`,
      ),

    symbol: (
      projectId: string,
      symbolId: string,
      provider?: AiProviderId,
      model?: string,
      force?: boolean,
      language?: string,
    ) =>
      request<AiSymbolAnalysis>(`/api/projects/${projectId}/ai/symbol`, {
        method: "POST",
        body: JSON.stringify({ symbolId, provider, model, force, language }),
      }),

    scope: (
      projectId: string,
      nodeId: string,
      provider?: AiProviderId,
      model?: string,
      force?: boolean,
      language?: string,
    ) =>
      request<AiScopeSummary>(`/api/projects/${projectId}/ai/scope`, {
        method: "POST",
        body: JSON.stringify({ nodeId, provider, model, force, language }),
      }),

    flows: (projectId: string, provider?: AiProviderId, model?: string, force?: boolean, language?: string) =>
      request<AiBusinessFlowsResult>(`/api/projects/${projectId}/ai/flows`, {
        method: "POST",
        body: JSON.stringify({ provider, model, force, language }),
      }),

    summary: (projectId: string, provider?: AiProviderId, model?: string, force?: boolean, language?: string) =>
      request<AiProjectSummary>(`/api/projects/${projectId}/ai/summary`, {
        method: "POST",
        body: JSON.stringify({ provider, model, force, language }),
      }),

    unresolved: (
      projectId: string,
      nodeId: string,
      provider?: AiProviderId,
      model?: string,
      force?: boolean,
      language?: string,
    ) =>
      request<AiUnresolvedAnalysis>(`/api/projects/${projectId}/ai/unresolved`, {
        method: "POST",
        body: JSON.stringify({ nodeId, provider, model, force, language }),
      }),

    review: (
      projectId: string,
      provider?: AiProviderId,
      model?: string,
      force?: boolean,
      files?: string[],
      base?: string,
      language?: string,
    ) =>
      request<AiReviewResult>(`/api/projects/${projectId}/ai/review`, {
        method: "POST",
        body: JSON.stringify({ provider, model, force, files, base, language }),
      }),

    chat: (
      projectId: string,
      question: string,
      history: { role: "user" | "assistant"; content: string }[],
      provider?: AiProviderId,
      model?: string,
      language?: string,
    ) =>
      request<AiChatResult>(`/api/projects/${projectId}/ai/chat`, {
        method: "POST",
        body: JSON.stringify({ question, history, provider, model, language }),
      }),

    generateTests: (
      projectId: string,
      sourceFile: string,
      framework?: string,
      instruction?: string,
      provider?: AiProviderId,
      model?: string,
    ) =>
      request<AiTestGenerationResult>(`/api/projects/${projectId}/ai/tests`, {
        method: "POST",
        body: JSON.stringify({ sourceFile, framework, instruction, provider, model }),
      }),

    resolvePermission: (
      projectId: string,
      requestId: string,
      decision: "once" | "always" | "deny",
    ) =>
      request<{ ok: boolean; decision: string }>(
        `/api/projects/${projectId}/agent/permissions/${encodeURIComponent(requestId)}`,
        {
          method: "POST",
          body: JSON.stringify({ decision }),
        },
      ),

    agent: (
      projectId: string,
      instruction: string,
      options: {
        activeFile?: string;
        provider?: AiProviderId;
        model?: string;
        allowWrite?: boolean;
        allowCommands?: boolean;
        language?: string;
        maxSteps?: number;
        mode?: "ask" | "coding" | "auto";
        history?: { role: "user" | "assistant"; content: string }[];
      } = {},
    ) =>
      request<AiAgentResult>(`/api/projects/${projectId}/ai/agent`, {
        method: "POST",
        body: JSON.stringify({ instruction, ...options }),
      }),

    agentStream: async (
      projectId: string,
      instruction: string,
      options: {
        activeFile?: string;
        provider?: AiProviderId;
        model?: string;
        allowWrite?: boolean;
        allowCommands?: boolean;
        language?: string;
        maxSteps?: number;
        mode?: "ask" | "coding" | "auto";
        workspaceMode?: "ask" | "plan" | "build" | "research";
        history?: { role: "user" | "assistant"; content: string }[];
        clarified?: boolean;
        liveBrowser?: boolean;
      },
      onEvent: (event: AiAgentEvent) => void,
      signal?: AbortSignal,
    ): Promise<void> => {
      const response = await fetch(`/api/projects/${projectId}/ai/agent/stream`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ instruction, ...options }),
        signal,
      });
      if (!response.ok || !response.body) {
        const message = await response
          .json()
          .then((value: { error?: string }) => value.error)
          .catch(() => null);
        throw new Error(message ?? `Agent request failed with status ${response.status}.`);
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          let newline = buffer.indexOf("\n");
          while (newline >= 0) {
            const line = buffer.slice(0, newline);
            buffer = buffer.slice(newline + 1);
            if (line.trim()) onEvent(JSON.parse(line) as AiAgentEvent);
            newline = buffer.indexOf("\n");
          }
        }
        if (buffer.trim()) onEvent(JSON.parse(buffer) as AiAgentEvent);
      } finally {
        reader.releaseLock();
      }
    },
  },
};

export type {
  AiAgentResult,
  AiBusinessFlowsResult,
  AiChatResult,
  AiProjectSummary,
  AiProviderId,
  AiReviewResult,
  AiScopeSummary,
  AiSettingsPublic,
  AiSymbolAnalysis,
  AiTestGenerationResult,
  AiTestResult,
  AiUsageReport,
  AiUnresolvedAnalysis,
  AnalysisResult,
  BackgroundJob,
  BackgroundJobRead,
  ChangeReport,
  CodeSearchResponse,
  FolderListing,
  GitCommitDetail,
  GitCommitHistory,
  GitDiffResult,
  GitStatus,
  GraphNodeKind,
  RecentProject,
  SourceResponse,
  TestDiscovery,
  TestRunResult,
};
