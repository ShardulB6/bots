import type { McpServerConfig, McpServerOAuth, McpServerVariable } from "@t3tools/contracts";

export interface McpVariableDraft {
  readonly name: string;
  readonly value: string;
  readonly sensitive: boolean;
  /** Set when the value is a stored secret the client never sees. */
  readonly redacted: boolean;
  /** The variable name it is stored under, for a saved one. */
  readonly storedName: string | null;
}

export interface McpServerDraft {
  readonly name: string;
  readonly type: "http" | "stdio";
  readonly url: string;
  /** The command and its arguments, as typed in a shell. */
  readonly commandLine: string;
  /** Headers for a URL server, environment variables for a command one. */
  readonly variables: ReadonlyArray<McpVariableDraft>;
  /** A client the user registered with the server's OAuth provider; null hides the fields. */
  readonly oauthClient: McpOAuthClientDraft | null;
}

export interface McpOAuthClientDraft {
  readonly clientId: string;
  readonly clientSecret: string;
  readonly secretSensitive: boolean;
  readonly secretRedacted: boolean;
}

export const emptyOAuthClientDraft = (): McpOAuthClientDraft => ({
  clientId: "",
  clientSecret: "",
  secretSensitive: true,
  secretRedacted: false,
});

export const emptyVariableDraft = (): McpVariableDraft => ({
  name: "",
  value: "",
  sensitive: true,
  redacted: false,
  storedName: null,
});

const MCP_SERVER_NAME_PATTERN = /^[a-z][a-z0-9_-]*$/;
const RESERVED_NAMES = new Set(["t3-code", "t3-code-direct"]);

export type McpServerNameProblem = "empty" | "pattern" | "tooLong" | "reserved" | "taken";

export function mcpServerNameProblem(
  name: string,
  takenNames: ReadonlySet<string>,
): McpServerNameProblem | null {
  const trimmed = name.trim();
  if (trimmed === "") return "empty";
  if (trimmed.length > 48) return "tooLong";
  if (!MCP_SERVER_NAME_PATTERN.test(trimmed)) return "pattern";
  if (RESERVED_NAMES.has(trimmed)) return "reserved";
  if (takenNames.has(trimmed)) return "taken";
  return null;
}

/** Splits a command line on whitespace, keeping single- or double-quoted runs together. */
export function splitCommandLine(line: string): string[] {
  const words: string[] = [];
  let current = "";
  let inWord = false;
  let quote: '"' | "'" | null = null;
  for (const char of line) {
    if (quote) {
      if (char === quote) quote = null;
      else current += char;
    } else if (char === '"' || char === "'") {
      quote = char;
      inWord = true;
    } else if (/\s/.test(char)) {
      if (inWord) words.push(current);
      current = "";
      inWord = false;
    } else {
      current += char;
      inWord = true;
    }
  }
  if (inWord) words.push(current);
  return words;
}

export function joinCommandLine(words: ReadonlyArray<string>): string {
  return words
    .map((word) =>
      word === "" || /[\s"']/.test(word) ? (word.includes('"') ? `'${word}'` : `"${word}"`) : word,
    )
    .join(" ");
}

function variableDraft(variable: McpServerVariable): McpVariableDraft {
  return {
    name: variable.name,
    value: variable.value,
    sensitive: variable.sensitive,
    redacted: variable.valueRedacted === true && variable.value === "",
    storedName: variable.name,
  };
}

export function draftFromConfig(name: string, config: McpServerConfig): McpServerDraft {
  const transport = config.transport;
  return transport.type === "http"
    ? {
        name,
        type: "http",
        url: transport.url,
        commandLine: "",
        variables: transport.headers.map(variableDraft),
        oauthClient:
          transport.oauth === undefined
            ? null
            : {
                clientId: transport.oauth.clientId,
                clientSecret: transport.oauth.clientSecret?.value ?? "",
                secretSensitive: transport.oauth.clientSecret?.sensitive ?? true,
                secretRedacted:
                  transport.oauth.clientSecret?.valueRedacted === true &&
                  transport.oauth.clientSecret.value === "",
              },
      }
    : {
        name,
        type: "stdio",
        url: "",
        commandLine: joinCommandLine([transport.command, ...transport.args]),
        variables: transport.env.map(variableDraft),
        oauthClient: null,
      };
}

type OAuthBuild = { readonly oauth: McpServerOAuth | undefined } | null;

/** The `oauth` to save, `undefined` when there's none, or null while the fields can't be saved. */
function oauthFromDraft(
  client: McpOAuthClientDraft | null,
  serverName: string,
  originalName: string | null,
): OAuthBuild {
  if (client === null) return { oauth: undefined };
  const clientId = client.clientId.trim();
  const keepsStored = client.secretRedacted && client.clientSecret === "";
  if (clientId === "") {
    return client.clientSecret === "" && !keepsStored ? { oauth: undefined } : null;
  }
  if (client.clientSecret === "" && !keepsStored) return { oauth: { clientId } };
  const moved = keepsStored && originalName !== null && originalName !== serverName;
  return {
    oauth: {
      clientId,
      clientSecret: {
        value: client.clientSecret,
        sensitive: client.secretSensitive || keepsStored,
        ...(keepsStored ? { valueRedacted: true } : {}),
        ...(moved ? { storedAs: { server: originalName } } : {}),
      },
    },
  };
}

/**
 * The config to save, or null while the draft can't be saved. `original` names the server the
 * draft edits, so a stored secret follows a rename.
 */
export function configFromDraft(
  draft: McpServerDraft,
  original: { readonly name: string; readonly config: McpServerConfig } | null,
): McpServerConfig | null {
  const name = draft.name.trim();
  // Stored secrets are keyed by headers or env, so switching kind leaves them behind.
  const sameKind = original === null || original.config.transport.type === draft.type;
  const variables: McpServerVariable[] = [];
  for (const variable of draft.variables) {
    const variableName = variable.name.trim();
    if (variableName === "") {
      if (variable.value === "" && !variable.redacted) continue;
      return null;
    }
    if (variables.some((saved) => saved.name === variableName)) return null;
    const keepsStored = variable.redacted && variable.value === "";
    if (keepsStored && !sameKind) return null;
    const moved =
      keepsStored &&
      original !== null &&
      variable.storedName !== null &&
      (original.name !== name || variable.storedName !== variableName);
    variables.push({
      name: variableName,
      value: variable.value,
      sensitive: variable.sensitive || keepsStored,
      ...(keepsStored ? { valueRedacted: true } : {}),
      ...(moved ? { storedAs: { server: original.name, variable: variable.storedName! } } : {}),
    });
  }
  const enabled = original?.config.enabled ?? true;
  if (draft.type === "http") {
    const url = draft.url.trim();
    if (!/^https?:\/\/\S+$/i.test(url)) return null;
    const built = oauthFromDraft(draft.oauthClient, name, original?.name ?? null);
    if (built === null) return null;
    return {
      enabled,
      transport: {
        type: "http",
        url,
        headers: variables,
        ...(built.oauth === undefined ? {} : { oauth: built.oauth }),
      },
    };
  }
  const originalTransport = original?.config.transport;
  // The text can't always round-trip, so an untouched command keeps its exact words.
  const [command, ...args] =
    originalTransport?.type === "stdio" &&
    draft.commandLine === joinCommandLine([originalTransport.command, ...originalTransport.args])
      ? [originalTransport.command, ...originalTransport.args]
      : splitCommandLine(draft.commandLine);
  if (command === undefined || command.trim() === "") return null;
  return { enabled, transport: { type: "stdio", command, args, env: variables } };
}
