import {
  AuthProvidersManageScope,
  mcpServerTransportSummary,
  type McpServerConfig,
} from "@t3tools/contracts";
import { ChevronRightIcon, DownloadIcon, InfoIcon, PlusIcon } from "lucide-react";
import { T, useGT, useMessages } from "gt-react";
import { useState } from "react";

import { isElectron } from "~/env";
import { ensureLocalApi } from "~/localApi";
import {
  PRIMARY_SETTINGS_UNAVAILABLE_MESSAGE,
  usePrimarySettings,
  usePrimarySettingsAvailable,
  useUpdatePrimarySettings,
} from "~/hooks/useSettings";
import { workspaceAreaProps } from "~/lib/workspaceFocus";
import { usePrimaryEnvironmentId } from "~/state/environments";
import { useEnvironmentScope } from "~/state/session";
import { SettingsGroup } from "../settings/SettingsGroup";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "../ui/collapsible";
import { SidebarInset } from "../ui/sidebar";
import { Switch } from "../ui/switch";
import { toastManager } from "../ui/toast";
import { WorkspaceBreadcrumb, WorkspaceBreadcrumbItem } from "../WorkspaceBreadcrumb";
import { WorkspacePageContainer } from "../WorkspacePageContainer";
import { WorkspacePageHeader } from "../WorkspacePageHeader";
import { EXECUTOR_DOWNLOAD_URL, executorDraft, isExecutorServer } from "./executorServer";
import { McpServerDialog, type McpServerDialogRequest } from "./McpServerDialog";
import { configFromDraft, draftFromConfig, emptyVariableDraft } from "./mcpServerForm.logic";

function Monogram({ label }: { readonly label: string }) {
  return (
    <span
      aria-hidden
      className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border/60 bg-muted/40 text-sm font-semibold text-foreground uppercase"
    >
      {label.slice(0, 1)}
    </span>
  );
}

export function MarketPage() {
  const gt = useGT();
  const m = useMessages();
  const servers = usePrimarySettings((settings) => settings.mcpServers);
  const updateSettings = useUpdatePrimarySettings();
  const primarySettingsAvailable = usePrimarySettingsAvailable();
  const canManage = useEnvironmentScope(usePrimaryEnvironmentId(), AuthProvidersManageScope);
  const editable = primarySettingsAvailable && canManage;
  const [dialog, setDialog] = useState<{
    readonly open: boolean;
    readonly seq: number;
    readonly request: McpServerDialogRequest | null;
  }>({ open: false, seq: 0, request: null });

  const names = new Set(Object.keys(servers));
  const connected = Object.entries(servers).toSorted(([a], [b]) => a.localeCompare(b));
  const executorName =
    "executor" in servers
      ? "executor"
      : (connected.find(([, config]) => isExecutorServer(config))?.[0] ?? null);

  const openDialog = (request: McpServerDialogRequest) =>
    setDialog((current) => ({ open: true, seq: current.seq + 1, request }));
  const closeDialog = () => setDialog((current) => ({ ...current, open: false }));

  const save = (
    patch: Record<string, McpServerConfig | null>,
    savedTitle: string,
    onSaved?: () => void,
  ) =>
    updateSettings(
      { mcpServers: patch },
      {
        onSaved: () => {
          onSaved?.();
          toastManager.add({
            type: "success",
            title: savedTitle,
            description: gt`Agents get the change in their next session.`,
          });
        },
      },
    );

  const editServer = (name: string, config: McpServerConfig) =>
    openDialog({
      title: gt`Edit ${{ name }}`,
      draft: draftFromConfig(name, config),
      original: { name, config },
    });

  const connectExecutor = (via: "app" | "cli") => {
    const existing = executorName === null ? undefined : servers[executorName];
    if (executorName !== null && existing) {
      editServer(executorName, existing);
      return;
    }
    const config = configFromDraft(executorDraft(via), null);
    if (config)
      save(
        { executor: config },
        via === "app"
          ? gt`Executor connected. Sign in when an agent first uses it.`
          : gt`Executor connected`,
      );
  };

  const editing = dialog.request?.original ?? null;

  return (
    <SidebarInset
      {...workspaceAreaProps("market", 1)}
      className="h-dvh min-h-0 overflow-hidden overscroll-y-none"
    >
      <div className="flex min-h-0 flex-1 flex-col bg-background">
        <WorkspacePageHeader electron={isElectron} className="relative bg-background">
          <WorkspaceBreadcrumb ariaLabel={gt`Market breadcrumb`}>
            <WorkspaceBreadcrumbItem current>
              <h1 className="truncate">
                <T context="page title, catalog of MCP servers">Market</T>
              </h1>
            </WorkspaceBreadcrumbItem>
          </WorkspaceBreadcrumb>
        </WorkspacePageHeader>
        <div className="topbar-scroll-fade scrollbar-gutter-both min-h-0 flex-1 overflow-y-auto">
          <WorkspacePageContainer width="wide">
            <p className="text-sm text-muted-foreground">
              <T>
                Connect your agents to data sources and tools over MCP. Servers you connect here
                join every agent session on this environment.
              </T>
            </p>
            {!editable ? (
              <div className="flex items-start gap-2 rounded-lg border border-border/60 bg-muted/20 px-3 py-2 text-xs text-muted-foreground">
                <InfoIcon className="mt-0.5 size-3.5 shrink-0 text-warning" />
                <p>
                  {primarySettingsAvailable
                    ? gt`This connection can't manage MCP servers on this environment.`
                    : m(PRIMARY_SETTINGS_UNAVAILABLE_MESSAGE)}
                </p>
              </div>
            ) : null}

            <section className="flex gap-3 rounded-xl border border-border/60 bg-card/40 p-4 shadow-xs/5">
              {/* oxlint-disable-next-line t3code/no-untranslated-copy -- a product name */}
              <Monogram label="Executor" />
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    {/* oxlint-disable-next-line t3code/no-untranslated-copy -- a product name */}
                    <h2 className="text-base font-semibold">Executor</h2>
                    <p className="text-sm text-muted-foreground">
                      <T>
                        One server for all your integrations: Gmail, GitHub, Linear, any MCP server,
                        OpenAPI or GraphQL API. Add them in Executor once, and every agent here can
                        use them.
                      </T>
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant={executorName === null ? "default" : "outline"}
                    disabled={!editable}
                    onClick={() => connectExecutor("app")}
                  >
                    {executorName === null ? <T>Connect</T> : <T>Manage</T>}
                  </Button>
                </div>
                <ol className="list-decimal space-y-0.5 ps-4 text-xs text-muted-foreground">
                  <li>
                    <T>
                      Install the Executor app on the computer this environment runs on, and choose
                      Run locally.
                    </T>
                  </li>
                  <li>
                    <T>Add your integrations in the app, and choose which tools agents may call.</T>
                  </li>
                  <li>
                    <T>
                      Connect it here. The first time an agent uses it, sign in to approve it. Keep
                      the app running while agents work.
                    </T>
                  </li>
                </ol>
                <Button
                  size="xs"
                  variant="outline"
                  className="self-start"
                  onClick={() => void ensureLocalApi().shell.openExternal(EXECUTOR_DOWNLOAD_URL)}
                >
                  <DownloadIcon />
                  <T>Download Executor</T>
                </Button>
                <Collapsible>
                  <CollapsibleTrigger className="group flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
                    <ChevronRightIcon
                      aria-hidden
                      className="size-3.5 transition-transform group-data-panel-open:rotate-90"
                    />
                    <T>Use the terminal instead</T>
                  </CollapsibleTrigger>
                  <CollapsiblePanel>
                    <ol className="mt-1.5 list-decimal space-y-0.5 ps-4 text-xs text-muted-foreground">
                      <li>
                        <T>
                          On the computer this environment runs on, run{" "}
                          <code className="font-mono text-foreground">npm install -g executor</code>
                          , then <code className="font-mono text-foreground">executor install</code>{" "}
                          to keep it running in the background.
                        </T>
                      </li>
                      <li>
                        <T>
                          Run <code className="font-mono text-foreground">executor web</code> and
                          add your integrations on the page it opens.
                        </T>
                      </li>
                      <li>
                        <T>
                          Connect it as a command. T3 Code then runs{" "}
                          <code className="font-mono text-foreground">executor mcp</code> for each
                          agent session, with no sign-in.
                        </T>
                      </li>
                    </ol>
                    <Button
                      size="xs"
                      variant="outline"
                      className="mt-2 ms-4"
                      disabled={!editable || executorName !== null}
                      onClick={() => connectExecutor("cli")}
                    >
                      <T>Connect as a command</T>
                    </Button>
                  </CollapsiblePanel>
                </Collapsible>
              </div>
            </section>

            <section className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold">
                  <T>Connected</T>
                </h2>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!editable}
                  onClick={() =>
                    openDialog({
                      title: gt`Add a custom server`,
                      draft: {
                        name: "",
                        type: "http",
                        url: "",
                        commandLine: "",
                        variables: [emptyVariableDraft()],
                        oauthClient: null,
                      },
                      original: null,
                    })
                  }
                >
                  <PlusIcon />
                  <T>Custom server</T>
                </Button>
              </div>
              {connected.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border/60 px-4 py-6 text-center text-sm text-muted-foreground">
                  <T>No servers connected yet. Connect Executor above or add your own.</T>
                </p>
              ) : (
                <SettingsGroup>
                  {connected.map(([name, config]) => (
                    <div key={name} className="flex items-center gap-3 px-3 py-2.5 sm:px-4">
                      <Monogram label={name} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-sm font-medium">{name}</span>
                          {config.enabled ? null : (
                            <Badge variant="outline" size="sm">
                              <T context="MCP server switched off">Off</T>
                            </Badge>
                          )}
                        </div>
                        <p className="truncate font-mono text-xs text-muted-foreground">
                          {mcpServerTransportSummary(config.transport)}
                        </p>
                      </div>
                      <Button
                        size="xs"
                        variant="ghost"
                        disabled={!editable}
                        onClick={() => editServer(name, config)}
                      >
                        <T context="verb, edit an MCP server">Edit</T>
                      </Button>
                      <Switch
                        checked={config.enabled}
                        disabled={!editable}
                        aria-label={gt`Use ${{ name }} in agent sessions`}
                        onCheckedChange={(enabled) =>
                          save(
                            { [name]: { ...config, enabled } },
                            enabled ? gt`${{ name }} turned on` : gt`${{ name }} turned off`,
                          )
                        }
                      />
                    </div>
                  ))}
                </SettingsGroup>
              )}
            </section>
          </WorkspacePageContainer>
        </div>
      </div>
      <McpServerDialog
        formKey={dialog.seq}
        open={dialog.open}
        request={dialog.request}
        takenNames={names}
        onOpenChange={(open) => {
          if (!open) closeDialog();
        }}
        onSave={(name, config) =>
          save(
            {
              ...(editing && editing.name !== name ? { [editing.name]: null } : {}),
              [name]: config,
            },
            editing ? gt`${{ name }} saved` : gt`${{ name }} connected`,
            closeDialog,
          )
        }
        onRemove={
          editing
            ? () =>
                save({ [editing.name]: null }, gt`${{ name: editing.name }} removed`, closeDialog)
            : null
        }
      />
    </SidebarInset>
  );
}
