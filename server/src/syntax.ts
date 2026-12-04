import { spawnSync } from "node:child_process";
import type { AnalysisResult, SyntaxCheckResult } from "../../shared/types";
import { readSourceFile, safeProcessEnv } from "./editor";

function quoteShell(value: string): string {
  if (process.platform === "win32") {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return `'${value.replace(/'/g, `'\\''`)}'`;
}

function hasBinary(binary: string): boolean {
  const result = spawnSync(process.platform === "win32" ? "where" : "which", [binary], {
    stdio: "ignore",
    timeout: 5_000,
  });
  return result.status === 0;
}

function unsupported(filePath: string, message: string): SyntaxCheckResult {
  return {
    filePath,
    supported: false,
    ok: true,
    exitCode: null,
    output: message,
  };
}

interface SyntaxChecker {
  binary: string;
  args: string[];
  /** Human-readable command shown in the Checks panel. */
  command: string;
}

function checkerFor(extension: string, filePath: string): SyntaxChecker | null {
  const checker = (
    binary: string,
    args: string[],
    displayArgs = args,
  ): SyntaxChecker => ({
    binary,
    args,
    command: `${binary} ${displayArgs.map((arg) => quoteShell(arg)).join(" ")}`,
  });

  if (["js", "mjs", "cjs"].includes(extension)) {
    return checker("node", ["--check", filePath]);
  }
  if (extension === "py") {
    return checker("python3", [
      "-c",
      'import sys; compile(open(sys.argv[1]).read(), sys.argv[1], "exec")',
      filePath,
    ]);
  }
  if (extension === "php") return checker("php", ["-l", filePath]);
  if (extension === "rb") return checker("ruby", ["-c", filePath]);
  if (["sh", "bash", "zsh", "ksh"].includes(extension)) {
    return checker("bash", ["-n", filePath]);
  }
  if (["json", "jsonc", "json5", "jsonl", "ndjson", "avsc"].includes(extension)) {
    return checker("node", [
      "-e",
      'JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"))',
      filePath,
    ]);
  }
  if (extension === "go") return checker("gofmt", ["-e", "-l", filePath]);
  if (extension === "rs") return checker("rustfmt", ["--check", filePath]);
  if (extension === "c" || extension === "h") {
    return checker("cc", ["-fsyntax-only", filePath]);
  }
  if (["cpp", "cc", "cxx", "hpp", "hxx", "hh"].includes(extension)) {
    return checker("c++", ["-fsyntax-only", filePath]);
  }
  if (extension === "m") {
    return checker("clang", ["-fsyntax-only", "-x", "objective-c", filePath]);
  }
  if (extension === "mm") {
    return checker("clang", ["-fsyntax-only", "-x", "objective-c++", filePath]);
  }
  if (extension === "lua") return checker("luac", ["-p", filePath]);
  if (["pl", "pm", "t"].includes(extension)) return checker("perl", ["-c", filePath]);
  if (["ps1", "psm1", "psd1"].includes(extension)) {
    return checker("pwsh", [
      "-NoProfile",
      "-Command",
      "[void][scriptblock]::Create((Get-Content -Raw -LiteralPath $args[0]))",
      filePath,
    ]);
  }
  if (extension === "zig") return checker("zig", ["ast-check", filePath]);
  if (extension === "sol") return checker("solc", ["--parse-only", filePath]);
  if (
    [
      "xml",
      "svg",
      "plist",
      "xsd",
      "xsl",
      "xslt",
      "csproj",
      "vbproj",
      "fsproj",
    ].includes(extension)
  ) {
    return checker("xmllint", ["--noout", filePath]);
  }
  if (["yaml", "yml"].includes(extension)) {
    return checker("ruby", ["-ryaml", "-e", "YAML.load_file(ARGV[0])", filePath]);
  }
  if (extension === "toml") {
    return checker("python3", [
      "-c",
      'import sys, tomllib; tomllib.load(open(sys.argv[1], "rb"))',
      filePath,
    ]);
  }
  if (extension === "r") {
    return checker("Rscript", [
      "-e",
      "invisible(parse(file=commandArgs(TRUE)[1]))",
      filePath,
    ]);
  }
  if (extension === "nix") return checker("nix-instantiate", ["--parse", filePath]);
  if (["ex", "exs"].includes(extension)) {
    return checker("elixir", [
      "-e",
      "Code.string_to_quoted!(File.read!(System.argv() |> hd))",
      filePath,
    ]);
  }
  return null;
}

export async function checkFileSyntax(
  analysis: AnalysisResult,
  filePath: string,
): Promise<SyntaxCheckResult> {
  const file = await readSourceFile(analysis.rootPath, filePath);
  const name = file.filePath.split("/").pop()?.toLowerCase() ?? "";
  const extension = name.includes(".") ? name.split(".").pop() ?? "" : "";

  if (name === "dockerfile" || name.startsWith("dockerfile.")) {
    const command = `hadolint ${quoteShell(file.filePath)}`;
    if (!hasBinary("hadolint")) {
      return unsupported(
        file.filePath,
        "hadolint is not installed, so Dockerfiles cannot be syntax-checked locally.",
      );
    }
    const result = runSyntaxCheck(analysis.rootPath, "hadolint", [file.filePath]);
    return {
      filePath: file.filePath,
      supported: true,
      command,
      ok: result.exitCode === 0,
      exitCode: result.exitCode,
      output: result.output,
    };
  }

  if (["ts", "tsx", "mts", "cts", "jsx"].includes(extension)) {
    return unsupported(
      file.filePath,
      "TypeScript and JSX syntax is checked by the project typecheck/build command.",
    );
  }

  const checker = checkerFor(extension, file.filePath);
  if (!checker) {
    return unsupported(
      file.filePath,
      `No per-file syntax checker is available for .${extension || "file"} files. Use the project typecheck or build check.`,
    );
  }
  if (!hasBinary(checker.binary)) {
    return unsupported(
      file.filePath,
      `${checker.binary} is not installed, so this file cannot be syntax-checked locally. Install it or use the project build/typecheck check.`,
    );
  }

  const result = runSyntaxCheck(analysis.rootPath, checker.binary, checker.args);
  return {
    filePath: file.filePath,
    supported: true,
    command: checker.command,
    ok: result.exitCode === 0,
    exitCode: result.exitCode,
    output: result.output,
  };
}

function runSyntaxCheck(
  rootPath: string,
  binary: string,
  args: string[],
): { exitCode: number | null; output: string } {
  const result = spawnSync(binary, args, {
    cwd: rootPath,
    timeout: 60_000,
    encoding: "utf8",
    windowsHide: true,
    maxBuffer: 10 * 1024 * 1024,
    env: safeProcessEnv(),
  });
  if (result.error) {
    return { exitCode: null, output: result.error.message };
  }
  return {
    exitCode: result.status ?? null,
    output: `${result.stdout ?? ""}${result.stderr ? `\n${result.stderr}` : ""}`.trim(),
  };
}
