// The single list of published pages, synced Moguri documents and screenshots.
// Builds, tests, the sitemap and the sync script all read this file.

export const origin = "https://moguri.synctune.it";

// HTML page templates with {{MARKERS}}. Everything else under docs/ and developers/ is Markdown.
export const templatePages = ["index.html", "download/index.html", "docs/index.html", "developers/index.html", "privacy.html", "404.html"];

export const moguri = {
  repository: "moguri-dev/moguri",
  // Repositories that return 404 to the public. Links into them render as plain text.
  privateRepositories: ["mbianchidev/sql", "mbianchidev/flAI-on-the-wall", "mbianchidev/vslocal"],
  // Repositories that changed owner (D75, D80). GitHub redirects their pages, but not their issues,
  // which return 404 to visitors, so links into them are rewritten to the new owner.
  movedRepositories: { "mbianchidev/moguri": "moguri-dev/moguri", "mbianchidev/sendbox": "sendbox-dev/sendbox" },
};

// GitHub owner and repository names are case-insensitive.
export const isPrivateRepository = (name) => moguri.privateRepositories.some((entry) => entry.toLowerCase() === name.toLowerCase());
export const movedRepository = (name) => Object.entries(moguri.movedRepositories).find(([from]) => from.toLowerCase() === name.toLowerCase())?.[1] ?? null;

// Site-written task guides in docs/usage/. They link to the synced reference for full detail.
export const guidePages = [
  { slug: "getting-started", section: "user", group: "Start", title: "Getting started", description: "Connect a model, start a first project session and understand the first tool request." },
  { slug: "sessions", section: "user", group: "Guides", title: "Projects and sessions", description: "Manage repositories, worktrees, profiles, prompts, attachments and saved work." },
  { slug: "models", section: "user", group: "Guides", title: "Models and budgets", description: "Configure providers, local models, context windows, Kupo and usage limits." },
  { slug: "execution", section: "user", group: "Guides", title: "Permissions and execution", description: "Review tool access and configure Local, Remote SSH and Sandbox execution." },
  { slug: "tools", section: "user", group: "Guides", title: "Tools and integrations", description: "Use GitHub, Linear, MCP, memory, skills, dictation and dependency caching." },
  { slug: "cli", section: "user", group: "Guides", title: "CLI and shortcuts", description: "Look up command syntax, global options, slash commands and keyboard controls." },
  { slug: "troubleshooting", section: "user", group: "Guides", title: "Troubleshooting", description: "Diagnose startup, authentication, model, workspace and interrupted-work errors." },
  { slug: "sdk", section: "developers", group: "Architecture and API", title: "SDK quickstart", description: "Install the SDK, connect a client, select a profile and handle jobs and errors." },
].map((page) => ({
  ...page,
  source: `docs/usage/${page.slug}.md`,
  route: page.section === "user" ? `docs/${page.slug}.html` : `developers/${page.slug}.html`,
}));

const settingsGroups = [
  ["General", ["general", "ask-moguri", "experimental", "one-chat", "repositories", "project"]],
  ["Models", ["providers", "local-models", "kupo-routing", "decision-providers"]],
  ["Integrations", ["github-workflows", "linear-workflows", "mcp-gateway", "other-computers", "phone", "sql-not-so-lite", "stainless", "plugins"]],
  ["Execution and permissions", ["guardrails", "sandbox", "remote-ssh", "subagents", "scripts", "lifecycle-hooks", "dependency-cache"]],
  ["Sessions", ["startup-defaults", "confirmations", "retention", "context-compaction", "budgets", "artifacts", "candidates"]],
  ["Instructions", ["user-guidance", "system-prompt", "skills", "knowledge-tiers", "repository-memory"]],
  ["Interface", ["appearance", "keyboard-shortcuts", "voice-dictation", "notifications"]],
];

const vision = "This is the product vision, not a list of what works today. Check implemented capabilities before relying on any item here.";
const specification = "This is the target specification. It includes requirements that are not implemented yet; implemented capabilities lists what the current beta does.";

// Moguri's canonical documents, synced unchanged into vendor/moguri/ by scripts/sync-moguri.mjs.
export const canonicalPages = [
  { upstream: "docs/installation.md", route: "docs/installation.html", section: "user", group: "Start", title: "Installation", description: "Install on macOS, Linux or Windows, verify, first launch, upgrade, data location and removal." },
  { upstream: "docs/settings/README.md", route: "docs/settings/index.html", section: "user", group: "Reference", title: "Settings reference", description: "What each desktop Settings page does, its defaults and its safeguards." },
  { upstream: "docs/features.md", route: "docs/features.html", section: "user", group: "Reference", title: "Implemented capabilities", description: "What the current Moguri beta implements, by protocol checkpoint." },
  { upstream: "docs/remaining-milestone-gaps.md", route: "docs/roadmap.html", section: "user", group: "Reference", title: "Roadmap and acceptance", description: "First-milestone acceptance, what is not available yet and the ordered roadmap." },
  { upstream: "docs/vision.md", route: "docs/vision.html", section: "user", group: "Reference", title: "Product vision", description: "The broader feature inventory. Most of it is not implemented.", notice: vision },
  ...settingsGroups.flatMap(([group, slugs]) => slugs.map((slug) => ({
    upstream: `docs/settings/${slug}.md`,
    route: `docs/settings/${slug}.html`,
    section: "user",
    group: "Settings",
    settingsGroup: group,
    description: "Settings reference: behavior, defaults and safeguards for this page of desktop Settings.",
  }))),
  { upstream: "docs/development.md", route: "developers/development.html", section: "developers", group: "Start", title: "Development setup", description: "Toolchain, setup, code layout, checks, CI and packaging for Moguri contributors." },
  { upstream: "CONTRIBUTING.md", route: "developers/contributing.html", section: "developers", group: "Start", title: "Contributing", description: "How to report issues, propose changes and get a pull request merged." },
  { upstream: "docs/architecture/overview.md", route: "developers/architecture.html", section: "developers", group: "Architecture and API", title: "Architecture overview", description: "How the local service, workers, SDK and clients fit together." },
  { upstream: "docs/sdk.md", route: "developers/sdk-reference.html", section: "developers", group: "Architecture and API", title: "SDK and CLI reference", description: "The importable SDK, its entrypoints and the moguri CLI." },
  { upstream: "docs/implementation.md", route: "developers/specification.html", section: "developers", group: "Architecture and API", title: "Implementation specification", description: "The canonical product and delivery specification.", notice: specification },
  { upstream: "docs/design.md", route: "developers/design.html", section: "developers", group: "Architecture and API", title: "Client design", description: "Client design rules, Settings structure and the visual system." },
  { upstream: "docs/releasing.md", route: "developers/releasing.html", section: "developers", group: "Project", title: "Releasing", description: "The release script, the tag-triggered workflow, recovery and the Homebrew packages." },
  { upstream: "docs/third-party.md", route: "developers/third-party.html", section: "developers", group: "Project", title: "Third-party components", description: "Reused libraries, their licenses and how release artifacts carry notices." },
  { upstream: "SECURITY.md", route: "developers/security.html", section: "developers", group: "Project", title: "Security policy", description: "Supported versions and how to report a vulnerability privately." },
  { upstream: "CODE_OF_CONDUCT.md", route: "developers/code-of-conduct.html", section: "developers", group: "Project", title: "Code of Conduct", description: "The Contributor Covenant 3.0 Code of Conduct for Moguri project spaces." },
  { upstream: "ACCESSIBILITY.md", route: "developers/accessibility.html", section: "developers", group: "Project", title: "Accessibility", description: "Accessibility standards, checks and known limitations for Moguri's clients." },
  { upstream: "LICENSE.md", route: "developers/license.html", section: "developers", group: "Project", title: "MIT License", description: "Moguri is licensed under the MIT License." },
].map((page) => ({ ...page, source: `vendor/moguri/${page.upstream}` }));

export const settingsMenu = settingsGroups;

// Real captures from Moguri's tests/e2e/website-captures.spec.ts (one invented project).
export const screenshots = [
  {
    name: "approval",
    capture: "approval.png",
    narrow: "approval-narrow.png",
    title: "A command waiting for approval",
    alt: "Moguri's desktop app with a session called Fix tide times after clock change. The agent has searched, read and edited src/tides.ts and now asks to run npm test. The card says the command runs on your Mac without sandbox isolation and offers Deny and Approve this action. A panel on the right lists the session's Env, Model, Autonomy and Budget.",
  },
  {
    name: "conversation",
    capture: "conversation.png",
    title: "The finished session",
    alt: "The same session in the desktop app after the command was allowed. The reply explains that stations stored a fixed offset from UTC, shows the one-line fix and suggests adding a July test. The Insights panel lists five model calls and their token use.",
  },
  {
    name: "terminal",
    capture: "terminal.png",
    title: "The same approval in the terminal",
    alt: "Moguri's terminal UI showing the same session. The steps so far are listed above a yellow box that says Approval required, run_command, npm test, unsandboxed Local, with the keys to approve or deny. Env, model, autonomy and budget are on the bottom line.",
  },
  {
    name: "phone",
    capture: "phone-approval.png",
    title: "The same approval on a phone",
    alt: "Moguri's phone client showing the same session. A card asks Allow run_command, with the command npm test, and has Allow once and Deny buttons. A note says a lasting permission rule can only be saved on your computer.",
  },
  {
    name: "autonomy",
    capture: "autonomy.png",
    title: "Autonomy levels",
    alt: "The composer's Autonomy menu in Moguri with Manual selected, plus Guided, Autonomous and a disabled Autopilot option. A note says Autonomous and Autopilot are unattended, and hard deny rules, read-only mode, environment policy and budgets still apply.",
  },
  {
    name: "code-change",
    capture: "light.png",
    title: "Code change panel, light theme",
    alt: "The desktop app in its light theme with the Code change panel open beside the conversation. It shows the session's own branch, one modified file and a diff that replaces a fixed UTC offset with the station's time zone, three lines added and six removed.",
  },
  {
    name: "waiting",
    capture: "waiting.png",
    title: "Waits and automations",
    alt: "Moguri's Automations page. Under Waiting, a session waits for a workflow run with one of two jobs finished, and for a timer due in two hours. Each can be cancelled. Below them is the Recurring automations section with a New automation button.",
  },
  {
    name: "markup",
    capture: "markup.png",
    title: "Image markup",
    alt: "An attached screenshot of a tide timetable open in Moguri's image viewer. A black pen circle marks the wrong high tide time, 05:40. Pen, arrow, color and undo tools sit at the bottom left, with Cancel and Save on the right.",
  },
  {
    name: "group-overview",
    capture: "group-overview.png",
    title: "Session group overview",
    alt: "The overview of a session group called Release 2.4 with four chats. Each row shows its status, running time, tokens and estimated cost, with totals at the bottom and buttons to close the overview or stop the group.",
  },
  {
    name: "live",
    capture: "live.png",
    title: "Live timeline",
    alt: "The Live page of Moguri's Dashboard. It lists four recent sessions and draws one of them as a timeline with rows for prompts, answers and commands, with filters that count each kind of event.",
  },
];

// The PNG files of one screenshot (wide, then narrow) and the capture each comes from.
export const screenshotFiles = (shot) => [[shot.capture, ""], [shot.narrow, "-narrow"]]
  .filter(([capture]) => capture)
  .map(([capture, suffix]) => ({ capture, suffix, png: `assets/screenshots/moguri-${shot.name}${suffix}.png` }));

export const releaseAssets = (version) => [
  { system: "macOS", file: `Moguri-${version}-macos-arm64.dmg`, purpose: "The disk image you install from." },
  { system: "macOS", file: "SHA256SUMS", purpose: "Checksums of the macOS files." },
  { system: "macOS", file: `Moguri-${version}-macos-arm64.zip`, purpose: "The archive the in-app updater downloads and verifies." },
  { system: "macOS", file: `Moguri-${version}-macos-arm64.manifest.json`, purpose: "The updater's integrity manifest for the ZIP." },
  { system: "macOS", file: `Moguri-${version}-provenance.json`, purpose: "The exact source commit and each macOS file's SHA-256." },
  ...["x64", "arm64"].flatMap((arch) => [
    { system: `Linux ${arch}`, file: `Moguri-${version}-linux-${arch}.deb`, purpose: "The package for Debian and Ubuntu." },
    { system: `Linux ${arch}`, file: `Moguri-${version}-linux-${arch}.AppImage`, purpose: "The AppImage for other distributions." },
    { system: `Linux ${arch}`, file: `Moguri-${version}-linux-${arch}.SHA256SUMS`, purpose: "Checksums of the two packages." },
    { system: `Linux ${arch}`, file: `Moguri-${version}-linux-${arch}.manifest.json`, purpose: "The updater's integrity manifest for the two packages." },
    { system: `Linux ${arch}`, file: `Moguri-${version}-linux-${arch}.sigstore.json`, purpose: "The signed build attestation the updater checks." },
  ]),
  { system: "Windows x64", file: `Moguri-${version}-windows-x64.exe`, purpose: "The installer." },
  { system: "Windows x64", file: `Moguri-${version}-windows-x64.SHA256SUMS`, purpose: "The installer's checksum." },
  { system: "Windows x64", file: `Moguri-${version}-windows-x64.sigstore.json`, purpose: "The installer's signed build attestation." },
];
