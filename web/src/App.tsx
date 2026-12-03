import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUp,
  BrainCircuit,
  ChevronRight,
  Clapperboard,
  Code2,
  Crosshair,
  FolderTree,
  GitBranch,
  GitCommitHorizontal,
  GitCompareArrows,
  Image as ImageIcon,
  Loader2,
  Lock,
  MessageSquare,
  Network,
  PanelRight,
  RefreshCw,
  Settings2,
  ShieldCheck,
  Sparkles,
  WifiOff,
  TriangleAlert,
  Wrench,
  X,
} from "lucide-react";
import { api, type AnalysisResult, type ChangeReport, type GitStatus, type RecentProject } from "./api";
import { EmptyState, OpenProjectDialog } from "./components/EmptyState";
import { GraphCanvas } from "./components/GraphCanvas";
import { Inspector } from "./components/Inspector";
import { Sidebar } from "./components/Sidebar";
import { AiSettingsDialog } from "./components/AiSettingsDialog";
import { AiChatDrawer } from "./components/AiChatDrawer";
import { AiReviewDialog } from "./components/AiReviewDialog";
import { AiFlowsDialog } from "./components/AiFlowsDialog";
import { GitSummary } from "./components/GitSummary";
import { GitHistory } from "./components/GitHistory";
import { GitCommitDialog } from "./components/GitCommitDialog";
import { ShowcaseDemo, type ShowcaseActions } from "./components/ShowcaseDemo";
import { BusinessFlowPanel } from "./components/BusinessFlowPanel";
import { TourButton } from "./components/TourButton";
import { IndexStatusBadge } from "./components/IndexStatusBadge";
import { SettingsScreen, type SettingsTab } from "./components/SettingsScreen";
import { ToolsStudio } from "./components/ToolsStudio";
import type { AiSettingsPublic } from "../../shared/ai";
import { buildViewGraph, findDataFlowStart, type CommitHighlight, type ViewMode } from "./lib/viewGraph";
import { build3DGraph } from "./lib/threeGraph";
import { formatNumber } from "./lib/constants";
import { useI18n } from "./i18n";
import { activeProvider } from "./lib/ai";
import { updateStudioPrefs, useStudioPrefs } from "./lib/prefs";
import { desktopUpdates, type DesktopUpdateState } from "./desktopUpdates";
import type { GitChangedFile, GitCommit, GraphNode, ProjectTemplateId } from "../../shared/types";

const LAST_PROJECT_KEY = "cie:last-project";
const LAST_PATH_KEY = "cie:last-path";
const Universe3D = lazy(() => import("./components/Universe3D"));
const CodeStudio = lazy(() =>
  import("./components/CodeStudio").then((module) => ({ default: module.CodeStudio })),
);
const ChatStudio = lazy(() =>
  import("./components/ChatStudio").then((module) => ({ default: module.ChatStudio })),
);
const ImageStudio = lazy(() =>
  import("./components/ImageStudio").then((module) => ({ default: module.ImageStudio })),
);
const VideoStudio = lazy(() =>
  import("./components/VideoStudio").then((module) => ({ default: module.VideoStudio })),
);

const MODE_LABEL: Record<ViewMode, string> = {
  universe: "Project Universe",
  files: "File Map",
  functions: "Call Graph",
  architecture: "Architecture",
  changes: "Changes since analysis",
  impact: "Impact analysis",
  heatmap: "Dependency heatmap",
  flows: "Data & business flows",
  "3d": "3D Explorer",
};

const ANALYSIS_STEP_KEYS = [
  "Scanning file tree",
  "Parsing TypeScript AST",
  "Resolving symbols and calls",
  "Building knowledge graph",
];

function toRecent(result: AnalysisResult): RecentProject {
  return {
    id: result.id,
    projectName: result.projectName,
    rootPath: result.rootPath,
    createdAt: result.createdAt,
    lastOpenedAt: new Date().toISOString(),
    stats: result.stats,
    warnings: result.warnings,
    languages: result.languages,
    frameworks: result.frameworks,
    git: result.git,
  };
}

function folderOf(filePath: string): string | null {
  return filePath.includes("/") ? filePath.slice(0, filePath.lastIndexOf("/")) : null;
}

export default function App() {
  const { t, tn, locale, localeInfo, locales, setLocale } = useI18n();
  const analysisSteps = ANALYSIS_STEP_KEYS.map((key) => t(key));
  const [logoVersion] = useState(() => Date.now().toString(36));
  const [product, setProduct] = useState<"intelligence" | "studio" | "chat" | "tools" | "image" | "video">(() => {
    const stored = localStorage.getItem("cie:product");
    return stored === "studio" || stored === "chat" || stored === "image" || stored === "video"
      ? stored
      : "intelligence";
  });

  useEffect(() => {
    for (const link of document.querySelectorAll<HTMLLinkElement>('link[rel="icon"], link[rel="apple-touch-icon"]')) {
      link.href = `/cbe.png?v=${logoVersion}`;
    }
  }, [logoVersion]);

  useEffect(() => {
    localStorage.setItem("cie:product", product);
  }, [product]);
  const [online, setOnline] = useState(() =>
    typeof navigator === "undefined" ? true : navigator.onLine,
  );
  useEffect(() => {
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [recent, setRecent] = useState<RecentProject[]>([]);
  const [mode, setMode] = useState<ViewMode>("universe");
  const [selectedFolder, setSelectedFolder] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [focusNodeId, setFocusNodeId] = useState<string | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>("project");
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [depth, setDepth] = useState(1);
  const [inspectorOpen, setInspectorOpen] = useState(() => window.innerWidth > 1120);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogMode, setDialogMode] = useState<"open" | "create">("open");
  const [studioInitialPrompt, setStudioInitialPrompt] = useState("");
  const [studioAutoRunPrompt, setStudioAutoRunPrompt] = useState(false);
  const [chatInitialPrompt, setChatInitialPrompt] = useState("");
  const [chatAutoRunPrompt, setChatAutoRunPrompt] = useState(false);
  const prefs = useStudioPrefs();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>(
    () => (localStorage.getItem("cie:settings-tab") as SettingsTab | null) ?? "general",
  );
  const [settingsModelsAdd, setSettingsModelsAdd] = useState(false);
  const [settingsFocus, setSettingsFocus] = useState<"updates" | null>(null);
  const [desktopUpdate, setDesktopUpdate] = useState<DesktopUpdateState | null>(null);

  useEffect(() => {
    const bridge = desktopUpdates();
    if (!bridge) return;
    let active = true;
    const apply = (state: DesktopUpdateState) => {
      if (active) setDesktopUpdate(state);
    };
    void bridge.getState().then(apply).catch(() => undefined);
    const off = bridge.onState(apply);
    const timer = window.setTimeout(() => {
      void bridge
        .getState()
        .then((state) => {
          if (!active || state.status !== "idle") return;
          return Promise.race([
            bridge.check(),
            new Promise<never>((_, reject) =>
              window.setTimeout(() => reject(new Error("update check timeout")), 20_000),
            ),
          ]);
        })
        .then((state) => {
          if (state) apply(state);
        })
        .catch(() => undefined);
    }, 2_000);
    return () => {
      active = false;
      off();
      window.clearTimeout(timer);
    };
  }, []);
  const [gitStatus, setGitStatus] = useState<GitStatus | null>(null);
  const [changeReport, setChangeReport] = useState<ChangeReport | null>(null);
  const [gitLoading, setGitLoading] = useState(false);
  const [changeBusy, setChangeBusy] = useState(false);
  const [commitDialog, setCommitDialog] = useState<{ hash: string; subject: string } | null>(null);
  const [commitHighlight, setCommitHighlight] = useState<CommitHighlight | null>(null);
  const [showcaseOpen, setShowcaseOpen] = useState(false);
  const [aiSettings, setAiSettings] = useState<AiSettingsPublic | null>(null);
  const [aiSettingsOpen, setAiSettingsOpen] = useState(false);
  const [aiSettingsAdd, setAiSettingsAdd] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [flowsOpen, setFlowsOpen] = useState(false);
  const [clusterFunctions, setClusterFunctions] = useState(false);
  const [fullTree, setFullTree] = useState(true);
  const [focusMode, setFocusMode] = useState(false);
  const [flowMode, setFlowMode] = useState<"data" | "business">("data");
  const [workspaceUpdate, setWorkspaceUpdate] = useState<{
    createdAt: string;
    changedPaths: string[];
    stats?: AnalysisResult["stats"];
  } | null>(null);
  const [busy, setBusy] = useState<null | "analyze" | "load" | "rescan">(null);
  const [bootLoading, setBootLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const [lastPath, setLastPath] = useState(() => localStorage.getItem(LAST_PATH_KEY) ?? "");
  // Guards against a slow rescan/load from overwriting the project the user
  // switched to afterwards.
  const projectRequestRef = useRef(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { projects } = await api.recent();
        if (cancelled) return;
        setRecent(projects);
        const lastId = localStorage.getItem(LAST_PROJECT_KEY);
        if (lastId && projects.some((project) => project.id === lastId)) {
          const requestId = ++projectRequestRef.current;
          try {
            const result = await api.project(lastId);
            if (!cancelled && requestId === projectRequestRef.current) applyAnalysis(result);
          } catch {
            if (requestId === projectRequestRef.current) {
              localStorage.removeItem(LAST_PROJECT_KEY);
            }
          }
        }
      } catch (requestError) {
        if (!cancelled) setError(requestError instanceof Error ? requestError.message : t("Could not connect to the server"));
      } finally {
        if (!cancelled) setBootLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!busy) {
      setStep(0);
      return;
    }
    const timer = window.setInterval(() => {
      setStep((current) => Math.min(current + 1, analysisSteps.length - 1));
    }, 800);
    return () => window.clearInterval(timer);
  }, [busy]);

  useEffect(() => {
    if (!analysis) return;
    const source = new EventSource(`/api/projects/${analysis.id}/events`);
    source.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data) as {
          type: string;
          changedPaths?: string[];
          summary?: { createdAt: string; stats: AnalysisResult["stats"] };
          message?: string;
        };
        if (payload.type === "updated" && payload.summary) {
          setWorkspaceUpdate({
            createdAt: payload.summary.createdAt,
            changedPaths: payload.changedPaths ?? [],
            stats: payload.summary.stats,
          });
        } else if (payload.type === "error" && payload.message) {
          setError(payload.message);
        }
      } catch {
        // ignore malformed events
      }
    };
    return () => source.close();
  }, [analysis?.id]);

  useEffect(() => {
    api.ai
      .settings()
      .then(setAiSettings)
      .catch(() => {
        // AI is optional; the static map remains fully usable.
      });
  }, []);

  useEffect(() => {
    if (!analysis || mode !== "changes" || gitStatus) return;
    let cancelled = false;
    setGitLoading(true);
    api
      .gitStatus(analysis.id)
      .then((status) => {
        if (!cancelled) setGitStatus(status);
      })
      .catch((requestError: unknown) => {
        if (!cancelled) setError(requestError instanceof Error ? requestError.message : t("Could not load Git status"));
      })
      .finally(() => {
        if (!cancelled) setGitLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [analysis?.id, mode, gitStatus]);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        const input = document.querySelector<HTMLInputElement>(".search-box input");
        input?.focus();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  function goHome() {
    setAnalysis(null);
    setDialogOpen(false);
    setError(null);
    setProduct("studio");
    setMode("universe");
    setSelectedFolder(null);
    setSelectedFile(null);
    setFocusNodeId(null);
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    localStorage.removeItem(LAST_PROJECT_KEY);
    localStorage.setItem("cie:product", "intelligence");
  }

  function applyAnalysis(result: AnalysisResult, reset = true) {
    setAnalysis(result);
    setGitStatus(null);
    setChangeReport(null);
    setCommitDialog(null);
    setCommitHighlight(null);
    setShowcaseOpen(false);
    localStorage.setItem(LAST_PROJECT_KEY, result.id);
    setRecent((current) => [toRecent(result), ...current.filter((project) => project.id !== result.id)].slice(0, 20));

    if (reset) {
      setMode("universe");
      setSelectedFolder(null);
      setSelectedFile(null);
      setFocusNodeId(null);
      setSelectedNodeId("project");
      setSelectedEdgeId(null);
      setDepth(1);
      setFocusMode(false);
    } else {
      if (selectedFolder && !result.nodes.some((node) => node.kind === "folder" && node.filePath === selectedFolder)) {
        setSelectedFolder(null);
      }
      if (selectedFile && !result.files.some((file) => file.path === selectedFile)) {
        setSelectedFile(null);
        setFocusNodeId(null);
        setMode("universe");
        setSelectedNodeId("project");
      } else if (selectedNodeId && !result.nodes.some((node) => node.id === selectedNodeId)) {
        setSelectedNodeId("project");
      }
      setSelectedEdgeId(null);
    }
  }

  async function analyze(path: string) {
    if (busy) return;
    const requestId = ++projectRequestRef.current;
    setBusy("analyze");
    setError(null);
    try {
      const result = await api.analyze(path);
      if (requestId !== projectRequestRef.current) return;
      applyAnalysis(result);
      localStorage.setItem(LAST_PATH_KEY, path);
      setLastPath(path);
      setDialogOpen(false);
    } catch (requestError) {
      if (requestId === projectRequestRef.current) {
        setError(requestError instanceof Error ? requestError.message : t("Analysis failed"));
      }
    } finally {
      if (requestId === projectRequestRef.current) setBusy(null);
    }
  }

  async function createProject(input: {
    parentPath: string;
    name: string;
    template: ProjectTemplateId;
    brief: string;
    autoRun: boolean;
    workspace: "studio" | "chat";
  }) {
    if (busy) return;
    setBusy("analyze");
    setError(null);
    try {
      const created = await api.scaffoldProject(input);
      const result = await api.analyze(created.rootPath);
      applyAnalysis(result);
      localStorage.setItem(LAST_PATH_KEY, created.rootPath);
      setLastPath(created.rootPath);
      setDialogOpen(false);
      if (input.workspace === "chat") {
        setProduct("chat");
        setChatInitialPrompt(input.brief);
        setChatAutoRunPrompt(Boolean(input.brief));
      } else {
        setProduct("studio");
        setStudioInitialPrompt(
          input.brief
            ? `Build this project: ${input.brief}\n\nThe project was just created from the ${created.template} template. Inspect the existing files first, then implement the request with tools. Run the detected typecheck/build command before finishing.`
            : "",
        );
        setStudioAutoRunPrompt(input.autoRun && Boolean(input.brief));
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : t("Project could not be created"));
    } finally {
      setBusy(null);
    }
  }

  async function createQuickChat() {
    if (!activeProvider(aiSettings)) {
      setAiSettingsAdd(false);
      setAiSettingsOpen(true);
      return;
    }
    if (busy) return;
    setBusy("analyze");
    setError(null);
    try {
      const created = await api.quickProject();
      const result = await api.analyze(created.rootPath);
      applyAnalysis(result);
      localStorage.setItem(LAST_PATH_KEY, created.rootPath);
      setLastPath(created.rootPath);
      setDialogOpen(false);
      setProduct("chat");
      setChatInitialPrompt("");
      setChatAutoRunPrompt(false);
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : t("Quick chat project could not be created"),
      );
    } finally {
      setBusy(null);
    }
  }

  function openProjectDialog(mode: "open" | "create") {
    setDialogMode(mode);
    setDialogOpen(true);
  }

  async function loadRecent(project: RecentProject): Promise<boolean> {
    if (busy === "analyze") return false;
    const requestId = ++projectRequestRef.current;
    setBusy("load");
    setError(null);
    try {
      const result = await api.project(project.id);
      if (requestId !== projectRequestRef.current) return false;
      applyAnalysis(result);
      return true;
    } catch (requestError) {
      if (requestId === projectRequestRef.current) {
        setError(requestError instanceof Error ? requestError.message : t("Project could not be loaded"));
      }
      return false;
    } finally {
      if (requestId === projectRequestRef.current) setBusy(null);
    }
  }

  async function openRecentWithPrompt(project: RecentProject, prompt: string) {
    if (!prompt.trim()) return;
    const loaded = await loadRecent(project);
    if (!loaded) return;
    setStudioInitialPrompt(prompt);
    setStudioAutoRunPrompt(true);
  }

  async function rescan() {
    if (!analysis || busy) return;
    const requestId = ++projectRequestRef.current;
    setBusy("rescan");
    setError(null);
    try {
      const result = await api.rescan(analysis.id);
      if (requestId !== projectRequestRef.current) return;
      applyAnalysis(result, false);
    } catch (requestError) {
      if (requestId === projectRequestRef.current) {
        setError(requestError instanceof Error ? requestError.message : t("Rescan failed"));
      }
    } finally {
      if (requestId === projectRequestRef.current) setBusy(null);
    }
  }

  async function reloadUpdatedAnalysis() {
    if (!analysis) return;
    const requestId = projectRequestRef.current;
    setError(null);
    try {
      const result = await api.project(analysis.id);
      if (requestId !== projectRequestRef.current) return;
      setAnalysis(result);
      setChangeReport(null);
      setGitStatus(null);
      setCommitDialog(null);
      setCommitHighlight(null);
      setWorkspaceUpdate(null);
      setRecent((current) => [toRecent(result), ...current.filter((project) => project.id !== result.id)].slice(0, 20));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : t("Project could not be loaded"));
    }
  }

  async function ensureGitStatus(): Promise<GitStatus | null> {
    if (!analysis) return null;
    if (gitStatus) return gitStatus;
    try {
      const status = await api.gitStatus(analysis.id);
      setGitStatus(status);
      return status;
    } catch {
      return null;
    }
  }

  async function analyzeChanges() {
    if (!analysis || changeBusy) return;
    setChangeBusy(true);
    setError(null);
    try {
      const { report, analysis: next } = await api.changes(analysis.id);
      setChangeReport(report);
      setGitStatus(report.git);
      setAnalysis(next);
      localStorage.setItem(LAST_PROJECT_KEY, next.id);
      setRecent((current) => [toRecent(next), ...current.filter((project) => project.id !== next.id)].slice(0, 20));
      setMode("changes");
      setSelectedEdgeId(null);
      const first = report.files[0];
      if (first) {
        setSelectedFile(first.path);
        setSelectedFolder(folderOf(first.path));
        setSelectedNodeId(`file:${first.path}`);
        setInspectorOpen(true);
      } else {
        setSelectedNodeId(null);
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : t("Change analysis failed"));
    } finally {
      setChangeBusy(false);
    }
  }

  async function removeRecent(id: string) {
    try {
      await api.remove(id);
      setRecent((current) => current.filter((project) => project.id !== id));
      if (analysis?.id === id) {
        setAnalysis(null);
        localStorage.removeItem(LAST_PROJECT_KEY);
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : t("Project could not be removed"));
    }
  }

  function selectGraphNode(id: string | null) {
    setSelectedNodeId(id);
    setSelectedEdgeId(null);
    if (!id) return;
    setInspectorOpen(true);
    // In 3D, a single click only inspects the node. Drilling into a folder or
    // file happens on double-click so the current 3D neighborhood stays intact.
    if (mode === "3d") return;
    const node = analysis?.nodes.find((item) => item.id === id);
    if (node?.kind === "file" && node.filePath) {
      setSelectedFile(node.filePath);
      setSelectedFolder(folderOf(node.filePath));
    } else if (node?.kind === "folder" && node.filePath) {
      setSelectedFolder(node.filePath);
    }
  }

  function openFolder(path: string) {
    const normalized = path || null;
    setMode("files");
    setFocusMode(false);
    setSelectedFolder(normalized);
    setSelectedFile(null);
    setFocusNodeId(null);
    setSelectedEdgeId(null);
    setSelectedNodeId(normalized ? `folder:${normalized}` : "project");
  }

  function openFile(filePath: string) {
    setSelectedFolder(folderOf(filePath));
    setSelectedFile(filePath);
    setMode("functions");
    setFocusMode(false);
    setFocusNodeId(null);
    setSelectedEdgeId(null);
    setSelectedNodeId(`file:${filePath}`);
  }

  function revealNode(node: GraphNode) {
    if (mode === "3d") {
      if (node.filePath) {
        if (node.kind === "folder") {
          setSelectedFolder(node.filePath);
          setSelectedFile(null);
        } else {
          setSelectedFile(node.filePath);
          setSelectedFolder(folderOf(node.filePath));
        }
      }
      setSelectedNodeId(node.id);
      setSelectedEdgeId(null);
      setFocusNodeId(null);
      setInspectorOpen(true);
      return;
    }
    if (node.kind === "folder" && node.filePath) {
      openFolder(node.filePath);
      return;
    }
    if (node.kind === "file" && node.filePath) {
      openFile(node.filePath);
      return;
    }
    if (node.filePath) {
      setSelectedFolder(folderOf(node.filePath));
      setSelectedFile(node.filePath);
      setMode("functions");
      setFocusNodeId(null);
      setSelectedEdgeId(null);
      setSelectedNodeId(node.id);
      setInspectorOpen(true);
      return;
    }
    setMode("functions");
    setFocusNodeId(null);
    setSelectedEdgeId(null);
    setSelectedNodeId(node.id);
    setInspectorOpen(true);
  }

  function focusNode(id: string) {
    if (mode === "3d") {
      const node = analysis?.nodes.find((item) => item.id === id);
      if (node?.filePath) {
        if (node.kind === "folder") {
          setSelectedFolder(node.filePath);
          setSelectedFile(null);
        } else {
          setSelectedFile(node.filePath);
          setSelectedFolder(folderOf(node.filePath));
        }
      }
      setSelectedNodeId(id);
      setSelectedEdgeId(null);
      setFocusNodeId(null);
      setInspectorOpen(true);
      return;
    }
    const node = analysis?.nodes.find((item) => item.id === id);
    if (node?.filePath) {
      setSelectedFolder(folderOf(node.filePath));
      setSelectedFile(node.filePath);
    }
    setMode("functions");
    setFocusNodeId(id);
    setSelectedEdgeId(null);
    setSelectedNodeId(id);
    setInspectorOpen(true);
  }

  function changeProduct(next: "intelligence" | "studio" | "chat" | "tools" | "image" | "video") {
    setProduct(next);
    if (next === "studio") {
      setShowcaseOpen(false);
      setInspectorOpen(false);
    }
  }

  function changeMode(next: ViewMode) {
    setMode(next);
    setSelectedEdgeId(null);
    setFocusNodeId(null);
    setFocusMode(false);
    if (next === "universe") {
      setSelectedNodeId("project");
    } else if (next === "files") {
      setSelectedNodeId(selectedFolder ? `folder:${selectedFolder}` : "project");
    } else if (next === "architecture") {
      setSelectedNodeId(null);
    } else if (next === "changes") {
      setSelectedNodeId(null);
    } else if (next === "impact") {
      if (selectedFile) {
        setSelectedNodeId(`file:${selectedFile}`);
      } else if (selectedNodeId && selectedNodeId !== "project") {
        setSelectedNodeId(selectedNodeId);
      } else if (analysis) {
        const incoming = new Map<string, number>();
        for (const edge of analysis.edges) {
          if (["CALLS", "IMPORTS", "ROUTES_TO", "READS_FROM", "WRITES_TO"].includes(edge.kind)) {
            incoming.set(edge.target, (incoming.get(edge.target) ?? 0) + 1);
          }
        }
        const candidate = analysis.nodes
          .filter((node) => node.kind !== "project" && node.kind !== "folder" && node.kind !== "module")
          .sort((a, b) => (incoming.get(b.id) ?? 0) - (incoming.get(a.id) ?? 0))[0];
        setSelectedNodeId(candidate?.id ?? "project");
      } else {
        setSelectedNodeId("project");
      }
    } else if (next === "heatmap") {
      setSelectedNodeId(null);
    } else if (next === "flows") {
      setDepth((current) => Math.max(2, current));
      if (selectedFile) {
        setSelectedNodeId(`file:${selectedFile}`);
      } else if (selectedNodeId && selectedNodeId !== "project") {
        setSelectedNodeId(selectedNodeId);
      } else if (analysis) {
        const candidate = findDataFlowStart(analysis);
        setSelectedNodeId(candidate?.id ?? "project");
      } else {
        setSelectedNodeId("project");
      }
    } else if (next === "3d") {
      setSelectedNodeId(
        selectedFile ? `file:${selectedFile}` : selectedFolder ? `folder:${selectedFolder}` : "project",
      );
    } else {
      setSelectedNodeId(selectedFile ? `file:${selectedFile}` : null);
    }
  }

  function goUp() {
    if (!analysis) return;
    if (mode === "functions" && selectedFile) {
      openFolder(folderOf(selectedFile) ?? "");
      return;
    }
    if (mode === "files" && selectedFolder) {
      const parent = selectedFolder.includes("/")
        ? selectedFolder.slice(0, selectedFolder.lastIndexOf("/"))
        : "";
      openFolder(parent);
      return;
    }
    setSelectedFile(null);
    setFocusNodeId(null);
    setFocusMode(false);
    setSelectedEdgeId(null);
    setMode("universe");
    setSelectedNodeId("project");
  }

  function openFileFromSidebar(filePath: string) {
    if (mode === "3d") {
      setSelectedFile(filePath);
      setSelectedFolder(folderOf(filePath));
      setSelectedNodeId(`file:${filePath}`);
      setSelectedEdgeId(null);
      setFocusNodeId(null);
      setInspectorOpen(true);
      return;
    }
    openFile(filePath);
  }

  function openFolderFromSidebar(folderPath: string) {
    if (mode === "3d") {
      setSelectedFolder(folderPath || null);
      setSelectedFile(null);
      setSelectedNodeId(folderPath ? `folder:${folderPath}` : "project");
      setSelectedEdgeId(null);
      setFocusNodeId(null);
      setInspectorOpen(true);
      return;
    }
    openFolder(folderPath);
  }

  function showCommitOnMap(files: GitChangedFile[], commit: GitCommit) {
    setCommitHighlight({ hash: commit.hash, subject: commit.subject, files });
    setCommitDialog(null);
    setMode("files");
    setFocusMode(false);
    setSelectedFolder(null);
    setSelectedFile(null);
    setFocusNodeId(null);
    setSelectedEdgeId(null);
    setFullTree(true);
    const first = files[0];
    setSelectedNodeId(first ? `file:${first.path}` : "project");
    setInspectorOpen(true);
  }

  const viewSelectionKey =
    focusMode || mode === "impact" || (mode === "flows" && flowMode === "data")
      ? selectedNodeId
      : null;
  const view = useMemo(() => {
    if (!analysis) return null;
    return buildViewGraph({
      mode,
      analysis,
      selectedFolder,
      selectedFile,
      selectedNodeId,
      focusNodeId,
      depth,
      focusMode,
      flowMode,
      changeReport,
      gitStatus,
      commitHighlight,
      clusterFunctions,
      fullTree,
      t,
      tn,
    });
  }, [analysis, mode, selectedFolder, selectedFile, viewSelectionKey, focusNodeId, depth, focusMode, flowMode, changeReport, gitStatus, commitHighlight, clusterFunctions, fullTree, t, tn]);

  const selectionLayoutKey =
    focusMode || mode === "impact" || (mode === "flows" && flowMode === "data")
      ? selectedNodeId ?? ""
      : "";
  const viewKey = `${analysis?.id ?? "none"}|${mode}|${flowMode}|${selectedFolder ?? ""}|${selectedFile ?? ""}|${selectionLayoutKey}|${focusNodeId ?? ""}|${depth}|${focusMode ? "focus" : "full"}|${changeReport?.generatedAt ?? gitStatus?.head ?? ""}|${clusterFunctions ? "cluster" : "flat"}|${fullTree ? "full" : "direct"}|${commitHighlight?.hash ?? ""}`;

  const threeGraph = useMemo(
    () => (analysis ? build3DGraph(analysis) : null),
    [analysis],
  );

  const displayTitle = mode === "3d" && analysis ? analysis.projectName : view?.title;
  const displaySubtitle =
    mode === "3d" && analysis && threeGraph
      ? t("{count} nodes · {symbols} symbols across the full project", {
          count: threeGraph.nodes.length,
          symbols: analysis.stats.symbols,
        })
      : view?.subtitle;
  const displayNodeCount = mode === "3d" && threeGraph ? threeGraph.nodes.length : view?.nodes.length ?? 0;

  const breadcrumbs = useMemo(() => {
    const parts: { label: string; path?: string }[] = [];
    if (!analysis) return parts;
    parts.push({ label: analysis.projectName, path: "" });
    const sourcePath = selectedFolder ?? (selectedFile ? folderOf(selectedFile) : null);
    if (sourcePath && (mode === "files" || mode === "functions")) {
      const segments = sourcePath.split("/").filter(Boolean);
      let accumulated = "";
      for (const segment of segments) {
        accumulated = accumulated ? `${accumulated}/${segment}` : segment;
        parts.push({ label: segment, path: accumulated });
      }
    }
    if (mode === "functions" && selectedFile) {
      parts.push({ label: selectedFile.split("/").pop() ?? selectedFile });
    }
    return parts;
  }, [analysis, mode, selectedFolder, selectedFile]);

  const confirmedPercent =
    analysis && analysis.stats.edges > 0
      ? Math.round((analysis.stats.confirmedEdges / analysis.stats.edges) * 100)
      : 0;

  const changeFiles = (changeReport?.files ?? gitStatus?.files ?? []).filter(
    (file) => file.sinceAnalysis !== false,
  );
  const aiConfigured = Boolean(activeProvider(aiSettings));

  const showcaseActions: ShowcaseActions = {
    setMode: changeMode,
    openFile,
    selectNode: selectGraphNode,
    setInspectorOpen,
    openCommit: (hash) => setCommitDialog({ hash, subject: "" }),
    closeCommit: () => setCommitDialog(null),
    showCommitOnMap,
    ensureGitStatus,
    setLocale,
  };

  return (
    <div className={`app ${analysis ? "" : "no-analysis"} ${analysis && !inspectorOpen ? "inspector-closed" : ""}`}>
      <div className="appearance-pattern" aria-hidden="true" />
      <header className="topbar">
        <div
          className="brand"
          role="button"
          tabIndex={0}
          onClick={goHome}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              goHome();
            }
          }}
          title={t("Back to start")}
        >
          <img className="brand-logo" src={`/cbe.png?v=${logoVersion}`} alt="" width={31} height={31} />
          <div className="brand-text">
            <span className="brand-title">AI Budy</span>
            <span className="brand-sub">{t("Project intelligence + tools")}</span>
          </div>
        </div>

        {analysis ? (
        <div className="product-switcher" role="tablist" aria-label={t("Product")}>
          <button
            className={product === "chat" ? "is-active" : ""}
            onClick={() => changeProduct("chat")}
            title={t("Chat Studio")}
          >
            <MessageSquare size={13} />
            <span>{t("Chat")}</span>
          </button>
          <button
            className={product === "studio" ? "is-active" : ""}
            onClick={() => changeProduct("studio")}
            title={t("Code Studio")}
          >
            <Code2 size={13} />
            <span>{t("Project")}</span>
          </button>
          <button
            className={product === "tools" ? "is-active" : ""}
            onClick={() => changeProduct("tools")}
            title={t("Ready-made tools")}
          >
            <Wrench size={13} />
            <span>{t("Tools")}</span>
          </button>
          <button
            className={product === "intelligence" ? "is-active" : ""}
            onClick={() => changeProduct("intelligence")}
            title={t("Intelligence Explorer")}
          >
            <Network size={13} />
            <span>{t("Intelligence")}</span>
          </button>
          <button
            className={product === "image" ? "is-active" : ""}
            onClick={() => changeProduct("image")}
            title={t("Image Studio")}
          >
            <ImageIcon size={13} />
            <span>{t("Image")}</span>
          </button>
          <button
            className={product === "video" ? "is-active" : ""}
            onClick={() => changeProduct("video")}
            title={t("Video Studio")}
          >
            <Clapperboard size={13} />
            <span>{t("Video")}</span>
          </button>
        </div>
        ) : null}

        <div className="breadcrumbs" style={{ display: analysis ? undefined : "none" }}>
          {product === "studio" || product === "chat" || product === "tools" || product === "image" || product === "video" ? null : (
            <>
              {analysis && mode !== "universe" && mode !== "3d" ? (
                <button
                  className="breadcrumb-back"
                  onClick={goUp}
                  title={t("Go up one level")}
                  aria-label={t("Go up one level")}
                >
                  <ArrowUp size={13} />
                </button>
              ) : null}
              {analysis
                ? breadcrumbs.map((part, index) => {
                    const isLast = index === breadcrumbs.length - 1;
                    return (
                      <span key={`${part.label}-${index}`} className="breadcrumb-item">
                        {index > 0 ? <ChevronRight size={12} className="breadcrumb-sep" /> : null}
                        {part.path !== undefined && !isLast ? (
                          <button onClick={() => openFolder(part.path ?? "")}>{part.label}</button>
                        ) : (
                          <span className="is-current">{part.label}</span>
                        )}
                      </span>
                    );
                  })
                : null}
            </>
          )}
        </div>

        <div className="topbar-actions">
          {!analysis || product === "intelligence" ? <TourButton /> : null}
          {!analysis || product === "intelligence" ? (
            <button
              className={`icon-button topbar-icon ${aiConfigured ? "is-active" : ""}`}
              onClick={() => {
                setAiSettingsAdd(false);
                setAiSettingsOpen(true);
              }}
              title={t("AI models & providers")}
              aria-label={t("AI models & providers")}
            >
              <Sparkles size={15} />
            </button>
          ) : null}
          {!analysis || product === "intelligence" ? (
            <select
              className="lang-select"
              value={locale}
              onChange={(event) => setLocale(event.target.value as typeof locale)}
              title={t("Language")}
              aria-label={t("Language")}
            >
              {locales.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.nativeLabel}
                </option>
              ))}
            </select>
          ) : null}
          {analysis && product === "intelligence" ? (
            <button
              className={`icon-button topbar-icon ${inspectorOpen ? "is-active" : ""}`}
              onClick={() => setInspectorOpen((value) => !value)}
              title={inspectorOpen ? t("Close inspector") : t("Open inspector")}
              aria-label={inspectorOpen ? t("Close inspector") : t("Open inspector")}
            >
              <PanelRight size={15} />
            </button>
          ) : null}
          {analysis && product === "intelligence" ? (
            <button className="ghost-button demo-start-button" onClick={() => setShowcaseOpen(true)}>
              <Clapperboard size={14} /> {t("Demo")}
            </button>
          ) : null}
          {!online ? (
            <button
              className="offline-badge"
              onClick={() => {
                setAiSettingsAdd(false);
                setAiSettingsOpen(true);
              }}
              title={t("Offline: local models and local tools only")}
            >
              <WifiOff size={11} /> {t("Offline")}
            </button>
          ) : null}
          {analysis ? <IndexStatusBadge projectId={analysis.id} /> : null}
          <button
            className={`ghost-button topbar-updates-button${
              desktopUpdate?.status === "available" || desktopUpdate?.status === "downloaded"
                ? " has-update"
                : ""
            }`}
            onClick={() => {
              setSettingsTab("general");
              setSettingsFocus("updates");
              setSettingsModelsAdd(false);
              setSettingsOpen(true);
            }}
            title={
              desktopUpdate?.status === "available"
                ? `${t("Update available")}: ${desktopUpdate.latestVersion ?? ""}`
                : desktopUpdate?.status === "downloaded"
                  ? t("Update downloaded. Restart to finish installing.")
                  : t("Check for updates")
            }
            aria-label={t("Check for updates")}
          >
            <RefreshCw size={14} />
            <span>{t("Updates")}</span>
            {desktopUpdate?.status === "available" || desktopUpdate?.status === "downloaded" ? (
              <i className="topbar-update-dot" aria-hidden="true" />
            ) : null}
          </button>
          <button
            className="ghost-button topbar-settings-button"
            onClick={() => {
              setSettingsTab(
                (localStorage.getItem("cie:settings-tab") as SettingsTab | null) ?? "general",
              );
              setSettingsFocus(null);
              setSettingsModelsAdd(false);
              setSettingsOpen(true);
            }}
            title={t("Settings")}
            aria-label={t("Settings")}
          >
            <Settings2 size={14} />
            <span>{t("Settings")}</span>
          </button>
        </div>
      </header>

      {product === "studio" && analysis ? (
        <Suspense
          fallback={
            <div className="app-loading">
              <Loader2 size={20} className="spin" />
              <span>{t("Preparing Code Studio…")}</span>
            </div>
          }
        >
          <CodeStudio
            key={analysis.id}
            analysis={analysis}
            aiSettings={aiSettings}
            recent={recent}
            onSettingsSaved={setAiSettings}
            onRescan={rescan}
            onAnalysisLoaded={(next) => applyAnalysis(next, false)}
            onOpenProject={() => setDialogOpen(true)}
            onOpenSettings={(tab, addModel) => {
              setSettingsTab(tab);
              setSettingsModelsAdd(addModel === true);
              setSettingsOpen(true);
            }}
            onLoadRecent={loadRecent}
            onRemoveRecent={removeRecent}
            onOpenProjectWithPrompt={(project, prompt) => {
              void openRecentWithPrompt(project, prompt);
            }}
            initialPrompt={studioInitialPrompt}
            autoRunInitialPrompt={studioAutoRunPrompt}
            onInitialPromptConsumed={() => {
              setStudioInitialPrompt("");
              setStudioAutoRunPrompt(false);
            }}
          />
        </Suspense>
      ) : product === "tools" ? (
        <ToolsStudio analysis={analysis} />
      ) : product === "chat" && analysis ? (
        <Suspense
          fallback={
            <div className="app-loading">
              <Loader2 size={20} className="spin" />
              <span>{t("Preparing Chat Studio…")}</span>
            </div>
          }
        >
          <ChatStudio
            key={analysis?.id ?? "no-project"}
            aiSettings={aiSettings}
            projectId={analysis?.id}
            analysis={analysis}
            recent={recent}
            onLoadRecent={loadRecent}
            onRemoveRecent={removeRecent}
            onOpenProject={() => setDialogOpen(true)}
            onOpenCodeStudio={() => changeProduct("studio")}
            onOpenSettings={() => {
              setSettingsTab("general");
              setSettingsModelsAdd(false);
              setSettingsOpen(true);
            }}
            onOpenReports={() => {
              setSettingsTab("reports");
              setSettingsOpen(true);
            }}
            initialPrompt={chatInitialPrompt}
            autoRunInitialPrompt={chatAutoRunPrompt}
            onInitialPromptConsumed={() => {
              setChatInitialPrompt("");
              setChatAutoRunPrompt(false);
            }}
          />
        </Suspense>
      ) : product === "image" ? (
        <Suspense
          fallback={
            <div className="app-loading">
              <Loader2 size={20} className="spin" />
              <span>{t("Preparing Image Studio…")}</span>
            </div>
          }
        >
          <ImageStudio
            key={analysis?.id ?? "no-project"}
            aiSettings={aiSettings}
            projectId={analysis?.id}
            analysis={analysis}
            recent={recent}
            onLoadRecent={loadRecent}
            onRemoveRecent={removeRecent}
            onOpenProject={() => setDialogOpen(true)}
            onOpenCodeStudio={() => changeProduct("studio")}
            onOpenSettings={() => {
              setSettingsTab("general");
              setSettingsOpen(true);
            }}
            onOpenReports={() => {
              setSettingsTab("reports");
              setSettingsOpen(true);
            }}
          />
        </Suspense>
      ) : product === "video" ? (
        <Suspense
          fallback={
            <div className="app-loading">
              <Loader2 size={20} className="spin" />
              <span>{t("Preparing Video Studio…")}</span>
            </div>
          }
        >
          <VideoStudio
            key={analysis?.id ?? "no-project"}
            aiSettings={aiSettings}
            projectId={analysis?.id}
            analysis={analysis}
            recent={recent}
            onLoadRecent={loadRecent}
            onRemoveRecent={removeRecent}
            onOpenProject={() => setDialogOpen(true)}
            onOpenCodeStudio={() => changeProduct("studio")}
            onSettingsSaved={setAiSettings}
            onOpenSettings={() => {
              setSettingsTab("general");
              setSettingsModelsAdd(false);
              setSettingsOpen(true);
            }}
            onOpenReports={() => {
              setSettingsTab("reports");
              setSettingsOpen(true);
            }}
          />
        </Suspense>
      ) : (
      <div className="workspace">
        <Sidebar
          analysis={analysis}
          recent={recent}
          mode={mode}
          selectedFolder={selectedFolder}
          selectedFile={selectedFile}
          onModeChange={changeMode}
          onOpenFolder={openFolderFromSidebar}
          onOpenFile={openFileFromSidebar}
          onRevealNode={revealNode}
          onOpenDialog={() => setDialogOpen(true)}
          onLoadRecent={loadRecent}
          onRemoveRecent={removeRecent}
        />

        <main className="main" data-tour="canvas">
          {analysis && view ? (
            <>
              {workspaceUpdate ? (
                <div className="workspace-update">
                  <RefreshCw size={13} />
                  <span>
                    {t("Workspace changed on disk. A fresh analysis is ready.")}
                    {workspaceUpdate.changedPaths.length > 0
                      ? ` (${t("{count} files", { count: workspaceUpdate.changedPaths.length })})`
                      : ""}
                  </span>
                  <button className="workspace-update-button" onClick={reloadUpdatedAnalysis}>
                    {t("Reload analysis")}
                  </button>
                  <button
                    className="icon-button subtle"
                    onClick={() => setWorkspaceUpdate(null)}
                    aria-label={t("Dismiss")}
                  >
                    <X size={12} />
                  </button>
                </div>
              ) : null}
              <div className="canvas-toolbar">
                <div className="view-title">
                  <span className="view-eyebrow">{t(MODE_LABEL[mode])}</span>
                  <h1>{displayTitle}</h1>
                  <p>{displaySubtitle}</p>
                </div>
                <div className="canvas-toolbar-actions">
                  {mode !== "universe" && mode !== "3d" ? (
                    <button className="ghost-button toolbar-action" onClick={goUp} title={t("Go up one level")}>
                      <ArrowUp size={13} /> {t("Up")}
                    </button>
                  ) : null}
                  {mode === "3d" ? (
                    <button
                      className="ghost-button toolbar-action"
                      onClick={() =>
                        changeMode(selectedFile ? "functions" : selectedFolder ? "files" : "universe")
                      }
                    >
                      <Network size={13} /> {t("Back to 2D")}
                    </button>
                  ) : null}
                  {mode !== "3d" &&
                  mode !== "impact" &&
                  mode !== "heatmap" &&
                  mode !== "changes" &&
                  mode !== "flows" &&
                  selectedNodeId &&
                  selectedNodeId !== "project" ? (
                    <button
                      className={`ghost-button toolbar-action ${focusMode ? "is-active" : ""}`}
                      onClick={() => setFocusMode((value) => !value)}
                      title={focusMode ? t("Exit focus") : t("Focus selected")}
                    >
                      <Crosshair size={13} /> {focusMode ? t("Exit focus") : t("Focus")}
                    </button>
                  ) : null}
                  {mode === "flows" ? (
                    <span className="flow-mode-toggle">
                      <button
                        className={flowMode === "data" ? "is-active" : ""}
                        onClick={() => setFlowMode("data")}
                      >
                        {t("Data flow")}
                      </button>
                      <button
                        className={flowMode === "business" ? "is-active" : ""}
                        onClick={() => setFlowMode("business")}
                      >
                        {t("Business flow")}
                      </button>
                    </span>
                  ) : null}
                  {mode === "impact" || focusMode || (mode === "flows" && flowMode === "data") ? (
                    <span className="depth-selector">
                      <span>{t("Depth")}</span>
                      {[1, 2, 3].map((value) => (
                        <button
                          key={value}
                          className={depth === value ? "is-active" : ""}
                          onClick={() => setDepth(value)}
                          title={t("{count}-step neighborhood", { count: value })}
                        >
                          {value}
                        </button>
                      ))}
                    </span>
                  ) : null}
                  {analysis.git?.available ? (
                    <button
                      className="canvas-stat git-stat"
                      onClick={() => changeMode("changes")}
                      title={analysis.git.headSubject ?? t("Git changes")}
                    >
                      <GitBranch size={12} /> {analysis.git.branch}
                      {analysis.git.dirty ? ` · ${t("dirty")}` : ` · ${t("clean")}`}
                    </button>
                  ) : null}
                  {!(mode === "flows" && flowMode === "business") ? (
                    <span className="canvas-stat">
                      <Network size={12} /> {t("{count} nodes", { count: displayNodeCount })}
                    </span>
                  ) : null}
                  {mode === "architecture" ? (
                    <button className="ghost-button toolbar-action" onClick={() => setFlowsOpen(true)}>
                      <BrainCircuit size={13} /> {t("Business flows")}
                    </button>
                  ) : null}
                  {mode === "files" ? (
                    <button
                      className={`ghost-button toolbar-action ${fullTree ? "is-active" : ""}`}
                      onClick={() => setFullTree((value) => !value)}
                      title={t("Toggle full tree")}
                    >
                      <FolderTree size={13} /> {fullTree ? t("Direct children") : t("Full tree")}
                    </button>
                  ) : null}
                  {mode === "functions" && !selectedFile && !focusNodeId ? (
                    <button
                      className={`ghost-button toolbar-action ${clusterFunctions ? "is-active" : ""}`}
                      onClick={() => setClusterFunctions((value) => !value)}
                    >
                      <GitBranch size={13} /> {t("Cluster by file")}
                    </button>
                  ) : null}
                  <button
                    className="canvas-stat"
                    data-tour="ai-setup"
                    onClick={() => setAiSettingsOpen(true)}
                    title={t("AI models & providers")}
                  >
                    <Sparkles size={12} /> {aiConfigured ? t("AI ready") : t("AI setup")}
                  </button>
                  {aiConfigured ? (
                    <button
                      className="icon-button topbar-icon"
                      onClick={() => setChatOpen(true)}
                      title={t("Ask the codebase")}
                      aria-label={t("Ask the codebase")}
                    >
                      <MessageSquare size={14} />
                    </button>
                  ) : null}
                </div>
              </div>
              {commitHighlight ? (
                <div className="commit-highlight-bar">
                  <GitCommitHorizontal size={12} />
                  <span>
                    {t("Commit {hash} highlighted on the map", {
                      hash: commitHighlight.hash.slice(0, 8),
                    })}
                  </span>
                  <span className="commit-highlight-count">
                    {t("{count} changed files", { count: commitHighlight.files.length })}
                  </span>
                  <button
                    className="icon-button subtle"
                    onClick={() => setCommitHighlight(null)}
                    title={t("Clear commit highlight")}
                    aria-label={t("Clear commit highlight")}
                  >
                    <X size={12} />
                  </button>
                </div>
              ) : null}
              {mode === "changes" && gitStatus ? (
                <>
                  <GitSummary status={gitStatus} />
                  {gitStatus.available ? (
                    <GitHistory
                      projectId={analysis.id}
                      head={gitStatus.head}
                      branch={gitStatus.branch}
                      onSelectCommit={(commit) => setCommitDialog({ hash: commit.hash, subject: commit.subject })}
                    />
                  ) : null}
                </>
              ) : null}
              {mode === "changes" ? (
                <div className="change-strip">
                  <button className="change-action primary" onClick={analyzeChanges} disabled={changeBusy}>
                    <GitCompareArrows size={12} className={changeBusy ? "spin" : ""} />
                    {changeBusy ? t("Analyzing changes…") : t("Analyze changes")}
                  </button>
                  {changeReport || changeFiles.length > 0 ? (
                    <button className="change-action" onClick={() => setReviewOpen(true)}>
                      <BrainCircuit size={12} /> {t("AI review")}
                    </button>
                  ) : null}
                  <span className="change-strip-sep" />
                  {changeFiles.map((file) => (
                    <button
                      key={file.path}
                      className={`change-chip ${selectedFile === file.path ? "is-active" : ""} status-${file.status}`}
                      onClick={() => {
                        setSelectedFile(file.path);
                        setSelectedFolder(folderOf(file.path));
                        setSelectedNodeId(`file:${file.path}`);
                        setSelectedEdgeId(null);
                        setInspectorOpen(true);
                      }}
                      title={file.path}
                    >
                      <span className="change-status">{file.status.slice(0, 1).toUpperCase()}</span>
                      <span className="change-path">{file.path}</span>
                      {file.additions !== undefined || file.deletions !== undefined ? (
                        <span className="change-numbers">
                          {file.additions !== undefined ? `+${file.additions}` : ""}
                          {file.deletions !== undefined ? ` −${file.deletions}` : ""}
                        </span>
                      ) : null}
                    </button>
                  ))}
                </div>
              ) : null}
              {mode === "flows" && flowMode === "business" ? (
                <BusinessFlowPanel
                  analysis={analysis}
                  settings={aiSettings}
                  onOpenSettings={() => setAiSettingsOpen(true)}
                  onOpenFile={openFile}
                />
              ) : mode === "3d" ? (
                <Suspense
                  fallback={
                    <div className="app-loading">
                      <Loader2 size={20} className="spin" />
                      <span>{t("Preparing 3D scene…")}</span>
                    </div>
                  }
                >
                  <Universe3D
                    key={analysis.id}
                    nodes={threeGraph?.nodes ?? view.nodes}
                    edges={threeGraph?.edges ?? view.edges}
                    truncated={threeGraph?.truncated}
                    selectedNodeId={selectedNodeId}
                    onSelectNode={selectGraphNode}
                    onOpenFile={openFile}
                    onOpenFolder={openFolder}
                  />
                </Suspense>
              ) : (
                <GraphCanvas
                  view={view}
                  viewMode={mode}
                  viewKey={viewKey}
                  selectedNodeId={selectedNodeId}
                  selectedEdgeId={selectedEdgeId}
                  onSelectNode={selectGraphNode}
                  onSelectEdge={(id) => {
                    setSelectedEdgeId(id);
                    setSelectedNodeId(null);
                    if (id) setInspectorOpen(true);
                  }}
                  onOpenFile={openFile}
                  onOpenFolder={openFolder}
                  onFocusNode={focusNode}
                />
              )}
            </>
          ) : bootLoading ? (
            <div className="app-loading">
              <Loader2 size={22} className="spin" />
              <span>{t("Loading project")}…</span>
            </div>
          ) : (
            <EmptyState
              onAnalyze={analyze}
              busy={busy !== null}
              error={error}
              onStartChat={() => void createQuickChat()}
              onOpenDialog={openProjectDialog}
              aiConfigured={aiConfigured}
              onOpenAiSettings={() => {
                setAiSettingsAdd(false);
                setAiSettingsOpen(true);
              }}
            />
          )}
        </main>

        {analysis && inspectorOpen ? (
          <Inspector
            analysis={analysis}
            selectedNodeId={selectedNodeId}
            selectedEdgeId={selectedEdgeId}
            depth={depth}
            changeReport={changeReport}
            gitStatus={gitStatus}
            aiSettings={aiSettings}
            onOpenAiSettings={() => setAiSettingsOpen(true)}
            onDepthChange={setDepth}
            onSelectNode={(id) => {
              setSelectedNodeId(id);
              setSelectedEdgeId(null);
            }}
            onOpenFile={openFileFromSidebar}
            onOpenFolder={openFolderFromSidebar}
            onFocusNode={focusNode}
            onClose={() => setInspectorOpen(false)}
          />
        ) : null}
      </div>
      )}

      <SettingsScreen
        open={settingsOpen}
        initialTab={settingsTab}
        focusSection={settingsFocus}
        modelsAddMode={settingsModelsAdd}
        projectId={analysis?.id}
        projectName={analysis?.projectName}
        projectRoot={analysis?.rootPath}
        aiSettings={aiSettings}
        onSettingsSaved={setAiSettings}
        agentAllowWrite={prefs.agentAllowWrite}
        onAgentAllowWriteChange={(value) => updateStudioPrefs({ agentAllowWrite: value })}
        agentAllowCommands={prefs.agentAllowCommands}
        onAgentAllowCommandsChange={(value) => updateStudioPrefs({ agentAllowCommands: value })}
        autoFormat={prefs.autoFormat}
        onAutoFormatChange={(value) => updateStudioPrefs({ autoFormat: value })}
        autoSyntax={prefs.autoSyntax}
        onAutoSyntaxChange={(value) => updateStudioPrefs({ autoSyntax: value })}
        autoCheck={prefs.autoCheck}
        onAutoCheckChange={(value) => updateStudioPrefs({ autoCheck: value })}
        testTimeout={prefs.testTimeout}
        onTestTimeoutChange={(value) => updateStudioPrefs({ testTimeout: value })}
        parallelTasks={prefs.parallelTasks}
        onParallelTasksChange={(value) => updateStudioPrefs({ parallelTasks: value })}
        autoContinue={prefs.autoContinue}
        onAutoContinueChange={(value) => updateStudioPrefs({ autoContinue: value })}
        onRescan={() => void rescan()}
        onClearRecent={async () => {
          const result = await api.clearRecent();
          setRecent([]);
          return result.cleared;
        }}
        onClose={() => {
          setSettingsOpen(false);
          setSettingsFocus(null);
        }}
      />

      <footer className="statusbar">
        <span className="status-left">
          {product === "chat" || product === "image" || product === "video" ? (
            <>
              <span className="status-dot" />
              {t("Ready")}
            </>
          ) : analysis ? (
            product === "studio" ? (
              <>
                <span className="status-dot" />
                <span className="status-muted">{analysis.projectName}</span>
              </>
            ) : (
              <>
                <span className="status-dot" />
                {t("Analysis ready")}
                <span className="status-sep" />
                <span className="status-muted">
                  {new Date(analysis.createdAt).toLocaleString(localeInfo.dateLocale)}
                </span>
              </>
            )
          ) : (
            <>
              <span className="status-dot idle" />
              {t("Waiting for project")}
            </>
          )}
        </span>
        <span className="status-center">
          {analysis ? (
            <>
              {t("{count} files", { count: formatNumber(analysis.stats.files, localeInfo.dateLocale) })}
              <span className="status-sep" />
              {t("{count} symbols", { count: formatNumber(analysis.stats.symbols, localeInfo.dateLocale) })}
              <span className="status-sep" />
              {t("{count} relationships", { count: formatNumber(analysis.stats.edges, localeInfo.dateLocale) })}
              <span className="status-sep" />
              {t("{percent}% verified", { percent: confirmedPercent })}
            </>
          ) : (
            t("Analyze, edit, run and verify in one workspace.")
          )}
        </span>
        <span className="status-right">
          {analysis ? (
            <>
              <span className="status-muted">{analysis.stats.durationMs} ms</span>
              <span className="status-sep" />
              <Lock size={11} /> {t("local")}
            </>
          ) : (
            <>
              <ShieldCheck size={12} /> {t("local workspace")}
            </>
          )}
        </span>
      </footer>

      {busy === "rescan" ? (
        <div className="rescan-status" role="status" aria-live="polite">
          <Loader2 size={13} className="spin" />
          <span>{t("Refreshing the analysis in place…")}</span>
        </div>
      ) : null}

      {busy && busy !== "rescan" ? (
        <div className="busy-overlay">
          <div className="busy-card">
            <div className="busy-orbit">
              <Loader2 size={24} className="spin" />
            </div>
            <h3>
              {busy === "analyze" ? t("Analyzing codebase") : t("Loading project")}
            </h3>
            <p className="busy-sub">
              {busy === "load" ? t("Opening the saved knowledge graph…") : t("Reading project files…")}
            </p>
            {busy !== "load" ? (
              <div className="step-list">
                {analysisSteps.map((label, index) => (
                  <div key={label} className={`step ${index < step ? "is-done" : ""} ${index === step ? "is-current" : ""}`}>
                    <span className="step-marker">{index < step ? "✓" : index + 1}</span>
                    <span>{label}</span>
                    {index === step ? <span className="step-pulse" /> : null}
                  </div>
                ))}
              </div>
            ) : null}
            <div className="busy-note">
              <ShieldCheck size={12} /> {t("Local workspace · analyze, edit, run and verify.")}
            </div>
          </div>
        </div>
      ) : null}

      <OpenProjectDialog
        open={dialogOpen}
        initialMode={dialogMode}
        busy={busy === "analyze"}
        error={error}
        lastPath={lastPath}
        onClose={() => setDialogOpen(false)}
        onAnalyze={analyze}
        onCreate={createProject}
      />

      <AiSettingsDialog
        open={aiSettingsOpen}
        settings={aiSettings}
        startInAddMode={aiSettingsAdd}
        onClose={() => {
          setAiSettingsOpen(false);
          setAiSettingsAdd(false);
        }}
        onSaved={setAiSettings}
      />

      {analysis ? (
        <AiChatDrawer
          open={chatOpen}
          analysis={analysis}
          settings={aiSettings}
          onClose={() => setChatOpen(false)}
          onOpenSettings={() => {
            setChatOpen(false);
            setAiSettingsOpen(true);
          }}
          onOpenFile={openFile}
        />
      ) : null}

      {analysis ? (
        <AiFlowsDialog
          open={flowsOpen}
          projectId={analysis.id}
          analysis={analysis}
          settings={aiSettings}
          onClose={() => setFlowsOpen(false)}
          onOpenSettings={() => {
            setFlowsOpen(false);
            setAiSettingsOpen(true);
          }}
          onOpenFile={openFile}
        />
      ) : null}

      {analysis ? (
        <AiReviewDialog
          open={reviewOpen}
          projectId={analysis.id}
          changeReport={changeReport}
          settings={aiSettings}
          onClose={() => setReviewOpen(false)}
          onOpenSettings={() => {
            setReviewOpen(false);
            setAiSettingsOpen(true);
          }}
          onOpenFile={openFile}
        />
      ) : null}

      {analysis ? (
        <GitCommitDialog
          open={commitDialog !== null}
          analysis={analysis}
          commitHash={commitDialog?.hash ?? null}
          onClose={() => setCommitDialog(null)}
          onShowOnMap={showCommitOnMap}
        />
      ) : null}

      {analysis ? (
        <ShowcaseDemo
          open={showcaseOpen}
          analysis={analysis}
          actions={showcaseActions}
          onClose={() => setShowcaseOpen(false)}
        />
      ) : null}

      {error && analysis && !dialogOpen ? (
        <div className="error-toast">
          <TriangleAlert size={15} />
          <span>{error}</span>
          <button className="icon-button" onClick={() => setError(null)} aria-label={t("Dismiss error")}>
            <X size={13} />
          </button>
        </div>
      ) : null}

    </div>
  );
}
