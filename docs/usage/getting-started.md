# Getting started

Moguri has a desktop app, an OpenTUI terminal client, a CLI, and an importable SDK. They connect to the same local service, which stores sessions and handles approvals.

This guide starts after installation. To install Moguri, follow [Installation](../../vendor/moguri/docs/installation.md). On a Mac, open the release DMG or run `brew install --cask mbianchidev/tap/moguri`; on Linux, install the `.deb`, run the AppImage or use the same Homebrew command; on Windows, run the installer. The [download page](../../download/index.html) links every file of the current release. The phone client is an alpha (see [Phone](../../vendor/moguri/docs/settings/phone.md)), and IDE tools are not available.

## Requirements

| What you want to use | Requirements |
| --- | --- |
| Desktop app, TUI, and CLI | A Mac with Apple silicon, Linux on x64 or arm64, or Windows 11 or Windows Server 2025 on x64, and a Moguri release. Linux needs an unlocked keyring; Windows needs [Git for Windows](https://gitforwindows.org) for Local sessions. Both need ripgrep (`rg`) for searching. There are no Intel Mac builds. |
| GitHub Copilot models | A Copilot-entitled account, permission under its account policies, and network access. |
| Other hosted providers | An OpenRouter key or sign-in, an Anthropic API key, an OpenAI API key, or a ChatGPT account. See [Providers](../../vendor/moguri/docs/settings/providers.md). |
| Your own model server | An explicitly configured OpenAI-compatible endpoint and accurate model capability declarations. See [Local models](../../vendor/moguri/docs/settings/local-models.md). |
| Git and GitHub workflows | Git and, for authenticated GitHub operations, the GitHub CLI installed and signed in by you. |
| Remote execution | A host you control with the matching Moguri build, an independently verified host key, and an explicit workspace mapping. See [Remote SSH](../../vendor/moguri/docs/settings/remote-ssh.md). |
| Sandbox | Apple-silicon macOS and the separately reviewed SendBox setup, which installs its own pinned runtime. See [Sandbox](../../vendor/moguri/docs/settings/sandbox.md). |

Installing the app does not select a model, sign you in, download model weights, or grant tools permission.

To build from source instead, see [Development setup](../../vendor/moguri/docs/development.md). The source is public, and building it needs a GitHub token with `read:packages` for the SDK and TUI packages.

## Install the terminal command

The app includes the CLI, TUI, and pinned Node runtime. Whether `moguri` already works in your terminal depends on how you installed it:

| Installed with | The `moguri` command |
| --- | --- |
| Homebrew on a Mac or Linux | Ready. For the TUI and CLI without the app, use `brew install mbianchidev/tap/moguri-tui` instead; install only one of the two. |
| `.deb` on Linux | Ready. |
| DMG on a Mac | Follow the steps below. |
| Installer on Windows | Use the same button in Settings, then open a new terminal. Moguri adds the command to your PATH; see [Windows](../../vendor/moguri/docs/installation.md#windows). |
| AppImage on Linux | No command is installed. Run it as `./Moguri-VERSION-linux-ARCH.AppImage moguri`. |

On a Mac with the DMG install:

1. Open the installed app.
2. Choose **Settings / General / Command line / Install moguri command**.
3. Review the destination, then install the managed launcher.
4. Add `~/.local/bin` to the PATH used by your own shell.

For the current shell:

```sh
export PATH="$HOME/.local/bin:$PATH"
command -v moguri
moguri --help
```

Use your shell's normal configuration process to make the PATH change persistent. The app does not edit shell startup files.

The installer refuses existing files, symlinks, and unsafe parent directories. Inspect a collision instead of overwriting it. Moving the app changes the launcher's target. Remove the unchanged managed command through the actual app, then install it again from the new location.

## Connect GitHub Copilot

In the desktop app, choose **Sign in** under **Settings / Models / Providers / GitHub Copilot**. In the TUI, press Ctrl+L or run `/connect`.

Open the displayed GitHub authorization URL yourself and enter the one-time code. The flow can enable eligible account model policies, which Moguri discloses before authorization. It does not use credentials from another editor, `gh`, or the Copilot CLI.

Credentials stay in the OS keychain for the selected profile. A missing keychain is an error, not a plaintext fallback. New profiles start disconnected.

After authorization, select a model explicitly. Login alone does not choose one. Available models depend on the account and provider adapter. Moguri is not an official GitHub client partnership.

For local or hosted OpenAI-compatible endpoints, follow [model setup](models.md#connect-an-openai-compatible-server).

## Start your first project session

1. Use **New** to open an existing repository or choose **Clone repository** and a new destination.
2. Review the repository and folder. Moguri does not overwrite an existing destination.
3. Start a session in that project.
4. Choose an available model.
5. Leave Env as Local and Autonomy as Manual unless you want a different reviewed setup.
6. Write a specific request and use Send.

From a working CLI installation:

```sh
moguri project add /absolute/path/demo-app
moguri status
moguri session create --project PROJECT_ID
```

`PROJECT_ID` is the ID shown by `moguri status`. Uppercase IDs, digests, revisions, and file paths in these docs are values you must replace with the actual values returned by your build.

To open the TUI on a local project:

```sh
moguri --project /absolute/path/demo-app
```

New factory sessions use Local execution, no selected model, Manual autonomy, and an Unlimited budget. Saved global, profile, or project settings can change those values.

## Start without a project

Choose a project-free chat, or run:

```sh
moguri session create
```

A Local project-free chat captures its Home boundary for approved tools. It does not create a repository or adopt a previous project's workspace. Remote project-free chats have no project filesystem root.

When you mention a repository of one of your projects in a project-free chat, as a web address or as `owner/repository#12`, the chat moves to that project before the prompt runs. If more than one project matches, it stays where it is.

**Ask Moguri** starts a project-free chat about Moguri itself. It works in a private copy of the documentation and code bundled with the app and runs with any model or agent harness. Use it to ask how a feature works or where a setting lives. `/meta` opens the settings chat instead, where every proposed configuration change waits for your review.

Do not assume project-free means tool-free. Check [permissions and execution](execution.md), and use read-only mode when you want an answer without writes or execution.

## Understand the first tool request

Manual and Guided factory policy allows covered native file reads, searches, data queries, and edits without a permission card. Stricter ask or deny rules still apply.

Shell commands and external MCP calls need approval or a remembered grant in Manual and Guided. Read the exact command or tool arguments before approving. A tool named "read" is not automatically safe.

Selecting a model does not grant permissions. Choosing SSH does not provide sandbox containment. Switching profiles does not bypass global restrictions.

Continue with [projects and sessions](sessions.md), [models and budgets](models.md), or the [CLI reference](cli.md).
