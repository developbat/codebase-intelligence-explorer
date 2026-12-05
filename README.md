<p align="center">
  <img src="web/public/cbe.png" alt="AI Budy" width="112" height="112" />
</p>

<h1 align="center">AI Budy</h1>

<p align="center">
  <strong>The AI development workspace that understands your project, plans the work, builds it, verifies it and keeps you in control.</strong>
</p>

<p align="center">
  <a href="https://ai-budy.com">ai-budy.com</a> ·
  <a href="https://github.com/developbat/codebase-intelligence-explorer/releases/latest">Download</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#what-you-can-do">Features</a> ·
  <a href="#how-the-factory-works">How it works</a> ·
  <a href="docs/web/">Website</a>
</p>

<p align="center">
  <a href="https://github.com/developbat/codebase-intelligence-explorer/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/developbat/codebase-intelligence-explorer/actions/workflows/ci.yml/badge.svg" /></a>
  <a href="https://github.com/developbat/codebase-intelligence-explorer/releases"><img alt="Release" src="https://img.shields.io/github/v/release/developbat/codebase-intelligence-explorer?include_prereleases&label=release" /></a>
  <img alt="Tests" src="https://img.shields.io/badge/tests-553%20passing-2ea043" />
  <img alt="Languages" src="https://img.shields.io/badge/syntax-100%2B%20languages-6ea8fe" />
  <img alt="LSP" src="https://img.shields.io/badge/LSP-19%20servers-8b5cf6" />
  <img alt="Platforms" src="https://img.shields.io/badge/macOS%20%7C%20Windows%20%7C%20Linux-ready-0ea5e9" />
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-yellow.svg" /></a>
</p>

---

## One workspace. The whole development loop.

AI Budy combines a **codebase intelligence explorer**, a **real code editor**, a **planning and build agent**, a **research chat**, and a **tool studio** in one local-first desktop app.

Ask for a feature. AI Budy reads the project, picks the right skills, creates a plan, edits the files, runs the checks, reviews its own work, and shows you the result — with your approval in the loop and every change backed up locally.

> **Intelligence** shows how the project is shaped.
>
> **Code Studio** changes and verifies it.
>
> **Chat Studio** researches, writes and turns conversations into documents.
>
> **Tools** cover the work around the code.

---

## Why teams like AI Budy

- **Project-aware by design.** The agent starts from a real symbol, route, database, event and impact graph — not from a blind grep.
- **One continuous loop.** Understand → plan → build → verify → review → continue. The plan, task queue and evidence stay visible.
- **Specialists on demand.** Eight agent profiles route the right skills, tools and checklists into planning and review.
- **Real editing, not a chat bubble.** Tabs, LSP navigation, diagnostics, quick open, project search, terminal, tests, checks and preview in the same window.
- **Local-first.** Projects, keys, prompts, skills, conversations and backups live on your machine. Cloud models receive only the context you send.
- **Free to start.** Begin with the built-in free model, add a provider key whenever you want, or run fully local with Ollama.

---

## What you can do

### 🧠 Explore the codebase

- Interactive **knowledge graph** for files, folders, symbols, routes, databases, events and packages.
- **2D and 3D explorers** with hybrid, hierarchical, clustered and force layouts.
- **Evidence and certainty** on relationships: confirmed, inferred or unresolved.
- **Routes, database models, events and architecture views** for Express, NestJS, Next.js, Laravel, Flask, FastAPI, Prisma, TypeORM, Sequelize, Drizzle and more.
- **Git intelligence:** branch state, commit graph, per-commit diffs, changed-file tree, structural diff, impact analysis and “show on map”.
- **Business flows and project summaries** generated from the real graph.

### ⌨️ Code in a real studio

- CodeMirror 6 editor with tabs, dirty markers, save, backup and format-on-save.
- **Quick open** (`Cmd/Ctrl+P`), **command palette** (`Cmd/Ctrl+Shift+P`) and **project search** (`Cmd/Ctrl+Shift+F`).
- **Problems panel** and inline **error lens** for open files.
- **LSP intelligence:** hover, completion, diagnostics, `F12` go-to-definition, `Shift+F12` references and `Cmd/Ctrl+Click` navigation.
- **19 language servers:** TypeScript/JavaScript, Python, Go, Rust, PHP, C/C++, Ruby, C#, Lua, Java, Kotlin, Swift, Dart, Bash, JSON, YAML, HTML, CSS and Markdown.
- Syntax editing for **100+ languages**, even without a language server.
- Integrated terminal, test runner, checks, background jobs, preview and live browser.
- Git changes, history, diffs, commit and branch actions in the same workspace.

### 🤖 Build with the agent factory

- **Plan mode** asks the right questions and designs the steps.
- **Build mode** edits files, runs tools and verifies the result.
- **Eight profiles:** Auto, Frontend, Backend, Fullstack, Security, Reviewer, Test and Game.
- **Skills** add specialist checklists; planner, plan reviewer and task reviewer use the same checklist.
- **Project conventions skill** generated from the stack, commands, folders and package scripts.
- **Parallel work:** up to three independent build tasks or research agents.
- **Long-run control:** 60 tasks / 240 minutes, visible Continue, automatic continuation and configurable token safety.
- **Evidence-first review:** change report, per-task review, PR brief and affected-symbol summary.
- **Stop always available**; completed work and backups are preserved.

### 💬 Research, write and preview in Chat Studio

- Web research with sources, current results and source links.
- Conversation history per project with structured context compression.
- **Document workspace:** save an answer as a Markdown document, create a new document, open project documents and edit them in place.
- **Preview pane** for Markdown, text, JSON and HTML documents.
- Export all project conversations to Markdown.
- Provider-aware chat model, separate from the coding model.
- File attachments and library assets.

### 🧰 Tools for everything around the code

- **Data Studio:** CSV/JSON/XLSX import, filtering, totals, averages, regex replace/extract/remove and export.
- **Notes**, **Todo**, **Reminders** and project reports.
- **Image Studio** and **Video Studio** with local asset library.
- **Portal skeleton:** React + Node API + SQLite + Drizzle ORM + SQL migrations + Docker + GitHub Actions.
- **System monitor**, local model storage stats and offline badge.
- **Review/PR brief**, browser performance metrics and screenshot hashes.

### 🎛️ Make it yours

- Six themes, including the open-gray **Standart** theme.
- **Per-area text sizes:** editor, chat & response, menus, sidebar and preview.
- **Nine UI languages:** English, Turkish, German, French, Spanish, Portuguese, Russian, Chinese and Japanese.
- **Searchable in-app guide** with shortcuts, platform notes, language-server status and usage tips.
- **Per-category command permissions:** read, build, install, network, git, destructive and other — allow, ask or deny.

---

## How the factory works

```text
Request
  ↓
Understand ── project map, intent, requirements, open questions
  ↓
Plan ──────── tasks, acceptance criteria, skill checklists, verification
  ↓
Build ─────── parallel tasks, real edits, terminal, tests, browser checks
  ↓
Review ────── diff review, plan review, task review, evidence
  ↓
Ship ──────── summary, change report, PR brief, backups, next step
```

Every stage is visible in **Progress**. The agent can ask a question, pause for a permission, continue automatically, or stop when you say so.

---

## Models and providers

- **Free model start** — open the app and begin without a key.
- **Bring your own key:** OpenAI, Anthropic, DeepSeek, OpenRouter, Google Gemini, NVIDIA NIM, xAI Grok and custom OpenAI-compatible providers.
- **Six model roles:** main, chat, planner, fast, reviewer and diagnosis.
- **JSON compatibility gate:** a model must pass a structured-output probe before it can enter the code chain.
- **Automatic fallback** with model health tracking.
- **Local Ollama models** and offline mode.
- **Configurable token safety:** off, warn only, or stop at a limit you choose; defaults stay visible.

---

## Quick start

### Requirements

- Node.js 20+
- npm 10+
- macOS, Windows or Linux for development

### Run from source

```bash
git clone https://github.com/developbat/codebase-intelligence-explorer.git
cd codebase-intelligence-explorer
npm install
npm run dev
```

Open the Vite URL, choose **Open or create project**, and start exploring.

### Build the web app

```bash
npm run build
npm start
```

`npm start` serves the production UI and API locally.

### Run the desktop app

```bash
npm run start:electron
```

### Package installers

```bash
npm run package:mac:signed   # signed macOS DMG + ZIP
npm run package:win          # Windows NSIS installer
```

Installers are published on the [releases page](https://github.com/developbat/codebase-intelligence-explorer/releases/latest). The app checks published update metadata and can update from inside the app.

---

## Day-one workflow

1. **Open a project.** AI Budy indexes it and builds the project map.
2. **Explore first.** Use Intelligence to see symbols, routes, databases, events and impact.
3. **Pick a mode.** Plan for questions and design; Build for real edits and checks.
4. **Choose a profile.** Auto detects the stack; or pick Frontend, Backend, Fullstack, Security, Reviewer, Test, Game.
5. **Describe the outcome.** The agent plans, edits and verifies — and asks when a permission or decision is needed.
6. **Review the evidence.** Inspect the diff, change report, checks and preview.
7. **Continue or ship.** Continue with a fresh budget, export a PR brief, or commit from the Git panel.

### Shortcuts

| Action | macOS | Windows / Linux |
|---|---|---|
| Quick open | `Cmd+P` | `Ctrl+P` |
| Command palette | `Cmd+Shift+P` | `Ctrl+Shift+P` |
| Search in project | `Cmd+Shift+F` | `Ctrl+Shift+F` |
| Save file | `Cmd+S` | `Ctrl+S` |
| Go to definition | `F12` or `Cmd+Click` | `F12` or `Ctrl+Click` |
| Find references | `Shift+F12` | `Shift+F12` |
| Close overlay | `Esc` | `Esc` |

The full list — with platform notes and language-server install commands — is in **Settings → Guide**.

---

## Local-first by default

- Projects, settings, prompts, skills, conversations and documents stay in local storage or inside the project.
- API keys are stored locally with restricted permissions and are never returned to the browser.
- File writes create a timestamped local backup before replacing content.
- Destructive commands always ask by default; permissions are grouped by category.
- Offline mode keeps syntax editing, project search, docs and local Ollama models available.
- Conversations are stored in the project at `.cie/agent/chats.json`, so the desktop app and the dev UI share the same history.

---

## Architecture

| Layer | Technology |
|---|---|
| Desktop shell | Electron |
| UI | React 18, Vite, CodeMirror 6 |
| 3D explorer | Three.js, React Three Fiber |
| API | Node.js + Express |
| Analysis | TypeScript Compiler API, Lezer, structural parsers |
| Agent | Intent → planner → task queue → agent loop → reviewer |
| Search | Hybrid lexical scoring + optional Ollama embeddings |
| Storage | Local files, project `.cie` metadata, SQLite option for portals |
| Tests | `node:test` + `tsx` |
| CI | Linux, macOS and Windows matrix |

```text
electron/        desktop main process and updater
server/src/      API, analysis, agent loop, tools, LSP, search
shared/          shared types, providers, agent profiles, tasks
web/src/         React app, Code Studio, Chat Studio, Intelligence
docs/            architecture, capability notes, website and visuals
scripts/         packaging, signing, verification and builds
```

---

## Quality

- **553 automated tests** across the agent loop, analysis, tools, LSP, Git, storage, portal and UI contracts.
- **Typecheck + build** on every change.
- **CI on Linux, macOS and Windows.**
- Signed macOS builds and Windows installers published from CI.
- Release metadata (`latest-mac.yml`, `latest.yml`) drives in-app updates.

---

## Links

- Website: [ai-budy.com](https://ai-budy.com)
- Releases: [github.com/developbat/codebase-intelligence-explorer/releases](https://github.com/developbat/codebase-intelligence-explorer/releases)
- Website source: [docs/web](docs/web)
- In-app guide: **Settings → Guide**
- Factory animation: [docs/web/factory.html](docs/web/factory.html)

---

<p align="center">
  <strong>AI Budy</strong> — understand more, build faster, stay in control.
</p>

<p align="center">
  <sub>MIT licensed. Built for local-first development.</sub>
</p>
