# Website development

The site is plain HTML, CSS and JavaScript with no runtime dependencies,
analytics or cookies. Node 26 and npm are only needed to build `dist/` and run
checks. Marked is a build-time dev dependency that renders Markdown.

## Structure

| Path | What it is |
| --- | --- |
| `index.html`, `download/index.html`, `docs/index.html`, `developers/index.html`, `404.html` | Page templates with `{{MARKERS}}` for the shared header, footer, sidebar, cards and screenshots |
| `release.js` | Asks GitHub for the latest release and updates the version numbers and download links on the page |
| `session.js` | The homepage session: opening sessions, matching typed questions, the panels and the simulations |
| `docs/usage/*.md` | Task guides written for this website (Getting started, sessions, models, execution, tools, CLI, troubleshooting, SDK quickstart) |
| `docs/layout.html` | The page shell for every Markdown page |
| `vendor/moguri/` | Moguri's own documents, synced unchanged. Never edit these by hand |
| `vendor/moguri/SOURCE.json` | The source repository, commit, version and SHA-256 of every synced file and screenshot |
| `assets/screenshots/` | Real captures of the desktop app, the terminal UI and the phone client from Moguri's website-capture test, each as a PNG plus a smaller WebP copy |
| `data/releases.json` | Published desktop releases and npm packages. Download links and package versions come only from here |
| `scripts/catalogue.mjs` | The single list of pages, routes, synced documents, screenshots and private repositories |
| `scripts/build.mjs` | Builds `dist/` and fails on any broken local link or anchor |

The build publishes the user guide under `/docs/`, the developer docs under
`/developers/`, the download page under `/download/` and the landing page at `/`.
Only catalogued pages publish. Markdown sources, templates, `vendor/`, `data/`
and scripts stay out of `dist/`.

### Clean URLs

Pages keep their `.html` files, but every link uses the clean URL GitHub Pages
serves: `docs/models.html` is linked as `docs/models` and
`https://moguri.synctune.it/docs/models`, and `docs/settings/index.html` as
`docs/settings/`. This applies to template links, the header, footer and
sidebars, links rewritten from Markdown, canonical and `og:url` tags and the
sitemap. Keep relative links relative. GitHub Pages serves `/docs/models` from
`docs/models.html`, redirects `/docs` to `/docs/` and returns 404 for
`/docs/models/`. Old `.html` URLs keep working.

The build and `npm test` reject internal links that end in `.html` or
`index.html`, and links to a directory without its trailing slash (`docs`
instead of `docs/`), because Pages answers those with a redirect.

## Local setup and preview

```sh
npm ci --ignore-scripts
npm run dev
```

Open `http://127.0.0.1:4173`. The preview binds only to loopback and serves
`dist/`, not source files. It follows GitHub Pages' URL rules: `/docs/models`
serves `docs/models.html`, `/docs/` serves `docs/index.html`, `/docs`
redirects to `/docs/`, `.html` URLs still work, and anything else returns the
404 page. Stop it with Ctrl+C and rerun `npm run dev` after editing.
`node scripts/serve.mjs --port 4174` previews an existing build on another
port.

## Checks

```sh
npm test
npm run test:browser
npm run check:links
```

`npm test` checks JavaScript syntax, builds the site and runs the Node tests:
page structure and metadata, every local link and anchor (using clean URLs),
the sitemap, the beta status line (only the phone client may be called alpha), source links on synced pages, the download
page's release assets and install commands, the Markdown renderer, release and
package rendering, and the integrity of `vendor/moguri/` against `SOURCE.json`.

`npm run test:browser` starts its own loopback preview on port 4187. It checks
keyboard navigation, the homepage sessions, panels and session controls, the docs sidebars, layouts from 320px
to 2560px without overflow or overlapping controls, no-JavaScript fallbacks,
reduced motion, screenshots, HTTP errors, and axe WCAG 2.2 AA rules on every
page. It needs Playwright's headless Chromium once:

```sh
PLAYWRIGHT_SKIP_BROWSER_GC=1 npx playwright install chromium --only-shell
```

If another project shares the Playwright cache with a different version, set
`PLAYWRIGHT_BROWSERS_PATH` to a folder inside this repository instead.

`npm run check:links` builds the site, then requests every external URL. Run it
before publishing and after adding a release. It needs network access, so CI
doesn't run it.

## Sync Moguri's documents and screenshots

The user guide's reference pages and most developer pages are Moguri's own
documents from [moguri-dev/moguri](https://github.com/moguri-dev/moguri). To
update them, change them in the Moguri repository first, then sync from a clean
checkout of the commit you want to publish, normally `main` after a release.
Building Moguri installs `@moguri-dev/sdk` and `@moguri-dev/tui` from GitHub
Packages, so `~/.npmrc` needs a classic GitHub token with `read:packages`:

```sh
# In the Moguri checkout: build once, then capture the app, the terminal UI and the phone client (needs tmux).
npm ci && npm run build
MOGURI_WEBSITE_CAPTURE_DIR=/absolute/captures npx playwright test tests/e2e/website-captures.spec.ts

# In this repository:
npm run sync:moguri -- --source /absolute/moguri --captures /absolute/captures
npm test
```

The capture test runs a hidden window on macOS with one invented project and a
scripted model. Use captures made from the same
checkout you sync. The sync refuses uncommitted changes to synced files,
replaces `vendor/moguri/` and `assets/screenshots/` as a whole and records the
commit and hashes. Review the new screenshots for personal data before
committing.

To update only the documents, leave out `--captures`. The sync then keeps the
current screenshots and records them under `screenshots.commit` and
`screenshots.version` in `SOURCE.json`. Every sync writes a WebP copy of each PNG with
`cwebp` (`brew install webp`); pages serve the WebP and fall back to the PNG.

To publish another Moguri document, add it to `canonicalPages` in
`scripts/catalogue.mjs` and sync again. To add a screenshot, add it to
`screenshots` with a title and descriptive alt text and sync again.

Links in synced documents are rewritten to their published pages. A link to a
Moguri file that this site doesn't publish opens that file on GitHub at the
synced commit. A link to a repository listed in `privateRepositories` renders
as plain text with a dotted underline and a screen-reader note, because those
URLs return 404 to visitors. Remove a repository from that list when it
becomes public. Links into a repository listed in `movedRepositories` point at
its new owner, because GitHub redirects a transferred repository's pages but
answers its issue URLs with 404 for visitors. Fix dead external links that
`npm run check:links` finds in a synced document upstream, then sync again.

## Releases and download links

`data/releases.json` lists the desktop releases of `repository`, newest first,
and the npm packages released separately. When a new release is published on
GitHub, add it at the top of `releases`, or update the package's `version` and
`date`:

```json
{
  "repository": "moguri-dev/moguri",
  "releases": [
    { "version": "0.34.0", "date": "2026-12-19", "prerelease": false }
  ],
  "packages": [
    { "name": "@moguri-dev/tui", "repository": "moguri-dev/moguri-tui", "version": "0.34.0", "date": "2026-12-19", "prerelease": false }
  ]
}
```

`release.js` also asks GitHub for the latest stable release of each repository when
a page opens, so a new release shows up without a deploy. `data/releases.json` is
what visitors see if GitHub can't be reached, a file is missing or JavaScript is
off, so keep it reasonably current. Wrap a new version number with
`releaseNumber` and put its links inside `data-release-links`.

Use the date GitHub shows for the published release (UTC) and skip draft
releases. For a desktop release, also sync the docs from that release's commit
or a later `main`, then run `npm test` and `npm run check:links`. The build
refuses release links for a private repository, invalid SemVer, a wrong
prerelease flag or a missing date. Desktop asset names come from the release
contract in `scripts/catalogue.mjs` (`releaseAssets`). Templates show a
package's version with `{{PACKAGE:@moguri-dev/tui}}`, so install commands never
hard-code one.

`minorPullRequest` is the merged pull request that released the current minor
version, such as 0.37.0. The homepage's Code change panel shows it beside the
sample project's. Patch releases keep it. When a new minor version is added to
`releases`, the build fails until it describes that version's pull request.

With an empty `releases` array, the download page shows "No
public release yet" instead of download links.

## Homepage

The homepage is a Moguri session that fills the window. Each sidebar entry is a
session, and each session holds one or more questions with prepared answers.
No model runs, and nothing a visitor types leaves the page. The page doesn't
explain that it is a mock-up; the privacy page covers what happens to questions.

- A question is a `<section class="turn">` in `index.html`. `data-session` names
  its session and `data-words` lists the words that match a typed question. The
  first turn of a session opens it, so its `id` must match the sidebar link.
- The Terminal and Browser panels simulate the TUI and the phone client. They
  show one session, so an approval answered in one settles in the other. The
  phone simulation shows the planned layout: symbols for navigation and the
  prompt at the bottom. The screenshots next to it are real captures.
- The `tidewater` folder is a sample project: a session, its subsession, a
  waiting session and a mock pull request in the Code change panel. The approval
  is the one in the TUI and phone simulations. All its data is made up.
- **External sessions** holds one made-up Claude Code session. It asks a question
  (`data-question`), then for permission (`data-external`). Both are separate from
  the sample project's approval and are also in the Inbox. **Follow** puts a notice
  on the simulated phone.
- The Inbox lists `data-mail` rows. `mailWaits` in `session.js` says when each one
  waits. Reading or snoozing a row moves it. One made-up draft can be sent or
  scheduled.
- **On studio-mac** is a session on another paired computer.
- Ask Moguri proposes a theme change (`#setting-turn`) that works on the page.
- The usage limit in "Draft the release notes" must match the numbers in plan usage.
- Dashboard, Inbox, Automations, Capabilities, Artifacts, Ideas and Settings are
  `<section class="view">` elements that replace the conversation. A sidebar link
  opens one through `data-open-view`, and its `id` is its address.
- Settings lists the app's nine pages with a few options each and links to the
  full reference. Name, theme, palette and the session controls work until the
  page closes. Labels must match `docs/settings/`.
- The session list has the app's tabs: Sessions, Archived and Issues. A folder's
  `data-list` puts it in Archived or Issues. Search, status filters, order and
  saved filters work on whatever the open tab and profile show, and last until
  the page closes. A session's status comes from the text next to its name.
- The rail has the app's eight panels in the app's order. Files, Plan, Side chat,
  Work item and Code change describe the `tidewater` session and follow its approval.
- The bar at the bottom of the sidebar holds the profile menu, plan usage, Ask
  Moguri and Settings. A folder's `data-profiles` lists the profiles that show it.
  The User guide and Developers sessions are in `scripts/guides.mjs`, and their
  section lists come from the guides at build time.
- Site links such as Security and Privacy are in Settings, under About.
- Composer icons open menus. A `data-choice="control:value"` option, the radio
  buttons in the answer, Settings and Insights always show the same value. Icons
  are in `iconPaths` in `scripts/site.mjs`.
- Without JavaScript, every question and answer is visible and the simulations,
  app pages and prompt are hidden.

### Homepage copy

The homepage, the download page and their metadata don't name other coding
agents. Describe what Moguri does and link to the provider and harness lists in
the docs, which name the integrations people need to set up. The only
exceptions are the model menu, which must match `docs/settings/providers.md`,
the accounts in plan usage and the sample external session. The session
controls section must match `docs/usage/execution.md`.

## Writing guides

Each guide in `docs/usage/` has one H1 matching its catalogue title. Heading
anchors follow GitHub's rules, so the same links work on GitHub and on the site.
Link to other pages with relative Markdown paths, for example
`models.md#choose-a-model` or `../../vendor/moguri/docs/installation.md`. The
build turns them into clean URLs such as `models#choose-a-model` and fails on
links to unpublished files.

Keep implemented capabilities separate from the roadmap and the product
vision. Where a guide summarizes a setting, link to its Settings reference page
and keep the Settings path current. Use generated examples only, and never
include credentials, personal data or internal release records.

## Deployment

The Website workflow (`.github/workflows/site.yml`) runs on pull requests,
pushes to `main` and manual runs. Draft PRs run `npm test`. Ready PRs and `main`
also run the browser checks. Runs on `main` deploy the tested `dist/` artifact
to GitHub Pages. PRs never deploy, and a manual run deploys only from `main`.
Changes that touch only Markdown skip the workflow, except pushes to `main` that
change the published docs in `docs/usage/` or `vendor/`. External actions are
pinned to full commit SHAs.

GitHub Pages isn't enabled yet. Before the first deployment, a repository
admin must:

1. Set **Settings > Pages > Build and deployment > Source** to **GitHub Actions**.
2. Add a DNS `CNAME` record for `moguri.synctune.it` pointing to `moguri-dev.github.io`.
3. Enter `moguri.synctune.it` as the custom domain in **Settings > Pages**, wait
   for the DNS check, then turn on **Enforce HTTPS**.
4. Optionally verify `synctune.it` under the organization's **Settings > Pages**
   to prevent domain takeover.

Workflow-based Pages deployments ignore the `CNAME` file; it stays in `dist/`
as a record of the intended domain. The 404 page uses root-relative paths, so it
works on the custom domain at any URL depth.

## Artwork

The mascot, wordmark, icons, social card and typefaces come from Synctune's
approved Moguri branding and are copied without modification. CSS shows the
wordmark in white. The site uses the desktop app's default dark colors.
Typography: Outfit for headings, Work Sans for body text and Geist Mono for
small technical labels. Fonts are self-hosted; keep the SIL Open Font License
notices in `assets/fonts/licenses/`. Every product image is a real capture. The interface symbols
are drawn in `scripts/site.mjs`. The Claude mark in `assets/claude.svg` is the one
the app uses, from Lobe Icons; keep the MIT notice inside the file.
