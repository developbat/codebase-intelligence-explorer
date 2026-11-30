import { verifySpec } from "./ai/specVerify";
import { SPEC_SCENARIOS } from "./specLibrary";

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

async function run(): Promise<void> {
  const name = arg("scenario");
  const url = arg("url");
  const baselineUrl = arg("baseline-url");
  const fixture = name ? SPEC_SCENARIOS[name] : undefined;
  if (!name || !fixture) {
    throw new Error(
      `Unknown or missing --scenario. Available: ${Object.keys(SPEC_SCENARIOS).join(", ")}`,
    );
  }
  if (!url) throw new Error("--url is required (the real app preview or dev-server URL).");
  const previewProject = url.match(/\/api\/projects\/([^/]+)\/preview\//)?.[1];
  const projectId = arg("project") ?? previewProject ?? "spec-eval";
  const verdict = await verifySpec({
    spec: fixture.spec,
    binding: fixture.binding,
    behaviorId: fixture.spec.behaviors[0]?.id ?? "b1",
    projectId,
    rootPath: process.cwd(),
    path: fixture.path,
    url,
    baselineUrl,
  });
  console.log(
    JSON.stringify(
      {
        scenario: name,
        label: fixture.label,
        status: verdict.status,
        layer: verdict.layer,
        blame: verdict.blame,
        hash: verdict.fingerprint,
        evidence: verdict.evidence,
      },
      null,
      2,
    ),
  );
  if (verdict.status === "fail") process.exitCode = 1;
}

run().catch((error) => {
  console.error(error instanceof Error ? error.stack ?? error.message : error);
  process.exitCode = 1;
});
