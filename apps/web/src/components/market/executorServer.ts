import type { McpServerConfig } from "@t3tools/contracts";

import type { McpServerDraft } from "./mcpServerForm.logic";

export const EXECUTOR_DOWNLOAD_URL = "https://executor.sh/#install";
/** Where the Executor app serves MCP on its own machine, at its default port. */
const EXECUTOR_LOCAL_URL = "http://127.0.0.1:4312/mcp";

/** The desktop app's local URL, or the CLI's stdio endpoint, which T3 Code starts per session. */
export const executorDraft = (via: "app" | "cli"): McpServerDraft => ({
  name: "executor",
  type: via === "app" ? "http" : "stdio",
  url: via === "app" ? EXECUTOR_LOCAL_URL : "",
  commandLine: via === "app" ? "" : "executor mcp",
  variables: [],
  oauthClient: null,
});

const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "[::1]"]);

/** The Executor app's local endpoint at its default port, its cloud endpoint, or `executor mcp`. */
export const isExecutorServer = (config: McpServerConfig) => {
  const transport = config.transport;
  if (transport.type === "http") {
    try {
      const url = new URL(transport.url);
      return (
        url.pathname === "/mcp" &&
        ((LOOPBACK_HOSTS.has(url.hostname) && url.port === "4312") ||
          url.hostname === "mcp.executor.sh")
      );
    } catch {
      return false;
    }
  }
  const words = [transport.command.split(/[\\/]/).pop(), ...transport.args];
  return words.some((word, at) => word === "executor" && words[at + 1] === "mcp");
};
