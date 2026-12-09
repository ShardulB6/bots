# Bots

> [!NOTE]
> **Unofficial fork.** This repository is an unofficial fork based on the MIT-licensed [T3 Code](https://github.com/pingdotgg/t3code) source code. It is not affiliated with, endorsed by, or maintained by T3 Tools, Inc.

A bot-centric control plane for local coding agents. Organize your work around persistent bots and group chats instead of an ephemeral thread inbox, while driving the coding agents already installed and signed in on your machine.

Works with Claude Code, Codex, Cursor, OpenCode, Grok Build, Antigravity, Kiro, Pi, Muse Code, fx, and any [ACP](./docs/user/providers-acp.md) agent across web, desktop, and mobile clients.

## What's different in this fork

- **Bot-centered sidebar.** Replaces inbox settle and snooze controls and shelves with a list of bots on web and mobile. Each bot has a name, a role prompt, and an optional pinned model, and keeps one ongoing chat—starting a new chat with a bot archives its previous one.
- **Assignments, per-project bots, and folders.** Projects appear as **assignments**. Bots and group chats can live unfiled, directly inside an assignment, or inside folders under an assignment, and their chats run in that assignment's workspace. Add bots, group chats, or folders from an assignment or folder heading, or move them in **Settings → Bots**.
- **Group chats.** Combine bots from an assignment into a group chat with a shared purpose. The first member leads the chat, delegates parts to other members, and reports back.
- **Persistent bot notes.** Each bot can read and update Markdown notes that persist across chats (stored under `<stateDir>/bot-memory/`) using the `t3_bot_notes` MCP tool. You can also read and edit a bot's notes in **Settings → Bots**.
- **Bot-to-bot messaging.** Bots know about other bots in the environment and can message another bot or group chat by name with `t3_bot_message` (starting its chat if it does not have one yet) and reply back with `t3_thread_send`.

## Core features

- **Your own subscriptions.** Drives the agent CLIs you are already signed in to without reselling tokens.
- **Multi-provider.** Switch providers or models per bot or mid-thread, and mix agents in group chats.
- **Web, desktop, and mobile clients.** One server syncs threads and bots across clients, with remote access over your local network or Tailscale.
- **Built-in Git workflow.** Run threads in isolated worktrees, inspect diffs, and commit, push, or open pull requests from the UI.

## Run from source

This fork is run and built from source.

### 1. Install Vite+

Install [Vite+](https://viteplus.dev/guide/) (`vp`), which provides the pinned Node version from `package.json`:

```bash
curl -fsSL https://vite.plus | bash
```

On Windows (PowerShell):

```powershell
irm https://vite.plus/ps1 | iex
```

### 2. Clone and start the dev server

```bash
git clone https://github.com/ShardulB6/bots.git
cd bots
vp i
vp run dev
```

Open the pairing URL printed by the dev runner to authenticate your browser.

On Windows, clone with `git clone -c core.longpaths=true https://github.com/ShardulB6/bots.git` so reference repositories check out cleanly.

### 3. Sign in to an agent

Install and sign in to at least one supported agent CLI—for example, [Claude Code](https://claude.com/product/claude-code) (`claude auth login`) or [Codex CLI](https://developers.openai.com/codex/cli) (`codex login`). See [Provider setup](./docs/user/install.md#providers) for other providers.

For local testing without calling a paid model, `vp run dev` also registers the built-in `Replay (dev)` provider.

### Other commands

| Task                         | Command                                                             |
| ---------------------------- | ------------------------------------------------------------------- |
| Web + server (dev)           | `vp run dev`                                                        |
| Electron desktop app (dev)   | `vp run dev:desktop`                                                |
| Share over Tailscale         | `vp run dev --share`                                                |
| Unsigned local desktop build | `vp run dist:desktop:dmg`, `dist:desktop:linux`, `dist:desktop:win` |
| Mobile dev client            | See [apps/mobile/README.md](./apps/mobile/README.md)                |
| Checks for changed files     | `vp run check:changed`                                              |

See the [development runbook](./docs/operations/00_development.md) for prerequisites, worktree state, and desktop build details.

## Repository layout

- `apps/server` — Node WebSocket server, event-sourced orchestration, provider adapters, bot memory, and MCP tools
- `apps/web` — React/Vite web client (also hosted by the desktop app)
- `apps/desktop` — Electron shell wrapping the web app and local server
- `apps/mobile` — React Native client for iOS and Android
- `packages/contracts` — Shared Effect/Schema wire contracts (including bot and folder schemas)
- `packages/client-runtime` — Client connection and domain state shared by web and mobile
- `packages/shared` — Shared runtime utilities

## Documentation

The `docs/` directory carries documentation from upstream covering shared architecture and features:

- [Development runbook](./docs/operations/00_development.md)
- [Architecture overview](./docs/internals/01_architecture.md)
- [Provider setup](./docs/user/install.md#providers) and [ACP agents](./docs/user/providers-acp.md)
- [Remote access](./docs/user/remote-access.md)
- [Permission modes](./docs/user/permission-modes.md)
- [Source control](./docs/user/source-control.md)
- [Connect outside agents over MCP](./docs/user/outside-agents.md)
- [All docs](./docs/README.md)

## License and attribution

The source code in this repository is licensed under the [MIT License](./LICENSE).

This project is an unofficial fork derived from [T3 Code](https://github.com/pingdotgg/t3code) by T3 Tools, Inc. The MIT license covers source code only and does not grant rights to T3 Tools, Inc.'s trademarks, logos, or branding; see [TRADEMARK.md](./TRADEMARK.md).
