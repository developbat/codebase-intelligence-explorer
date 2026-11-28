import assert from "node:assert/strict";
import test from "node:test";
import {
  isToolCallLeak,
  parseAgentReply,
  parseDsmlActions,
  parseMultipleJsonActions,
  stripToolCallMarkup,
  unwrapNativeAgentAction,
} from "./ai/service";
import { toolCallsToJson } from "./ai/providers";
import { agentActionTool } from "./ai/toolRegistry";

const DSML = `<｜｜DSML｜｜ calls> <｜｜DSML｜｜ invoke name="read_file"> <｜｜DSML｜｜ parameter name="args" string="false">{"path": "src/services/order.service.ts", "startLine": 1, "endLine": 120}</｜｜DSML｜｜ parameter> </｜｜DSML｜｜ invoke> <｜｜DSML｜｜ invoke name="read_file"> <｜｜DSML｜｜ parameter name="args" string="false">{"path": "src/controllers/order.controller.ts", "startLine": 1, "endLine": 120}</｜｜DSML｜｜ parameter> </｜｜DSML｜｜ invoke> </｜｜DSML｜｜ calls>`;

test("DSML native tool calls are parsed instead of leaking into the answer", () => {
  const actions = parseDsmlActions(DSML);
  assert.equal(actions.length, 2);
  assert.equal(actions[0].action, "read_file");
  assert.deepEqual(actions[0].args, {
    path: "src/services/order.service.ts",
    startLine: 1,
    endLine: 120,
  });
  assert.equal(actions[1].args.path, "src/controllers/order.controller.ts");

  const parsed = parseAgentReply(DSML);
  assert.equal(parsed.action, "read_file");
  assert.equal(parsed.__actionCount, 2);
  assert.equal((parsed.args as Record<string, unknown>).path, "src/services/order.service.ts");
  assert.equal(Array.isArray(parsed.__actions), true);
  assert.equal((parsed.__actions as { args: { path: string } }[])[1].args.path, "src/controllers/order.controller.ts");

  assert.equal(isToolCallLeak(DSML), true);
  assert.equal(isToolCallLeak("The order service validates items and charges payment."), false);
  assert.equal(stripToolCallMarkup(DSML), "");
  assert.equal(
    stripToolCallMarkup(`Here is the answer.\n\n${DSML}\n\nUse the service.`),
    "Here is the answer.\n\n\n\nUse the service.",
  );
});

test("normal JSON and tool_call dialects still parse", () => {
  const json = parseAgentReply('{"action":"read_file","args":{"path":"src/index.ts"}}');
  assert.equal(json.action, "read_file");
  assert.equal((json.args as Record<string, unknown>).path, "src/index.ts");

  const toolCall = parseAgentReply(`
    <tool_call>
      <tool_name>count_matches</tool_name>
      <arg_key>path</arg_key><arg_value>src</arg_value>
      <arg_key>query</arg_key><arg_value>TODO</arg_value>
    </tool_call>
  `);
  assert.equal(toolCall.action, "count_matches");
  assert.deepEqual(toolCall.args, { path: "src", query: "TODO" });
});


test("prose and fenced multiple JSON actions are parsed and queued", () => {
  const text = `I'll start by reading the key files I need to edit.
\`\`\`json
{"action":"read_file","args":{"path":"src/services/user.service.ts","startLine":1,"endLine":120}}
{"action":"read_file","args":{"path":"src/routes/order.routes.ts","startLine":1,"endLine":120}}
{"action":"read_file","args":{"path":"src/controllers/user.controller.ts","startLine":1,"endLine":120}}
\`\`\``;
  const actions = parseMultipleJsonActions(text);
  assert.equal(actions.length, 3);
  assert.deepEqual(actions.map((action) => action.args.path), [
    "src/services/user.service.ts",
    "src/routes/order.routes.ts",
    "src/controllers/user.controller.ts",
  ]);
  const parsed = parseAgentReply(text);
  assert.equal(parsed.action, "read_file");
  assert.equal(parsed.__actionCount, 3);
  assert.equal(Array.isArray(parsed.__actions), true);
  assert.equal((parsed.__actions as { args: { path: string } }[])[2].args.path, "src/controllers/user.controller.ts");
});

test("actions arrays and stringified args are normalized", () => {
  const array = '{"actions":[{"action":"read_file","args":{"path":"src/a.ts"}},{"action":"finish","args":{"summary":"done"}}]}';
  const parsedArray = parseAgentReply(array);
  assert.equal(parsedArray.__actionCount, 2);
  assert.equal((parsedArray.__actions as { action: string }[])[1].action, "finish");

  const stringArgs = parseAgentReply('{"action":"read_file","args":"{\\"path\\":\\"src/b.ts\\"}"}');
  assert.deepEqual(stringArgs.args, { path: "src/b.ts" });
});

test("streaming provider tool calls are converted to the JSON action protocol", () => {
  const single = toolCallsToJson([
    { name: "replace_in_file", arguments: '{"path":"index.html","find":"old","replace":"new"}' },
  ]);
  assert.deepEqual(JSON.parse(single ?? "{}"), {
    action: "replace_in_file",
    args: { path: "index.html", find: "old", replace: "new" },
  });

  const multiple = toolCallsToJson([
    { name: "read_file", arguments: '{"path":"a.ts"}' },
    { name: "read_file", arguments: '{"path":"b.ts"}' },
  ]);
  const parsed = JSON.parse(multiple ?? "{}") as { __actionCount?: number; __actions?: unknown[] };
  assert.equal(parsed.__actionCount, 2);
  assert.equal(parsed.__actions?.length, 2);
  assert.equal(toolCallsToJson([]), null);
});

test("balanced JSON extraction survives prose, trailing commas and multiline summaries", () => {
  const prose = 'Use {this} as a note, then {"action":"read_file","args":{"path":"src/a.ts"}} is the action.';
  assert.equal(parseAgentReply(prose).action, "read_file");

  const trailing = '{"action":"finish","args":{"summary":"done",},}';
  assert.equal(parseAgentReply(trailing).action, "finish");

  const multiline = String.raw`{"action":"finish","args":{"summary":"line one\nline two"}}`;
  const parsed = parseAgentReply(multiline);
  assert.equal(parsed.action, "finish");
  assert.match(String((parsed.args as Record<string, unknown>).summary), /line one\nline two/);

  const unescaped = '{"action":"finish","args":{"summary":"first line\nsecond line"}}';
  const repaired = parseAgentReply(unescaped);
  assert.equal(repaired.action, "finish");
  assert.match(String((repaired.args as Record<string, unknown>).summary), /first line\nsecond line/);
});

test("the generic native agent tool unwraps to the normal action protocol", () => {
  const tool = agentActionTool(["read_file", "finish"]);
  assert.equal(tool.function.name, "agent_action");
  const parameters = tool.function.parameters as {
    properties?: { action?: { enum?: string[] } };
  };
  assert.deepEqual(parameters.properties?.action?.enum, ["read_file", "finish"]);
  const raw = toolCallsToJson([
    {
      name: "agent_action",
      arguments: '{"action":"read_file","args":{"path":"src/a.ts"}}',
    },
  ]);
  const parsed = unwrapNativeAgentAction(JSON.parse(raw ?? "{}"));
  assert.equal(parsed.action, "read_file");
  assert.deepEqual(parsed.args, { path: "src/a.ts" });
});
