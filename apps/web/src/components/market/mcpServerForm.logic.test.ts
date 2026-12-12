import type { McpServerConfig } from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";

import { executorDraft, isExecutorServer } from "./executorServer";
import {
  configFromDraft,
  draftFromConfig,
  emptyOAuthClientDraft,
  joinCommandLine,
  mcpServerNameProblem,
  type McpServerDraft,
  splitCommandLine,
} from "./mcpServerForm.logic";

describe("splitCommandLine", () => {
  it("keeps quoted arguments together", () => {
    expect(splitCommandLine(`npx -y server --root "/my dir" ''`)).toEqual([
      "npx",
      "-y",
      "server",
      "--root",
      "/my dir",
      "",
    ]);
  });

  it("round-trips through joinCommandLine", () => {
    const words = ["node", "server.js", "a b", `say "hi"`, ""];
    expect(splitCommandLine(joinCommandLine(words))).toEqual(words);
  });
});

describe("mcpServerNameProblem", () => {
  it("accepts a valid unused name", () => {
    expect(mcpServerNameProblem("linear", new Set())).toBeNull();
  });

  it("rejects names the contract rejects", () => {
    expect(mcpServerNameProblem("Linear", new Set())).toBe("pattern");
    expect(mcpServerNameProblem("t3-code", new Set())).toBe("reserved");
    expect(mcpServerNameProblem("a".repeat(49), new Set())).toBe("tooLong");
    expect(mcpServerNameProblem("linear", new Set(["linear"]))).toBe("taken");
  });
});

describe("configFromDraft", () => {
  const saved: McpServerConfig = {
    enabled: false,
    transport: {
      type: "http",
      url: "https://api.githubcopilot.com/mcp/",
      headers: [{ name: "Authorization", value: "", sensitive: true, valueRedacted: true }],
    },
  };

  it("keeps a stored secret, and its switch, when the server is edited", () => {
    const config = configFromDraft(draftFromConfig("github", saved), {
      name: "github",
      config: saved,
    });
    expect(config).toEqual(saved);
  });

  it("points a stored secret at its old name after a rename", () => {
    const draft = { ...draftFromConfig("github", saved), name: "gh" };
    const config = configFromDraft(draft, { name: "github", config: saved });
    expect(config?.transport.type === "http" && config.transport.headers).toEqual([
      {
        name: "Authorization",
        value: "",
        sensitive: true,
        valueRedacted: true,
        storedAs: { server: "github", variable: "Authorization" },
      },
    ]);
  });

  const gmail: McpServerDraft = {
    name: "gmail",
    type: "http",
    url: "https://gmailmcp.googleapis.com/mcp/v1",
    commandLine: "",
    variables: [],
    oauthClient: emptyOAuthClientDraft(),
  };

  it("saves an OAuth client and keeps its stored secret across a rename", () => {
    const draft = {
      ...gmail,
      oauthClient: { ...emptyOAuthClientDraft(), clientId: " id-1 ", clientSecret: "s3cret" },
    };
    const created = configFromDraft(draft, null)!;
    expect(created.transport.type === "http" && created.transport.oauth).toEqual({
      clientId: "id-1",
      clientSecret: { value: "s3cret", sensitive: true },
    });

    const stored: McpServerConfig = {
      enabled: true,
      transport: {
        type: "http",
        url: "https://gmailmcp.googleapis.com/mcp/v1",
        headers: [],
        oauth: {
          clientId: "id-1",
          clientSecret: { value: "", sensitive: true, valueRedacted: true },
        },
      },
    };
    const renamed = { ...draftFromConfig("gmail", stored), name: "mail" };
    const config = configFromDraft(renamed, { name: "gmail", config: stored });
    expect(config?.transport.type === "http" && config.transport.oauth).toEqual({
      clientId: "id-1",
      clientSecret: {
        value: "",
        sensitive: true,
        valueRedacted: true,
        storedAs: { server: "gmail" },
      },
    });
  });

  it("rejects a client secret without a client ID", () => {
    expect(
      configFromDraft(
        { ...gmail, oauthClient: { ...emptyOAuthClientDraft(), clientSecret: "s" } },
        null,
      ),
    ).toBeNull();
  });

  it("asks for a stored secret again when the server switches between URL and command", () => {
    const draft = {
      ...draftFromConfig("github", saved),
      type: "stdio" as const,
      commandLine: "gh",
    };
    expect(configFromDraft(draft, { name: "github", config: saved })).toBeNull();
  });

  it("rejects two headers with the same name", () => {
    const header = {
      name: "X-Key",
      value: "a",
      sensitive: false,
      redacted: false,
      storedName: null,
    };
    expect(
      configFromDraft({ ...gmail, oauthClient: null, variables: [header, header] }, null),
    ).toBeNull();
  });

  it("keeps an untouched command's exact arguments", () => {
    const stored: McpServerConfig = {
      enabled: true,
      transport: { type: "stdio", command: "node", args: [`--note={"a":"it's"}`], env: [] },
    };
    const config = configFromDraft(draftFromConfig("tool", stored), {
      name: "tool",
      config: stored,
    });
    expect(config).toEqual(stored);
  });

  it("rejects a draft without a URL or command", () => {
    const draft = draftFromConfig("github", saved);
    expect(configFromDraft({ ...draft, url: "not a url" }, null)).toBeNull();
    expect(configFromDraft({ ...draft, type: "stdio", commandLine: "  " }, null)).toBeNull();
  });
});

describe("Executor", () => {
  it("connects to the app's local endpoint and is recognized as Executor", () => {
    const config = configFromDraft(executorDraft("app"), null)!;
    expect(config.transport).toEqual({
      type: "http",
      url: "http://127.0.0.1:4312/mcp",
      headers: [],
    });
    expect(mcpServerNameProblem(executorDraft("app").name, new Set())).toBeNull();
    expect(isExecutorServer(config)).toBe(true);
  });

  it("connects to the CLI as a command", () => {
    const config = configFromDraft(executorDraft("cli"), null)!;
    expect(config.transport).toEqual({
      type: "stdio",
      command: "executor",
      args: ["mcp"],
      env: [],
    });
    expect(isExecutorServer(config)).toBe(true);
  });

  it("recognizes Executor's other endpoints, and nothing else", () => {
    const stdio = (command: string, args: string[]): McpServerConfig => ({
      enabled: true,
      transport: { type: "stdio", command, args, env: [] },
    });
    const http = (url: string): McpServerConfig => ({
      enabled: true,
      transport: { type: "http", url, headers: [] },
    });
    expect(isExecutorServer(stdio("npx", ["-y", "executor", "mcp"]))).toBe(true);
    expect(isExecutorServer(stdio("/usr/local/bin/executor", ["mcp"]))).toBe(true);
    expect(isExecutorServer(http("http://localhost:4312/mcp"))).toBe(true);
    expect(isExecutorServer(stdio("executor", ["web"]))).toBe(false);
    expect(isExecutorServer(stdio("docker", ["run", "--name", "executor", "img"]))).toBe(false);
    expect(isExecutorServer(http("https://example.com:4312/mcp"))).toBe(false);
    expect(isExecutorServer(stdio("npx", ["@playwright/mcp"]))).toBe(false);
    expect(isExecutorServer(http("https://mcp.linear.app/mcp"))).toBe(false);
    expect(isExecutorServer(http("${EXECUTOR_URL}"))).toBe(false);
  });
});
