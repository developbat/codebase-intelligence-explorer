import assert from "node:assert/strict";
import test from "node:test";

import { LSP_FILE_EXTENSIONS } from "../../shared/lsp";
import {
  lspBinaryCandidates,
  lspServersStatus,
  supportsLsp,
  windowsShellSpawn,
} from "./lsp";

test("every advertised language-server extension is recognized by the editor", () => {
  const advertised = new Set(lspServersStatus().flatMap((server) => server.extensions));
  for (const extension of LSP_FILE_EXTENSIONS) {
    assert.ok(advertised.has(extension), `missing server for ${extension}`);
    assert.equal(supportsLsp(`src/sample${extension}`), true, extension);
  }
  for (const extension of advertised) {
    assert.ok(
      (LSP_FILE_EXTENSIONS as readonly string[]).includes(extension),
      `editor list misses ${extension}`,
    );
  }
});

test("every language server ships a platform install hint", () => {
  for (const server of lspServersStatus()) {
    const hint = server.install;
    assert.ok(hint, `${server.id} has no install hint`);
    assert.ok(
      hint.npm || hint.brew || hint.winget || hint.choco || hint.gem || hint.dotnet || hint.url,
      `${server.id} has an empty install hint`,
    );
  }
});

test("windows binaries prefer executable shims over the POSIX script", () => {
  assert.deepEqual(lspBinaryCandidates("typescript-language-server", "win32"), [
    "typescript-language-server.cmd",
    "typescript-language-server.exe",
    "typescript-language-server.bat",
    "typescript-language-server",
  ]);
  assert.deepEqual(lspBinaryCandidates("rust-analyzer", "darwin"), ["rust-analyzer"]);
});

test("cmd shims are launched through ComSpec with quoted paths", () => {
  assert.deepEqual(
    windowsShellSpawn(
      "C:\\Program Files\\nodejs\\typescript-language-server.cmd",
      ["--stdio"],
      "win32",
      "C:\\Windows\\System32\\cmd.exe",
    ),
    {
      command: "C:\\Windows\\System32\\cmd.exe",
      args: ["/d", "/s", "/c", '"C:\\Program Files\\nodejs\\typescript-language-server.cmd" --stdio'],
    },
  );
  assert.deepEqual(
    windowsShellSpawn("C:\\tools\\clangd.exe", [], "win32"),
    { command: "C:\\tools\\clangd.exe", args: [] },
  );
  assert.deepEqual(windowsShellSpawn("/usr/bin/clangd", [], "darwin"), {
    command: "/usr/bin/clangd",
    args: [],
  });
});
