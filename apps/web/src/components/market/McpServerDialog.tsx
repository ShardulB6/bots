import type { McpServerConfig } from "@t3tools/contracts";
import { LockIcon, LockOpenIcon, PlusIcon, XIcon } from "lucide-react";
import { T, useGT } from "gt-react";
import { useState } from "react";

import { Button } from "../ui/button";
import {
  Dialog,
  DialogClose,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "../ui/dialog";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Toggle, ToggleGroup } from "../ui/toggle-group";
import {
  configFromDraft,
  emptyOAuthClientDraft,
  emptyVariableDraft,
  mcpServerNameProblem,
  type McpOAuthClientDraft,
  type McpServerDraft,
  type McpVariableDraft,
} from "./mcpServerForm.logic";

export interface McpServerDialogRequest {
  readonly title: string;
  readonly draft: McpServerDraft;
  /** The saved server this edits; null adds a new one. */
  readonly original: { readonly name: string; readonly config: McpServerConfig } | null;
}

function McpServerForm({
  request,
  takenNames,
  onSave,
  onRemove,
}: {
  readonly request: McpServerDialogRequest;
  readonly takenNames: ReadonlySet<string>;
  readonly onSave: (name: string, config: McpServerConfig) => void;
  readonly onRemove: (() => void) | null;
}) {
  const gt = useGT();
  const [draft, setDraft] = useState(request.draft);
  const [confirmingRemove, setConfirmingRemove] = useState(false);
  const otherNames = new Set(takenNames);
  if (request.original) otherNames.delete(request.original.name);
  const nameProblem = mcpServerNameProblem(draft.name, otherNames);
  const config = configFromDraft(draft, request.original);
  const canSave = nameProblem === null && config !== null;
  const keepsStoredValues =
    request.original === null || request.original.config.transport.type === draft.type;
  const nameMessage =
    draft.name === "" || nameProblem === null || nameProblem === "empty"
      ? null
      : nameProblem === "pattern"
        ? gt`Use lowercase letters, digits, - and _, starting with a letter.`
        : nameProblem === "tooLong"
          ? gt`Use 48 characters or fewer.`
          : nameProblem === "reserved"
            ? gt`That name is reserved for T3 Code.`
            : gt`A server with this name already exists.`;

  const setVariable = (index: number, next: Partial<McpVariableDraft>) =>
    setDraft((current) => ({
      ...current,
      variables: current.variables.map((variable, at) =>
        at === index ? { ...variable, ...next } : variable,
      ),
    }));

  const setOAuthClient = (next: Partial<McpOAuthClientDraft>) =>
    setDraft((current) => ({
      ...current,
      oauthClient: { ...(current.oauthClient ?? emptyOAuthClientDraft()), ...next },
    }));

  return (
    <form
      className="flex min-h-0 flex-col"
      onSubmit={(event) => {
        event.preventDefault();
        if (canSave) onSave(draft.name.trim(), config);
      }}
    >
      <DialogHeader>
        <DialogTitle>{request.title}</DialogTitle>
      </DialogHeader>
      <DialogPanel>
        <div className="grid gap-1.5">
          <Label htmlFor="mcp-server-name">
            <T>Name</T>
          </Label>
          <Input
            id="mcp-server-name"
            value={draft.name}
            onChange={(event) => setDraft({ ...draft, name: event.target.value })}
            placeholder="my-server"
            autoComplete="off"
            spellCheck={false}
            aria-invalid={nameMessage !== null}
          />
          {nameMessage ? (
            <p className="text-xs text-destructive-foreground">{nameMessage}</p>
          ) : null}
        </div>
        <div className="grid gap-1.5">
          <Label>
            <T>Connects with</T>
          </Label>
          <ToggleGroup
            aria-label={gt`How the server connects`}
            variant="segmented"
            value={[draft.type]}
            onValueChange={(next) => {
              const type = next[0];
              if (type === "http" || type === "stdio") setDraft({ ...draft, type });
            }}
          >
            <Toggle value="http">
              <T>URL</T>
            </Toggle>
            <Toggle value="stdio">
              <T>Command</T>
            </Toggle>
          </ToggleGroup>
        </div>
        {draft.type === "http" ? (
          <div className="grid gap-1.5">
            <Label htmlFor="mcp-server-url">
              <T>Server URL</T>
            </Label>
            <Input
              id="mcp-server-url"
              type="url"
              value={draft.url}
              onChange={(event) => setDraft({ ...draft, url: event.target.value })}
              placeholder="https://example.com/mcp"
              autoComplete="off"
              spellCheck={false}
            />
          </div>
        ) : (
          <div className="grid gap-1.5">
            <Label htmlFor="mcp-server-command">
              <T>Command</T>
            </Label>
            <Input
              id="mcp-server-command"
              value={draft.commandLine}
              onChange={(event) => setDraft({ ...draft, commandLine: event.target.value })}
              // oxlint-disable-next-line t3code/no-untranslated-copy -- an example command line
              placeholder="npx -y some-mcp-server"
              autoComplete="off"
              spellCheck={false}
            />
            <p className="text-xs text-muted-foreground">
              <T>Runs on the environment's machine for each agent session.</T>
            </p>
          </div>
        )}
        {draft.type === "http" ? (
          draft.oauthClient ? (
            <div className="grid gap-2">
              <div className="flex items-center justify-between gap-2">
                <Label>
                  <T>OAuth client</T>
                </Label>
                <Button
                  type="button"
                  size="xs"
                  variant="ghost"
                  onClick={() => setDraft({ ...draft, oauthClient: null })}
                >
                  <XIcon />
                  <T>Remove</T>
                </Button>
              </div>
              <Input
                size="sm"
                value={draft.oauthClient.clientId}
                onChange={(event) => setOAuthClient({ clientId: event.target.value })}
                placeholder={gt`Client ID`}
                aria-label={gt`Client ID`}
                autoComplete="off"
                spellCheck={false}
              />
              <Input
                size="sm"
                type={draft.oauthClient.secretSensitive ? "password" : "text"}
                value={draft.oauthClient.clientSecret}
                onChange={(event) => setOAuthClient({ clientSecret: event.target.value })}
                placeholder={
                  draft.oauthClient.secretRedacted ? gt`Saved, type to replace` : gt`Client secret`
                }
                aria-label={gt`Client secret`}
                autoComplete="off"
                spellCheck={false}
              />
              <p className="text-xs text-muted-foreground">
                <T>
                  Only for servers that don't let a client register itself, such as Google's. Only
                  Claude and Codex use it.
                </T>
              </p>
            </div>
          ) : (
            <Button
              type="button"
              size="xs"
              variant="ghost"
              onClick={() => setDraft({ ...draft, oauthClient: emptyOAuthClientDraft() })}
            >
              <PlusIcon />
              <T>Use your own OAuth client</T>
            </Button>
          )
        ) : null}
        <div className="grid gap-2">
          <div className="flex items-center justify-between gap-2">
            <Label>{draft.type === "http" ? <T>Headers</T> : <T>Environment variables</T>}</Label>
            <Button
              type="button"
              size="xs"
              variant="ghost"
              onClick={() =>
                setDraft({ ...draft, variables: [...draft.variables, emptyVariableDraft()] })
              }
            >
              <PlusIcon />
              <T>Add</T>
            </Button>
          </div>
          {draft.variables.map((variable, index) => (
            // oxlint-disable-next-line react/no-array-index-key -- rows have no identity until named
            <div key={index} className="flex items-center gap-1.5">
              <Input
                size="sm"
                className="w-2/5"
                value={variable.name}
                onChange={(event) => setVariable(index, { name: event.target.value })}
                // oxlint-disable-next-line t3code/no-untranslated-copy -- example variable names
                placeholder={draft.type === "http" ? "Authorization" : "API_KEY"}
                aria-label={gt`Name`}
                autoComplete="off"
                spellCheck={false}
              />
              <Input
                size="sm"
                className="min-w-0 flex-1"
                type={variable.sensitive ? "password" : "text"}
                value={variable.value}
                onChange={(event) => setVariable(index, { value: event.target.value })}
                placeholder={
                  variable.redacted && keepsStoredValues ? gt`Saved, type to replace` : gt`Value`
                }
                aria-label={gt`Value`}
                autoComplete="off"
                spellCheck={false}
              />
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                aria-pressed={variable.sensitive}
                aria-label={
                  variable.sensitive
                    ? gt`Secret: kept in the secret store`
                    : gt`Not secret: saved in settings`
                }
                title={
                  variable.sensitive
                    ? gt`Secret: kept in the secret store`
                    : gt`Not secret: saved in settings`
                }
                disabled={variable.redacted && keepsStoredValues && variable.value === ""}
                onClick={() => setVariable(index, { sensitive: !variable.sensitive })}
              >
                {variable.sensitive ? <LockIcon /> : <LockOpenIcon />}
              </Button>
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                aria-label={gt`Remove`}
                onClick={() =>
                  setDraft({
                    ...draft,
                    variables: draft.variables.filter((_, at) => at !== index),
                  })
                }
              >
                <XIcon />
              </Button>
            </div>
          ))}
          <p className="text-xs text-muted-foreground">
            <T>
              Secret values go to T3 Code's secret store, never settings.json. A value can also name
              an environment variable, as {"${NAME}"}.
            </T>
          </p>
        </div>
      </DialogPanel>
      <DialogFooter>
        {onRemove ? (
          <Button
            type="button"
            variant={confirmingRemove ? "destructive" : "ghost-destructive"}
            className="sm:mr-auto"
            onClick={() => (confirmingRemove ? onRemove() : setConfirmingRemove(true))}
          >
            {confirmingRemove ? <T>Remove and forget its keys</T> : <T>Remove</T>}
          </Button>
        ) : null}
        <DialogClose render={<Button type="button" variant="outline" />}>
          <T>Cancel</T>
        </DialogClose>
        <Button type="submit" disabled={!canSave}>
          {request.original ? <T>Save</T> : <T>Connect</T>}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function McpServerDialog({
  formKey,
  open,
  request,
  takenNames,
  onOpenChange,
  onSave,
  onRemove,
}: {
  /** Changes on each open, so the form starts from the new request. */
  readonly formKey: number;
  readonly open: boolean;
  /** Kept after closing so the popup keeps its content while it animates out. */
  readonly request: McpServerDialogRequest | null;
  readonly takenNames: ReadonlySet<string>;
  readonly onOpenChange: (open: boolean) => void;
  readonly onSave: (name: string, config: McpServerConfig) => void;
  readonly onRemove: (() => void) | null;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup className="max-w-lg">
        {request ? (
          <McpServerForm
            key={formKey}
            request={request}
            takenNames={takenNames}
            onSave={onSave}
            onRemove={onRemove}
          />
        ) : null}
      </DialogPopup>
    </Dialog>
  );
}
