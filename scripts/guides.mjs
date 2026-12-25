// The homepage sessions of the User guide and Developers profiles. Each one answers a question
// and lists the sections of the guide it comes from. Docs and developer pages stay the full text.
import { escapeHtml } from "./markdown.mjs";
import { icon } from "./site.mjs";

const folders = [
  { name: "Developer guide", profiles: "developers", sessions: [
    { id: "dev-setup", name: "Development setup", route: "developers/development.html", question: "How do I build Moguri from source?", words: "source build compile clone node npm toolchain checkout",
      answer: "<p>Use Node.js 26. The SDK, service and terminal client come from npm packages, so a checkout only builds what's in it.</p><pre><code>npm ci\nnpm run build\nnpm run desktop</code></pre><p>Point <code>MOGURI_STATE_DIR</code> at a private folder, so development never touches your own sessions.</p>" },
    { id: "dev-contributing", name: "Contributing", route: "developers/contributing.html", question: "How do I get a change merged?", words: "contribute contributing contributor pull request patch commit merged issue report bug",
      answer: "<ol><li>Create a branch from <code>main</code> and keep it to one problem.</li><li>Add a test that fails without your change.</li><li>Update the docs in the same change.</li><li>Run the checks, then open a pull request that lists their results.</li></ol><p>A maintainer reviews every pull request.</p>" },
    { id: "dev-architecture", name: "Architecture", route: "developers/architecture.html", question: "How do the parts fit together?", words: "architecture overview design service worker workers parts components internals",
      answer: "<p>One local service stores everything and is the only writer. The desktop app, the TUI, the CLI and your own code reach it through the same SDK. Workers run the agents.</p>" },
    { id: "dev-sdk", name: "SDK quickstart", route: "developers/sdk.html", question: "How do I build on the SDK?", words: "sdk library import package typescript client npmjs embed",
      answer: "<p>Install it from npm. No account or token is needed.</p><pre><code>npm install --save-exact @moguri-dev/sdk@{{PACKAGE:@moguri-dev/sdk}}</code></pre><p>It's what the desktop app, the CLI and the TUI use. Your client gets the same approvals and limits they do.</p>" },
    { id: "dev-reference", name: "SDK and CLI reference", route: "developers/sdk-reference.html", question: "Where is every SDK entry point listed?", words: "reference entrypoint entrypoints api commands queries events",
      answer: "<p>In the reference. It covers typed commands, queries, ordered events, revisions and cancellation, for the SDK and the CLI.</p>" },
    { id: "dev-design", name: "Client design", route: "developers/design.html", question: "What are the design rules?", words: "design rules visual interface style ui",
      answer: "<p>Readable task state, stable controls and native interaction come before decoration. Every icon button has a name that matches its tooltip, and color is never the only signal.</p>" },
    { id: "dev-releasing", name: "Releasing", route: "developers/releasing.html", question: "How does a release ship?", words: "releasing ship publish publishing tag workflow pipeline",
      answer: "<p>Every merge to <code>main</code> ships one from GitHub-hosted runners, except merges that only change Markdown. Nothing is published unless the end-to-end tests pass on the release commit.</p>" },
    { id: "dev-security", name: "Security", route: "developers/security.html", question: "How do I report a vulnerability?", words: "security vulnerability vulnerabilities disclosure exploit cve",
      answer: "<p>Privately, by email, never in a public issue. The policy has the address and what to include. You get a reply within 7 days, and disclosure is coordinated over 90 days.</p>" },
  ] },
  { name: "User guide", profiles: "user developers", sessions: [
    { id: "guide-installation", name: "Installation", route: "docs/installation.html", question: "How do I install, upgrade or remove Moguri?", words: "installation upgrade update remove uninstall homebrew brew linux windows mac",
      answer: "<p>On a Mac or Linux, one Homebrew command installs it:</p><pre><code>brew install --cask mbianchidev/tap/moguri</code></pre><p>Linux also has a <code>.deb</code> and an AppImage, and Windows has an installer. All of them are on the <a href=\"download/\">download page</a>.</p>" },
    { id: "guide-start", name: "Getting started", route: "docs/getting-started.html", question: "What do I do after installing?", words: "getting started after requirements account connect",
      answer: "<p>Connect a model, open a project and send one small task. The desktop app, the TUI, the CLI and the SDK all use the same local service, so start in whichever you like.</p>" },
    { id: "guide-sessions", name: "Projects and sessions", route: "docs/sessions.html", question: "How do projects, sessions and profiles work?", words: "projects sessions profile profiles worktrees queue draft drafts attach",
      answer: "<ul><li>A <strong>project</strong> is a repository or a folder.</li><li>A <strong>session</strong> keeps its conversation, controls, draft and queue.</li><li>A <strong>worktree</strong> gives a session its own Git checkout.</li><li>A <strong>profile</strong> keeps accounts and private data apart.</li></ul>" },
    { id: "guide-models", name: "Models and budgets", route: "docs/models.html", question: "How do I choose a model and set a budget?", words: "budgets budget limit limits tokens context window thinking compact compaction",
      answer: "<p>Sign in to a provider or add your own model server, then pick a model in the chat box. Set a token or dollar limit from the budget icon next to it. A limit for the whole profile still wins.</p>" },
    { id: "guide-permissions", name: "Permissions and execution", route: "docs/execution.html", question: "Who decides what an agent may do?", words: "permission permissions approvals allow deny ssh remote containment readonly",
      answer: "<p>You do. <strong>Env</strong> decides where work runs and <strong>Autonomy</strong> decides what waits for you. Read-only mode, hard denials and budgets apply whatever you pick.</p>" },
    { id: "guide-tools", name: "Tools and integrations", route: "docs/tools.html", question: "Which tools can an agent use?", words: "tools tool kanban memory hooks marketplace browser cache",
      answer: "<p>Files, search, Git and the shell, plus GitHub, Linear, MCP servers and a separate browser that never uses your cookies. Finding a tool doesn't give an agent permission to use it.</p>" },
    { id: "guide-cli", name: "CLI and shortcuts", route: "docs/cli.html", question: "What are the commands and shortcuts?", words: "command commands shortcut shortcuts keyboard slash keys options",
      answer: "<pre><code>moguri              # terminal UI\nmoguri desktop      # desktop app\nmoguri status       # is the service running?\nmoguri --help       # everything else</code></pre>" },
    { id: "guide-troubleshooting", name: "Troubleshooting", route: "docs/troubleshooting.html", question: "Something broke. Where do I look?", words: "troubleshooting error errors broke broken fails failed failure crash stuck problem",
      answer: "<p>Start with the exact error, then check the profile and Env it happened in. The service writes to <code>service.log</code> in its data folder. Don't delete that folder to clear an error, because it holds your sessions.</p>" },
  ] },
];

// The homepage doesn't name other coding agents. Their sections are still in the full page.
const otherAgents = /\b(?:Claude|Codex|Copilot|Cursor|Gemini|Antigravity|Windsurf|Aider|OpenCode)\b/i;

export const guideFolders = () => folders.map(({ name, profiles, sessions }) =>
  `<details open data-profiles="${profiles}"><summary>${icon("folder")}${name}</summary><ul>${sessions.map((session) =>
    `<li><a href="#${session.id}" data-open-session="${session.id}"><span class="dot" aria-hidden="true"></span><span><span class="session-name">${session.name}</span><small>Active</small></span></a></li>`).join("")}</ul></details>`).join("\n        ");

export const guideTurns = (pages, packages) => folders.flatMap(({ sessions }) => sessions).map(({ id, route, question, words, answer }) => {
  const page = pages.find((entry) => entry.route === route);
  if (!page) throw new Error(`The homepage session "${id}" needs the page ${route}.`);
  const path = route.replace(/\.html$/, "");
  const sections = page.headings.filter((heading) => !otherAgents.test(heading.html)).map((heading) => `<li><a href="${path}#${heading.id}">${heading.html.replace(/<\/?a\b[^>]*>/g, "")}</a></li>`).join("");
  const text = answer.replace(/\{\{PACKAGE:([^}]+)\}\}/g, (marker, name) => packages(name));
  return `<section class="turn" id="${id}" data-session="${id}" aria-labelledby="${id}-title" tabindex="-1" data-words="${words}">
            <div class="ask"><p class="speaker">You</p><h2 id="${id}-title">${escapeHtml(question)}</h2></div>
            <ul class="activity" aria-label="Pages this answer comes from"><li><a href="${path}">${icon("file")}<span>Read file</span> <span class="path">${path}</span></a></li></ul>
            <div class="answer">
              <p class="speaker">Moguri</p>
              ${text}
              <h3>In this guide</h3>
              <ul class="guide-sections">${sections}</ul>
              <div class="answer-actions"><a class="button" href="${path}">Open the full page</a></div>
            </div>
          </section>`;
}).join("\n          ");
