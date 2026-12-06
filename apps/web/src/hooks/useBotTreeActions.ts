import { type EnvironmentBotFolder, withoutBots } from "@t3tools/client-runtime/state/bots";
import { type Bot, type EnvironmentId, isGroupBot, type ProjectId } from "@t3tools/contracts";

import { randomUUID } from "../lib/utils";
import { appAtomRegistry } from "../rpc/atomRegistry";
import { serverEnvironment } from "../state/server";
import { useAtomCommand } from "../state/use-atom-command";

/** Where a new bot goes: one of a project's folders, or the project itself. */
export interface BotPlace {
  readonly environmentId: EnvironmentId;
  readonly projectId: ProjectId;
  readonly folderId?: string;
  /** The folder's or assignment's name, for headings. */
  readonly label: string;
}

/** Folder and bot edits made from the sidebar; each replaces the environment's whole list. */
export function useBotTreeActions() {
  const updateSettings = useAtomCommand(serverEnvironment.updateSettings, {
    label: "save bots",
  });
  const setBotNotes = useAtomCommand(serverEnvironment.setBotNotes, { reportFailure: false });
  // Read at write time, so edits in quick succession build on each other.
  const current = (environmentId: EnvironmentId) => {
    const settings = appAtomRegistry.get(
      serverEnvironment.configValueAtom(environmentId),
    )?.settings;
    return { bots: settings?.bots ?? [], botFolders: settings?.botFolders ?? [] };
  };
  return {
    addFolder: (environmentId: EnvironmentId, projectId: ProjectId, name: string) =>
      updateSettings({
        environmentId,
        input: {
          patch: {
            botFolders: [
              ...current(environmentId).botFolders,
              { id: randomUUID(), projectId, name },
            ],
          },
        },
      }),
    renameFolder: (entry: EnvironmentBotFolder, name: string) =>
      updateSettings({
        environmentId: entry.environmentId,
        input: {
          patch: {
            botFolders: current(entry.environmentId).botFolders.map((folder) =>
              folder.id === entry.folder.id ? { ...folder, name } : folder,
            ),
          },
        },
      }),
    /** Deletes the folder with its bots and group chats, and the bots' notes. */
    deleteFolder: async (entry: EnvironmentBotFolder) => {
      const { environmentId } = entry;
      const { bots, botFolders } = current(environmentId);
      const removed = bots.filter((bot) => bot.folderId === entry.folder.id);
      const result = await updateSettings({
        environmentId,
        input: {
          patch: {
            botFolders: botFolders.filter((folder) => folder.id !== entry.folder.id),
            bots: withoutBots(bots, new Set(removed.map((bot) => bot.id))),
          },
        },
      });
      if (result._tag !== "Success") return result;
      for (const bot of removed) {
        if (!isGroupBot(bot)) {
          void setBotNotes({ environmentId, input: { botId: bot.id, notes: "" } });
        }
      }
      return result;
    },
    addBot: (place: BotPlace, bot: Pick<Bot, "name" | "role" | "members">) => {
      const { members, ...rest } = bot;
      return updateSettings({
        environmentId: place.environmentId,
        input: {
          patch: {
            bots: [
              ...current(place.environmentId).bots,
              {
                id: randomUUID(),
                ...rest,
                ...(place.folderId === undefined
                  ? { projectId: place.projectId }
                  : { folderId: place.folderId }),
                ...(members && members.length > 0 ? { members } : {}),
              },
            ],
          },
        },
      });
    },
  };
}
