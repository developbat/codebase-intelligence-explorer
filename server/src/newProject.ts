import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import type { ProjectTemplateId } from "../../shared/types";
import { listProjectTemplates, scaffoldProject } from "./scaffold";

export type SkeletonId = ProjectTemplateId | "laravel";

const ALIASES: Record<string, SkeletonId> = {
  php: "php-web",
  "core-php": "php-web",
  "portal-php": "php-web",
  react: "react-vite",
  "react-app": "react-vite",
  "portal-react": "portal-react",
  node: "node-express",
  api: "node-express",
  "node-api": "node-express",
  fastapi: "python-fastapi",
  python: "python-fastapi",
  laravel: "laravel",
};

export function resolveSkeleton(input: string): SkeletonId {
  const key = input.trim().toLowerCase();
  if (key in ALIASES) return ALIASES[key];
  if (listProjectTemplates().some((template) => template.id === key)) {
    return key as ProjectTemplateId;
  }
  throw new Error(
    `Unknown skeleton "${input}". Run "npm run new -- --list" to see the available templates.`,
  );
}

function usage(): string {
  return [
    "Usage: npm run new -- <skeleton> <name> [--path <parent-folder>]",
    "",
    "Examples:",
    "  npm run new -- react my-portal",
    "  npm run new -- core-php company-site --path ~/Desktop",
    "  npm run new -- laravel admin-portal",
    "",
    "Run: npm run new -- --list",
  ].join("\n");
}

async function createLaravel(parentPath: string, name: string): Promise<void> {
  const target = path.resolve(parentPath, name);
  try {
    const entries = await fs.readdir(target);
    if (entries.length > 0) {
      throw new Error(`The target folder already exists and is not empty: ${target}`);
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  await fs.mkdir(parentPath, { recursive: true });
  await new Promise<void>((resolve, reject) => {
    const child = spawn("composer", ["create-project", "laravel/laravel", target, "--no-interaction"], {
      stdio: "inherit",
      env: process.env,
    });
    child.on("error", (error) => {
      reject(
        new Error(
          `Could not start Composer (${error.message}). Install Composer from https://getcomposer.org, then retry.`,
        ),
      );
    });
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`Composer exited with code ${code ?? "unknown"}.`));
    });
  });
  console.log("");
  console.log(`Laravel skeleton ready: ${target}`);
  console.log(`Next: cd "${target}" && php artisan serve`);
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  if (argv.length === 0 || argv.includes("--help") || argv.includes("-h")) {
    console.log(usage());
    return;
  }
  if (argv.includes("--list") || argv.includes("-l")) {
    console.log("Built-in skeletons:");
    for (const template of listProjectTemplates()) {
      console.log(`  ${template.id.padEnd(16)} ${template.name}`);
    }
    console.log("");
    console.log("Aliases:");
    console.log("  react / portal-react  → React + Vite");
    console.log("  core-php / portal-php → Core PHP");
    console.log("  node / api            → Node + Express");
    console.log("  laravel               → composer create-project laravel/laravel");
    return;
  }

  let template = "";
  let name = "";
  let parentPath = process.cwd();
  const positional: string[] = [];
  for (let index = 0; index < argv.length; index += 1) {
    const item = argv[index];
    if (item === "--template" || item === "-t") {
      template = argv[++index] ?? "";
    } else if (item === "--name" || item === "-n") {
      name = argv[++index] ?? "";
    } else if (item === "--path" || item === "-p") {
      parentPath = argv[++index] ?? "";
    } else if (item.startsWith("-")) {
      throw new Error(`Unknown option: ${item}`);
    } else {
      positional.push(item);
    }
  }
  template = template || positional[0] || "";
  name = name || positional[1] || "";
  if (!template) throw new Error(usage());
  if (!name) name = `${template.replace(/[^a-zA-Z0-9._-]/g, "-")}-app`;

  const skeleton = resolveSkeleton(template);
  if (skeleton === "laravel") {
    await createLaravel(parentPath, name);
    return;
  }

  const result = await scaffoldProject({
    parentPath,
    name,
    template: skeleton,
  });
  console.log("");
  console.log(`Skeleton ready: ${result.rootPath}`);
  console.log(`Template: ${result.template}`);
  console.log(`Files: ${result.filesCreated.length}`);
  if (result.suggestedCommands.length > 0) {
    console.log("");
    console.log("Next commands:");
    for (const command of result.suggestedCommands) console.log(`  ${command}`);
  }
  if (result.warnings.length > 0) {
    console.log("");
    for (const warning of result.warnings) console.log(`  ! ${warning}`);
  }
}

const isDirectRun =
  Boolean(process.argv[1]) && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
