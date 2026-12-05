import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright-core";
import { attachLivePage, startLiveSession, stopLiveSession } from "./liveBrowser";
import {
  normalizeBrowserSteps,
  textMatchesIgnoringCase,
  type BrowserCheckMetrics,
  type BrowserCheckOptions,
  type BrowserCheckResult,
  type BrowserCheckStep,
  type BrowserCheckStepResult,
} from "../../shared/browserCheck";

const MAX_STEPS = 30;
const DEFAULT_TIMEOUT = 8_000;

export interface BrowserCheckRunOptions extends BrowserCheckOptions {
  /** Stop the check and close the browser when the agent run is aborted. */
  signal?: AbortSignal;
  /** Stream JPEG frames to the in-app Live test panel. */
  live?: boolean;
}

const CHROME_CANDIDATES = [
  process.env.CIE_CHROME_PATH,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
].filter((value): value is string => Boolean(value));

// A single headless Chromium is reused across checks. Launching Chrome costs
// several seconds; contexts are still isolated per check. Headful checks run in
// a dedicated browser and close immediately so no window is left behind.
const POOL_IDLE_MS = 90_000;
let pooledBrowser: Browser | null = null;
let pooledExecutable = "";
let pooledActive = 0;
let pooledIdleTimer: NodeJS.Timeout | null = null;
let pooledLaunch: Promise<Browser> | null = null;

function clearPoolIdle(): void {
  if (pooledIdleTimer) {
    clearTimeout(pooledIdleTimer);
    pooledIdleTimer = null;
  }
}

async function closePooledBrowser(): Promise<void> {
  clearPoolIdle();
  const browser = pooledBrowser;
  pooledBrowser = null;
  pooledExecutable = "";
  pooledActive = 0;
  if (browser) await browser.close().catch(() => undefined);
}

function schedulePoolIdleClose(): void {
  clearPoolIdle();
  if (pooledActive > 0 || !pooledBrowser) return;
  pooledIdleTimer = setTimeout(() => {
    pooledIdleTimer = null;
    if (pooledActive === 0) void closePooledBrowser();
  }, POOL_IDLE_MS);
  pooledIdleTimer.unref?.();
}

async function acquireHeadlessBrowser(
  executablePath: string,
  timeoutMs: number,
): Promise<Browser> {
  const usable =
    pooledBrowser && pooledBrowser.isConnected() && pooledExecutable === executablePath;
  if (usable && pooledBrowser) {
    pooledActive += 1;
    clearPoolIdle();
    return pooledBrowser;
  }
  if (pooledLaunch) {
    const browser = await pooledLaunch.catch(() => null);
    if (browser && browser.isConnected() && pooledExecutable === executablePath) {
      pooledActive += 1;
      clearPoolIdle();
      return browser;
    }
  }
  if (pooledBrowser) await closePooledBrowser();
  const launch = chromium.launch({
    headless: true,
    executablePath,
    timeout: timeoutMs,
    slowMo: 0,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  pooledLaunch = launch;
  try {
    const browser = await launch;
    pooledBrowser = browser;
    pooledExecutable = executablePath;
    pooledActive += 1;
    clearPoolIdle();
    browser.on("disconnected", () => {
      if (pooledBrowser === browser) {
        pooledBrowser = null;
        pooledExecutable = "";
        pooledActive = 0;
        clearPoolIdle();
      }
    });
    return browser;
  } finally {
    pooledLaunch = null;
  }
}

function releaseHeadlessBrowser(): void {
  pooledActive = Math.max(0, pooledActive - 1);
  if (pooledActive === 0) schedulePoolIdleClose();
}

process.once("exit", () => {
  void pooledBrowser?.close().catch(() => undefined);
});

export async function browserExecutable(): Promise<string> {
  for (const candidate of CHROME_CANDIDATES) {
    try {
      await fs.access(candidate);
      return candidate;
    } catch {
      // try next
    }
  }
  throw new Error(
    "No Chrome/Chromium executable found. Install Chrome or set CIE_CHROME_PATH for the preview inspector.",
  );
}

export function localBaseUrl(): string {
  return (process.env.CIE_BROWSER_BASE || `http://127.0.0.1:${process.env.PORT || 4317}`).replace(
    /\/+$/,
    "",
  );
}

/**
 * Saved scenarios may contain an old preview port. Rewrite only our own
 * `/api/projects/<id>/preview/...` URLs to the current server base; a dev
 * server on another port is left untouched.
 */
export function normalizeLocalPreviewUrl(
  projectId: string,
  url: string | undefined,
  base = localBaseUrl(),
): string | undefined {
  if (!url) return url;
  try {
    const parsed = new URL(url);
    if (!["localhost", "127.0.0.1", "0.0.0.0", "::1", "[::1]"].includes(parsed.hostname)) {
      return url;
    }
    const prefix = `/api/projects/${encodeURIComponent(projectId)}/preview/`;
    if (!parsed.pathname.startsWith(prefix)) return url;
    return `${base.replace(/\/+$/, "")}${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return url;
  }
}

function previewUrl(projectId: string, requestedPath: string): string {
  const base = localBaseUrl();
  const relative = (requestedPath || "index.html").replace(/^\/+/, "");
  const encoded = relative.split("/").map(encodeURIComponent).join("/");
  return `${base}/api/projects/${encodeURIComponent(projectId)}/preview/${encoded}`;
}

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "0.0.0.0", "[::1]", "::1"]);

/**
 * True when the URL points at the IDE's own Express server instead of a
 * project dev server. The static preview route is the one legitimate IDE URL.
 */
function isIdeAppUrl(projectId: string, target: string): boolean {
  try {
    const parsed = new URL(target);
    const ide = new URL(localBaseUrl());
    const samePort = (parsed.port || (parsed.protocol === "https:" ? "443" : "80")) ===
      (ide.port || (ide.protocol === "https:" ? "443" : "80"));
    if (!samePort) return false;
    if (!LOCAL_HOSTS.has(parsed.hostname) || !LOCAL_HOSTS.has(ide.hostname)) return false;
    const previewPrefix = `/api/projects/${encodeURIComponent(projectId)}/preview/`;
    return !parsed.pathname.startsWith(previewPrefix);
  } catch {
    return false;
  }
}

/**
 * Resolve a browser-check target. Agents often put a running dev-server URL in
 * `path` instead of `url`; an absolute/localhost value must be used as-is, not
 * encoded into the static preview route.
 */
export function browserCheckTarget(
  projectId: string,
  requestedPath: string,
  explicitUrl?: string,
): string {
  const candidate = (explicitUrl ?? requestedPath ?? "").trim();
  const looksLikeUrl =
    /^(?:https?:)?\/\//i.test(candidate) ||
    /^(?:localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(?::\d+)?(?:\/|$)/i.test(candidate);
  if (looksLikeUrl) {
    const withScheme = /^https?:\/\//i.test(candidate) ? candidate : `http://${candidate}`;
    const target = localUrl(withScheme);
    if (isIdeAppUrl(projectId, target)) {
      throw new Error(
        `${target} is the B.A.D IDE app server, not this project's server. ` +
          `Start the project's own server with run_background (for example "node server.js") and pass the URL it prints, ` +
          `such as http://127.0.0.1:3000. For a static file use path="index.html".`,
      );
    }
    return target;
  }
  return previewUrl(projectId, requestedPath || "index.html");
}

function stepTimeout(step: BrowserCheckStep): number {
  // An agent-supplied 30s timeout turns one broken selector into a minute-long
  // task. Local pages need at most 8s for assertions and 15s for actions.
  const cap = [
    "waitForSelector",
    "expectText",
    "expectValue",
    "expectClass",
    "expectAttribute",
    "expectVisible",
    "expectCount",
    "expectStable",
  ].includes(step.action)
    ? 8_000
    : 15_000;
  return Math.max(500, Math.min(cap, Number(step.timeoutMs) || DEFAULT_TIMEOUT));
}

const MAX_CHECK_MS = 25_000;

/**
 * A case-only expectText mismatch is usually a test-writing issue, not a
 * product failure. Mark it as tolerated only if another functional step
 * passed and there is no hard failure. Exact-case requirements set
 * caseSensitive:true and stay hard failures.
 */
export function markToleratedCaseOnlyFailures(stepResults: BrowserCheckStepResult[]): number {
  const caseOnlyFailures = stepResults.filter((step) => !step.ok && step.caseOnly);
  if (caseOnlyFailures.length === 0) return 0;
  const hardFailures = stepResults.filter((step) => !step.ok && !step.caseOnly);
  if (hardFailures.length > 0) return 0;
  const functionalEvidence = stepResults.some(
    (step) =>
      step.ok &&
      [
        "eval",
        "expectText",
        "expectValue",
        "expectClass",
        "expectAttribute",
        "expectCount",
        "expectStable",
      ].includes(step.action),
  );
  if (!functionalEvidence) return 0;
  for (const step of caseOnlyFailures) {
    step.ok = true;
    step.detail = `${step.detail} Case-only mismatch tolerated because other functional evidence passed.`;
  }
  return caseOnlyFailures.length;
}

function isSelectorStep(step: BrowserCheckStep): boolean {
  return [
    "click",
    "fill",
    "press",
    "expectText",
    "expectValue",
    "expectVisible",
    "expectCount",
    "expectStable",
  ].includes(step.action);
}

async function availableSelectors(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const selectors = new Set<string>();
    const add = (value: string) => {
      if (value && selectors.size < 40) selectors.add(value);
    };
    for (const element of [...document.querySelectorAll("button, input, textarea, select, a[href]")]) {
      const tag = element.tagName.toLowerCase();
      if (element.id) add(`#${element.id}`);
      for (const className of [...element.classList]) {
        if (className.length <= 50) add(`.${className}`);
      }
      if (element.getAttribute("name")) add(`${tag}[name="${element.getAttribute("name")}"]`);
    }
    for (const element of [...document.querySelectorAll("[data-testid], [aria-label]")]) {
      const testId = element.getAttribute("data-testid");
      if (testId) add(`[data-testid="${testId}"]`);
      const label = element.getAttribute("aria-label");
      if (label && label.length <= 60) add(`[aria-label="${label}"]`);
    }
    return [...selectors];
  });
}

async function runStep(page: Page, step: BrowserCheckStep): Promise<string> {
  const selector = step.selector?.trim();
  const value = step.value ?? "";
  if (
    ["click", "fill", "press", "expectText", "expectValue", "expectClass", "expectAttribute", "expectVisible", "expectCount", "expectStable"].includes(
      step.action,
    )
  ) {
    if (!selector) throw new Error("selector is required for this step.");
  }
  if (step.action === "click") {
    await page.locator(selector!).first().click({ timeout: stepTimeout(step) });
    return `Clicked ${selector}`;
  }
  if (step.action === "fill") {
    await page.locator(selector!).first().fill(value, { timeout: stepTimeout(step) });
    return `Filled ${selector}`;
  }
  if (step.action === "press") {
    await page.locator(selector!).first().press(value || "Enter", { timeout: stepTimeout(step) });
    return `Pressed ${value || "Enter"} on ${selector}`;
  }
  if (step.action === "expectText") {
    const expected = step.text ?? value;
    const text = (await page.locator(selector!).first().textContent({ timeout: stepTimeout(step) })) ?? "";
    if (!text.includes(expected)) {
      if (step.caseSensitive !== true && textMatchesIgnoringCase(expected, text)) {
        const error = new Error(
          `Expected ${selector} to contain "${expected}", got "${text.slice(0, 180)}" (case-only mismatch).`,
        ) as Error & { caseOnly?: boolean };
        error.caseOnly = true;
        throw error;
      }
      throw new Error(`Expected ${selector} to contain "${expected}", got "${text.slice(0, 180)}".`);
    }
    return `Found "${expected}" in ${selector}`;
  }
  if (step.action === "expectValue") {
    const expected = step.value ?? step.text ?? "";
    const actual = await page.locator(selector!).first().inputValue({ timeout: stepTimeout(step) });
    if (actual !== expected) {
      throw new Error(`Expected value "${expected}" in ${selector}, got "${actual.slice(0, 160)}".`);
    }
    return `Value matched in ${selector}`;
  }
  if (step.action === "expectClass") {
    const expected = (step.className ?? step.value ?? step.text ?? "").replace(/^\./, "");
    if (!expected) throw new Error("className is required for expectClass.");
    const present = step.present !== false;
    const has = await page
      .locator(selector!)
      .first()
      .evaluate((element, className) => element.classList.contains(className), expected);
    if (has !== present) {
      throw new Error(
        present
          ? `Expected ${selector} to have class "${expected}", but it does not.`
          : `Expected ${selector} not to have class "${expected}", but it does.`,
      );
    }
    return `${selector} ${present ? "has" : "does not have"} class "${expected}"`;
  }
  if (step.action === "expectAttribute") {
    const name = (step.name ?? step.key ?? "").trim();
    if (!name) throw new Error("name is required for expectAttribute.");
    const expected = step.value ?? step.text;
    const present = step.present !== false;
    const actual = await page.locator(selector!).first().getAttribute(name);
    if (!present) {
      if (actual !== null) {
        throw new Error(`Expected ${selector} not to have attribute "${name}", got "${actual}".`);
      }
      return `${selector} has no attribute "${name}"`;
    }
    if (actual === null) {
      throw new Error(`Expected ${selector} to have attribute "${name}", but it is missing.`);
    }
    if (expected !== undefined && actual !== expected) {
      throw new Error(`Expected ${selector} attribute "${name}" to be "${expected}", got "${actual}".`);
    }
    return `${selector} attribute "${name}" is ${expected !== undefined ? `"${actual}"` : "present"}`;
  }
  if (step.action === "expectVisible") {
    // SPAs and Streamlit dashboards render after the initial load event; wait
    // for visibility instead of failing on the first frame.
    const locator = page.locator(selector!).first();
    await locator.waitFor({ state: "visible", timeout: stepTimeout(step) });
    return `${selector} is visible`;
  }
  if (step.action === "expectCount") {
    const expected = Math.max(0, Number(step.count) || 0);
    const actual = await page.locator(selector!).count();
    if (actual !== expected) {
      throw new Error(`Expected ${expected} elements for ${selector}, got ${actual}.`);
    }
    return `${selector} count is ${actual}`;
  }
  if (step.action === "expectStable") {
    const duration = Math.max(300, Math.min(10_000, Number(step.durationMs) || 1_000));
    const maxChanges = Math.max(0, Math.min(50, Number(step.maxChanges ?? 0) || 0));
    const values: string[] = [];
    const startedAt = Date.now();
    while (Date.now() - startedAt < duration) {
      const text = ((await page.locator(selector!).first().textContent()) ?? "").trim();
      if (values.length === 0 || values[values.length - 1] !== text) values.push(text);
      await page.waitForTimeout(100);
    }
    const changes = Math.max(0, values.length - 1);
    if (changes > maxChanges) {
      throw new Error(
        `${selector} changed ${changes} times in ${duration}ms (allowed ${maxChanges}). Values: ${values
          .slice(0, 6)
          .map((item) => `"${item.slice(0, 80)}"`)
          .join(" → ")}. If this is a countdown/timer, use expectText for stable labels and eval for numeric values instead of expectStable.`,
      );
    }
    return `${selector} stayed stable for ${duration}ms${maxChanges > 0 ? ` (${changes} changes)` : ""}`;
  }
  if (step.action === "waitForText") {
    const text = step.text ?? value;
    if (!text) throw new Error("text is required for waitForText.");
    await page.waitForFunction(
      (needle) => document.body?.innerText.includes(needle),
      text,
      { timeout: stepTimeout(step) },
    );
    return `Saw text "${text}"`;
  }
  if (step.action === "waitForSelector") {
    if (!selector) throw new Error("selector is required for waitForSelector.");
    await page.locator(selector).first().waitFor({ state: "visible", timeout: stepTimeout(step) });
    return `${selector} appeared`;
  }
  if (step.action === "pressKeys") {
    const keys = (step.keys ?? []).map((key) => String(key)).filter(Boolean).slice(0, 40);
    if (keys.length === 0) throw new Error("keys is required for pressKeys.");
    for (const key of keys) {
      await page.keyboard.press(key);
    }
    return `Pressed keys: ${keys.join(" ")}`;
  }
  if (step.action === "reload") {
    await page.reload({ waitUntil: "load", timeout: stepTimeout(step) });
    return "Reloaded page";
  }
  if (step.action === "eval") {
    const code = (step.value ?? step.expression ?? step.code ?? step.script ?? step.text ?? "").trim();
    if (!code) throw new Error("value is required for eval.");
    if (code.length > 8_000) throw new Error("eval code is limited to 8000 characters.");
    try {
      // Compile only; catches missing braces/parens before the browser runs it.
      new Function(code);
    } catch (error) {
      throw new Error(
        `Eval syntax error: ${error instanceof Error ? error.message : String(error)}. Prefer {action:"pressKeys",keys:[...]} with expectText for keyboard-driven games.`,
      );
    }
    const result = await page.evaluate(code).catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      const hint = /(?:startRound|round|state|submitRound) is not defined/i.test(message)
        ? " Game internals are private closure state; drive the public page with pressKeys and assert the HUD/score instead."
        : /forEach|is not a function|undefined/i.test(message)
          ? " Check the data shape in the script; for simple input/score checks use pressKeys plus expectText/expectValue."
          : "";
      throw new Error(`Page script failed: ${message}.${hint}`);
    });
    const text =
      typeof result === "string" ? result : result === undefined ? "" : JSON.stringify(result);
    // Keep the raw value for Node-side checks; the human detail stays bounded.
    (step as BrowserCheckStep & { data?: unknown }).data = result;
    const expected = step.expectText ?? step.text;
    if (expected && !text.includes(expected)) {
      throw new Error(
        `Eval expected "${expected}" but got: ${text.slice(0, 400) || "(empty)"}`,
      );
    }
    return `Page script result: ${text.slice(0, 600) || "(empty)"}`;
  }
  if (step.action === "storageGet") {
    const key = step.key ?? step.selector ?? "";
    if (!key) throw new Error("key is required for storageGet.");
    const actual = await page.evaluate((storageKey) => window.localStorage.getItem(storageKey), key);
    const expected = step.value ?? step.text;
    if (expected !== undefined && expected !== "" && !(actual ?? "").includes(expected)) {
      throw new Error(`localStorage "${key}" does not contain "${expected}".`);
    }
    return `localStorage "${key}" = ${String(actual).slice(0, 200)}`;
  }
  throw new Error(`Unknown browser check action "${step.action}".`);
}

async function collectMetrics(page: Page, viewport: { width: number; height: number }): Promise<BrowserCheckMetrics> {
  const metrics = await page.evaluate(() => {
    const images = [...document.querySelectorAll("img")] as HTMLImageElement[];
    const navigation = performance.getEntriesByType("navigation")[0] as
      | PerformanceNavigationTiming
      | undefined;
    const paints = performance.getEntriesByType("paint") as PerformanceEntry[];
    const resources = performance.getEntriesByType("resource") as PerformanceResourceTiming[];
    const memory = (performance as Performance & {
      memory?: { usedJSHeapSize?: number };
    }).memory;
    return {
      title: document.title,
      bodyLength: document.body?.innerText.length ?? 0,
      buttons: document.querySelectorAll("button").length,
      inputs: document.querySelectorAll("input, textarea, select").length,
      links: document.querySelectorAll("a[href]").length,
      images: images.length,
      brokenImages: images.filter((image) => image.complete && image.naturalWidth === 0).length,
      brokenLocalImages: images.filter((image) => {
        if (!image.complete || image.naturalWidth !== 0) return false;
        try {
          const url = new URL(image.currentSrc || image.src, location.href);
          return url.origin === location.origin;
        } catch {
          return true;
        }
      }).length,
      brokenExternalImages: images.filter((image) => {
        if (!image.complete || image.naturalWidth !== 0) return false;
        try {
          const url = new URL(image.currentSrc || image.src, location.href);
          return url.origin !== location.origin && /^https?:$/.test(url.protocol);
        } catch {
          return false;
        }
      }).length,
      horizontalOverflow:
        document.documentElement.scrollWidth > document.documentElement.clientWidth + 2,
      canvases: document.querySelectorAll("canvas").length,
      canvasWidth: document.querySelector("canvas")?.width,
      canvasHeight: document.querySelector("canvas")?.height,
      domNodes: document.querySelectorAll("*").length,
      domContentLoadedMs: navigation
        ? Math.round(navigation.domContentLoadedEventEnd)
        : undefined,
      loadMs: navigation ? Math.round(navigation.loadEventEnd) : undefined,
      firstContentfulPaintMs: Math.round(
        paints.find((entry) => entry.name === "first-contentful-paint")?.startTime ?? 0,
      ) || undefined,
      resourceCount: resources.length,
      resourceTransferBytes: resources.reduce(
        (total, entry) => total + (entry.transferSize || 0),
        0,
      ),
      usedJsHeapBytes: memory?.usedJSHeapSize,
    };
  });
  return {
    ...metrics,
    url: page.url(),
    viewport,
  };
}

function localUrl(value: string): string {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error("Browser check URL is invalid.");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Browser check URL must start with http:// or https://.");
  }
  if (!["localhost", "127.0.0.1", "::1", "[::1]", "0.0.0.0"].includes(parsed.hostname)) {
    throw new Error("Browser check URL must point to localhost.");
  }
  return parsed.toString();
}

export async function runBrowserCheck(
  projectId: string,
  rootPath: string,
  options: BrowserCheckRunOptions = {},
): Promise<BrowserCheckResult> {
  const aborted = () => new Error("Browser check stopped by the user.");
  if (options.signal?.aborted) throw aborted();
  const executablePath = await browserExecutable();
  const timeoutMs = Math.max(5_000, Math.min(30_000, options.timeoutMs ?? 15_000));
  const steps = normalizeBrowserSteps(options.steps ?? []).slice(0, MAX_STEPS);
  let requestedPath = options.path?.trim() || "index.html";
  if (path.isAbsolute(requestedPath)) {
    const relative = path.relative(rootPath, requestedPath).replace(/\\/g, "/");
    if (relative.startsWith("..")) {
      throw new Error("Browser check path is outside the project.");
    }
    requestedPath = relative || "index.html";
  }
  requestedPath = requestedPath.replace(/^\/+/, "");
  const viewport = options.mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 };
  let browser: Browser | null = null;
  let context: BrowserContext | null = null;
  let usingPool = false;
  let consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const resourceErrors: string[] = [];
  const stepResults: BrowserCheckStepResult[] = [];
  let page: Page | null = null;
  let showingWindow = options.visible === true && process.env.CIE_BROWSER_HEADLESS !== "1";
  if (options.live) startLiveSession(projectId, requestedPath);
  const closeOnAbort = () => {
    void context?.close().catch(() => undefined);
    if (!usingPool) void browser?.close().catch(() => undefined);
  };
  options.signal?.addEventListener("abort", closeOnAbort, { once: true });
  try {
    const launchHeadful = () =>
      chromium.launch({
        headless: false,
        executablePath,
        timeout: timeoutMs,
        slowMo: 120,
        args: ["--no-sandbox", "--disable-dev-shm-usage"],
      });
    try {
      if (showingWindow) {
        browser = await launchHeadful();
        usingPool = false;
      } else {
        browser = await acquireHeadlessBrowser(executablePath, timeoutMs);
        usingPool = true;
      }
    } catch (error) {
      if (!showingWindow) throw error;
      // A server without a display can still verify headlessly.
      showingWindow = false;
      browser = await acquireHeadlessBrowser(executablePath, timeoutMs);
      usingPool = true;
    }
    try {
      context = await browser.newContext({ viewport });
    } catch (error) {
      if (!usingPool) throw error;
      // A pooled browser can die while idle; replace it once.
      await closePooledBrowser();
      browser = await acquireHeadlessBrowser(executablePath, timeoutMs);
      usingPool = true;
      context = await browser.newContext({ viewport });
    }
    page = await context.newPage();
    if (options.live) attachLivePage(projectId, page, requestedPath);
    if (showingWindow) await page.bringToFront().catch(() => undefined);
    page.setDefaultTimeout(Math.min(10_000, timeoutMs));
    page.on("console", (message) => {
      if (message.type() === "error" && consoleErrors.length < 40) consoleErrors.push(message.text());
    });
    page.on("pageerror", (error) => {
      if (pageErrors.length < 20) pageErrors.push(error.message);
    });
    page.on("response", (response) => {
      if (response.status() < 400 || resourceErrors.length >= 40) return;
      const url = response.url();
      let externalImage = false;
      try {
        const pageUrl = page?.url() ?? "";
        const pageOrigin = pageUrl ? new URL(pageUrl).origin : "";
        externalImage =
          response.request().resourceType() === "image" &&
          Boolean(pageOrigin) &&
          new URL(url).origin !== pageOrigin;
      } catch {
        externalImage = false;
      }
      // A remote gallery/image host can fail without the app being broken.
      if (!externalImage) resourceErrors.push(`${response.status()} ${url}`);
    });
    const url = browserCheckTarget(
      projectId,
      requestedPath,
      normalizeLocalPreviewUrl(projectId, options.url),
    );
    const usingStaticPreview = url.includes(
      `/api/projects/${encodeURIComponent(projectId)}/preview/`,
    );
    const checkStartedAt = Date.now();
    const response = await page.goto(url, { waitUntil: "load", timeout: timeoutMs });
    if (response && !response.ok()) {
      throw new Error(`Preview page returned HTTP ${response.status()}.`);
    }
    await page.waitForTimeout(250);
    // A Streamlit/Django/Next error page can look like a normal page. Surface
    // the real runtime error instead of waiting for selectors that never appear.
    const bodyText = await page.locator("body").innerText().catch(() => "");
    const runtimeError = bodyText.match(
      /(?:Error running app|Traceback \(most recent call last\)|ModuleNotFoundError|StreamlitAPIException|Unhandled Runtime Error|Failed to compile)/i,
    );
    if (runtimeError) {
      throw new Error(
        `The app page shows a runtime error (${runtimeError[0]}). Fix the app before checking UI.\n${bodyText.slice(0, 700)}`,
      );
    }

    for (let index = 0; index < steps.length; index += 1) {
      if (options.signal?.aborted) throw aborted();
      if (Date.now() - checkStartedAt > MAX_CHECK_MS) {
        throw new Error(
          `Browser check exceeded ${MAX_CHECK_MS / 1000}s. Report the page error or narrow the assertions instead of waiting on missing selectors.`,
        );
      }
      const step = steps[index];
      const started = Date.now();
      try {
        const detail = await runStep(page, step);
        stepResults.push({
          index: index + 1,
          action: step.action,
          ok: true,
          detail,
          durationMs: Date.now() - started,
          data: (step as BrowserCheckStep & { data?: unknown }).data,
        });
        if (showingWindow) await page.waitForTimeout(220);
      } catch (error) {
        let detail = error instanceof Error ? error.message : "Step failed.";
        if (isSelectorStep(step)) {
          const hints = await availableSelectors(page).catch(() => []);
          if (hints.length > 0) {
            detail += `\nAvailable selectors: ${hints.slice(0, 30).join(", ")}`;
          }
        }
        stepResults.push({
          index: index + 1,
          action: step.action,
          ok: false,
          detail,
          durationMs: Date.now() - started,
          caseOnly: Boolean((error as { caseOnly?: boolean }).caseOnly),
        });
      }
      if (options.signal?.aborted) throw aborted();
    }

    const metrics = await collectMetrics(page, viewport);
    if (options.measureFps && metrics.canvases > 0) {
      metrics.fps = (await page.evaluate(`new Promise((resolve) => {
        let frames = 0;
        const started = performance.now();
        const tick = (now) => {
          frames += 1;
          if (now - started >= 1000) {
            resolve(Math.round((frames * 1000) / Math.max(1, now - started)));
          } else {
            requestAnimationFrame(tick);
          }
        };
        requestAnimationFrame(tick);
      })`)) as number;
    }
    let screenshotPath: string | undefined;
    let screenshotHash: string | undefined;
    if (options.screenshot) {
      const relative = `.cie/agent/screenshots/check-${Date.now()}.png`;
      const absolute = path.join(rootPath, relative);
      await fs.mkdir(path.dirname(absolute), { recursive: true });
      const screenshot = await page.screenshot({ fullPage: true });
      await fs.writeFile(absolute, screenshot);
      screenshotHash = crypto.createHash("sha1").update(screenshot).digest("hex").slice(0, 16);
      screenshotPath = relative;
    }
    // A full retry for a case-only text mismatch wastes a whole task budget.
    // Tolerate it only when another functional assertion/eval already passed
    // and the check has no hard failures. caseSensitive:true keeps exact checks.
    const toleratedCaseFailures = markToleratedCaseOnlyFailures(stepResults);
    const failedSteps = stepResults.filter((step) => !step.ok);
    const meaningfulResourceErrors = resourceErrors.filter(
      (entry) => !/favicon\.ico/i.test(entry),
    );
    if (meaningfulResourceErrors.length === 0) {
      consoleErrors = consoleErrors.filter(
        (message) => !/^Failed to load resource/i.test(message),
      );
    }
    const ok =
      failedSteps.length === 0 &&
      consoleErrors.length === 0 &&
      pageErrors.length === 0 &&
      meaningfulResourceErrors.length === 0 &&
      (metrics.brokenLocalImages ?? metrics.brokenImages) === 0 &&
      !metrics.horizontalOverflow;
    const staticApiMiss =
      usingStaticPreview &&
      meaningfulResourceErrors.some(
        (entry) => /\b404\b/.test(entry) && /\/api\//i.test(entry),
      );
    const summary = [
      ok ? "Browser check passed." : "Browser check found problems.",
      `${metrics.title || "(no title)"} · ${metrics.buttons} buttons · ${metrics.inputs} inputs${
        metrics.canvases > 0 ? ` · ${metrics.canvases} canvas` : ""
      }${metrics.fps ? ` · ${metrics.fps} fps` : ""}`,
      failedSteps.length > 0 ? `Failed steps: ${failedSteps.map((step) => step.index).join(", ")}` : "",
      toleratedCaseFailures > 0
        ? `Tolerated case-only text mismatch in ${toleratedCaseFailures} step(s).`
        : "",
      consoleErrors.length > 0 ? `Console errors: ${consoleErrors.length}` : "",
      pageErrors.length > 0 ? `Page errors: ${pageErrors.length}` : "",
      meaningfulResourceErrors.length > 0
        ? `Resource errors: ${meaningfulResourceErrors.slice(0, 5).join(", ")}`
        : "",
      staticApiMiss
        ? "Hint: the page called its own /api route through the static preview and got 404. Start the project server with run_background (for example \"node server.js\") and run browser_check on the URL it prints."
        : "",
      (metrics.brokenLocalImages ?? metrics.brokenImages) > 0
        ? `Broken images: ${metrics.brokenLocalImages ?? metrics.brokenImages}`
        : "",
      (metrics.brokenExternalImages ?? 0) > 0
        ? `External images unavailable: ${metrics.brokenExternalImages} (warning only)`
        : "",
      metrics.horizontalOverflow ? "Horizontal overflow detected." : "",
      metrics.loadMs !== undefined ? `Load: ${metrics.loadMs} ms · FCP: ${metrics.firstContentfulPaintMs ?? "—"} ms · DOM: ${metrics.domNodes ?? "—"} nodes` : "",
      screenshotPath ? `Screenshot: ${screenshotPath}` : "",
      screenshotHash ? `Screenshot hash: ${screenshotHash}` : "",
    ]
      .filter(Boolean)
      .join("\n");
    return {
      ok,
      path: options.url ?? requestedPath,
      summary,
      steps: stepResults,
      consoleErrors,
      pageErrors,
      resourceErrors: meaningfulResourceErrors,
      metrics: { ...metrics, screenshotHash },
      screenshotPath,
    };
  } finally {
    options.signal?.removeEventListener("abort", closeOnAbort);
    if (options.live) stopLiveSession(projectId);
    if (context) await context.close().catch(() => undefined);
    if (usingPool) {
      releaseHeadlessBrowser();
    } else if (browser) {
      await browser.close().catch(() => undefined);
    }
  }
}

export function isBrowserCheckAvailable(): Promise<boolean> {
  return browserExecutable()
    .then(() => true)
    .catch(() => false);
}
