import assert from "node:assert/strict";
import { access, readFile, readdir } from "node:fs/promises";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { canonicalPages, guidePages, moguri, origin, releaseAssets, templatePages } from "../scripts/catalogue.mjs";
import { checkLocalLinks } from "../scripts/links.mjs";

const root = new URL("../dist/", import.meta.url);
const pages = [...templatePages, ...guidePages.map((page) => page.route), ...canonicalPages.map((page) => page.route)];
const read = (path) => readFile(new URL(path, root), "utf8");
// Release numbers are wrapped so release.js can update them.
const unmarked = (html) => html.replace(/<span data-release(?:-date)?="[^"]+">([^<]*)<\/span>/g, "$1");
const canonicalOf = (page) => `${origin}/${page.replace(/(^|\/)index\.html$/, "$1").replace(/\.html$/, "")}`;

for (const page of pages) {
  test(`${page} has accessible page structure and metadata`, async () => {
    const html = await read(page);
    assert.match(html, /<html lang="en">/);
    assert.match(html, /<meta name="viewport"/);
    assert.match(html, /<meta name="description" content="[^"]+"/);
    assert.match(html, /<title>[^<]+<\/title>/);
    assert.equal([...html.matchAll(/<h1(?:\s|>)/g)].length, 1);
    assert.match(html, /href="#main"/);
    assert.match(html, /<main[^>]+id="main"[^>]+tabindex="-1"/);
    assert.match(html, /<nav class="site-nav" aria-label="Primary">/);
    assert.equal(html.includes("data-release="), html.includes('release.js" defer'), `${page} needs release.js exactly when it shows a release number`);
    assert.match(html, /<nav (?:class="about-links" )?aria-label="Footer">/);
    assert.doesNotMatch(html, /\{\{[A-Z_]+(?::[^}]+)?\}\}/, `${page} has an unreplaced template marker`);
    if (!canonicalPages.some((entry) => entry.route === page)) {
      assert.doesNotMatch(html, /\b(?:TODO|lorem ipsum)\b/i);
      assert.doesNotMatch(html, /\u2014/, `${page} contains an em dash`);
    }
    for (const repository of moguri.privateRepositories) {
      const link = new RegExp(`href="https://github\\.com/${repository.replace(/[.]/g, "\\.")}(?:\\.git)?(?:[/#?"])`, "i");
      assert.doesNotMatch(html, link, `${page} links to private ${repository}`);
    }

    const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
    assert.equal(new Set(ids).size, ids.length, `${page} has duplicate IDs`);
    for (const match of html.matchAll(/\baria-(?:labelledby|describedby|controls)="([^"]+)"/g)) {
      for (const id of match[1].split(/\s+/)) {
        assert.ok(ids.includes(id), `${page} has a missing ARIA target: ${id}`);
      }
    }
    for (const image of html.matchAll(/<img\b[^>]*>/g)) {
      assert.match(image[0], /\balt="/, `${page} has an image without alt text`);
      assert.match(image[0], /\bwidth="\d+" height="\d+"/, `${page} has an image without dimensions`);
    }
  });
}

test("every local link, asset and anchor in the build exists", async () => {
  const { problems } = await checkLocalLinks(fileURLToPath(root), pages);
  assert.deepEqual(problems, []);
});

test("the link checker resolves clean URLs and reports missing files, anchors and old URLs", async () => {
  const fixture = new URL("fixtures/links/", import.meta.url);
  const { problems, externals } = await checkLocalLinks(fileURLToPath(fixture), ["index.html"]);
  assert.deepEqual(problems, [
    "index.html: missing anchor #nowhere",
    "index.html: missing other",
    "index.html: missing anchor page#gone",
    "index.html: missing page/",
    "index.html: missing anchor guide/#gone",
    'index.html: links to directory guide without a trailing slash; add "/" because GitHub Pages redirects it',
    'index.html: links to page.html#here with ".html"; use the clean URL page#here',
    'index.html: links to index.html with ".html"; use the clean URL ./',
    'index.html: links to guide/index.html with ".html"; use the clean URL guide/',
    "index.html: insecure or unsupported URL http://example.test/",
  ]);
  assert.deepEqual([...externals.keys()], ["https://example.test/ok"]);
});

test("every product page states the beta status and current version, and none still says alpha or preview", async () => {
  const { version } = JSON.parse(await readFile(new URL("../vendor/moguri/SOURCE.json", import.meta.url), "utf8"));
  for (const page of pages.filter((page) => !["404.html", "privacy.html"].includes(page))) {
    const html = unmarked(await read(page));
    assert.ok(html.includes(`Beta ${version} for macOS, Linux and Windows`), `${page} doesn't state the beta status`);
    if (!canonicalPages.some((entry) => entry.route === page)) {
      // Only the phone client is alpha.
      const text = html.replace(/<[^>]+>/g, " ");
      for (const match of text.matchAll(/[^.]*\b(?:alpha|prerelease builds?|developer preview)\b[^.]*/gi)) {
        assert.match(match[0], /phone|mobile/i, `${page} still describes Moguri as alpha or a preview: "${match[0].trim()}"`);
      }
    }
  }
});

test("the homepage and download page describe Moguri without naming other coding agents", async () => {
  for (const page of ["index.html", "download/index.html"]) {
    // The model menu and plan usage name the accounts people can connect. The sample external session, also in the Inbox, names the agent it comes from.
    const html = (await read(page)).replace(/id="menu-plan".*?\n/, "").replace(/id="menu-model".*?id="menu-autonomy"/, "")
      .replace(/<summary>[^\n]*External sessions<\/summary>.*?\n/, "").replace(/<li data-mail="(?:question|call)".*?<\/li>/g, "").replace(/<section class="turn" id="stations".*?<\/section>/s, "");
    assert.doesNotMatch(html, /\b(?:Claude|Codex|Copilot|Cursor|Gemini|Antigravity|Windsurf|Aider|OpenCode)\b/i, page);
  }
});

test("every session control setting has its own explanation", async () => {
  const html = await read("index.html");
  const settings = [...html.matchAll(/<input type="radio"[^>]+id="([^"]+)"/g)].map((match) => match[1]);
  const css = await read("styles.css");
  assert.equal(settings.length, 13);
  assert.deepEqual([...html.matchAll(/data-term="([^"]+)"/g)].map((match) => match[1]), settings);
  for (const id of settings) assert.ok(css.includes(`.terms:has(#${id}:checked) [data-term="${id}"]`), id);
});

test("every homepage session opens an answer and every answer belongs to a session", async () => {
  const html = await read("index.html");
  const sessions = [...html.matchAll(/<a href="#([^"]+)" data-open-session="([^"]+)"/g)].map((match) => ({ first: match[1], name: match[2] }));
  const turns = [...html.matchAll(/<section class="turn" id="([^"]+)" data-session="([^"]+)"/g)].map((match) => ({ id: match[1], session: match[2] }));
  for (const { first, name } of sessions) assert.equal(turns.find((turn) => turn.session === name)?.id, first, name);
  for (const turn of turns) assert.ok(sessions.some(({ name }) => name === turn.session), turn.id);
});

test("pages published from Moguri link their source at the synced commit", async () => {
  const { commit } = JSON.parse(await readFile(new URL("../vendor/moguri/SOURCE.json", import.meta.url), "utf8"));
  for (const page of canonicalPages) {
    const html = await read(page.route);
    assert.ok(html.includes(`/blob/${commit}/${page.upstream}">View source on GitHub</a>`), page.route);
  }
  for (const page of ["docs/vision.html", "developers/specification.html"]) {
    assert.match(await read(page), /<strong>Not a feature list\.<\/strong>/);
  }
});

test("the download page links the latest release's assets and every install channel", async () => {
  const { repository, releases: [latest], packages } = JSON.parse(await readFile(new URL("../data/releases.json", import.meta.url), "utf8"));
  const html = unmarked(await read("download/index.html"));
  assert.doesNotMatch(html, /No public release yet/);
  for (const asset of releaseAssets(latest.version)) {
    assert.ok(html.includes(`href="https://github.com/${repository}/releases/download/v${latest.version}/${asset.file}"`), asset.file);
  }
  assert.match(html, /brew install --cask mbianchidev\/tap\/moguri</);
  assert.match(html, /brew install mbianchidev\/tap\/moguri-tui\n/);
  for (const entry of packages) assert.ok(html.includes(`${entry.name}@${entry.version}`), entry.name);
  assert.match(html, /shasum -a 256 --check --ignore-missing SHA256SUMS/);
  assert.match(html, /System Settings &gt; Privacy &amp; Security/);
  assert.match(html, /<strong>Open Anyway<\/strong>/);
  assert.match(html, /href="https:\/\/support\.apple\.com\/en-us\/102445"/);
  assert.match(html, /macOS on Apple silicon \(arm64\)/);
  for (const [name, label] of [["macos-arm64.dmg", "macOS"], ["linux-x64.deb", "Linux"], ["windows-x64.exe", "Windows"]]) {
    assert.ok(html.includes(`/Moguri-${latest.version}-${name}">Download for ${label} <`), label);
  }
  assert.ok(html.includes(`sudo apt install ./Moguri-${latest.version}-linux-x64.deb`));
  assert.ok(html.includes(`Get-FileHash .\\Moguri-${latest.version}-windows-x64.exe`));
  assert.match(html, /<strong>Run anyway<\/strong>/);
});

test("all website fonts are local and retain their license notices", async () => {
  const css = await read("styles.css");
  assert.doesNotMatch(css, /@import|https?:\/\//);
  for (const match of css.matchAll(/url\("([^"]+)"\)/g)) {
    await access(new URL(match[1], root));
  }
  for (const family of ["Outfit", "WorkSans", "GeistMono"]) {
    const license = await read(`assets/fonts/licenses/${family}-OFL.txt`);
    assert.match(license, /SIL OPEN FONT LICENSE/);
  }
});

test("website code only asks GitHub for the latest release and never tracks", async () => {
  const js = await read("app.js") + await read("session.js");
  assert.doesNotMatch(js, /\b(?:fetch|XMLHttpRequest|WebSocket)\b|document\.cookie|localStorage/);
  const release = await read("release.js");
  assert.deepEqual(release.match(/fetch\([^,]+/g), ["fetch(`https://api.github.com/repos/${repository}/releases/latest`"]);
  assert.doesNotMatch(release, /\b(?:XMLHttpRequest|WebSocket)\b|document\.cookie|localStorage/);
  for (const page of pages) {
    const html = await read(page);
    assert.doesNotMatch(html, /<(?:script|iframe)[^>]+src="https?:/);
    assert.doesNotMatch(html, /<link[^>]+rel="stylesheet"[^>]+href="https?:/);
  }
});

test("the sitemap and custom domain use the canonical website", async () => {
  assert.equal((await read("CNAME")).trim(), "moguri.synctune.it");
  assert.match(await read("robots.txt"), /Sitemap: https:\/\/moguri\.synctune\.it\/sitemap\.xml/);
  const sitemap = await read("sitemap.xml");
  const locations = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
  const published = pages.filter((page) => page !== "404.html");
  assert.deepEqual(locations.sort(), published.map(canonicalOf).sort());
  for (const page of published) {
    assert.ok((await read(page)).includes(`<link rel="canonical" href="${canonicalOf(page)}">`), page);
  }
});

test("the build excludes source, synced Markdown, data and dependencies", async () => {
  assert.deepEqual((await readdir(root)).sort(), [
    ".nojekyll", "404.html", "CNAME", "app.js", "assets", "developers", "docs", "download",
    "index.html", "privacy.html", "release.js", "robots.txt", "session.js", "sitemap.xml", "styles.css",
  ]);
  for (const path of ["package.json", "README.md", "node_modules", ".git", "tests", "data", "vendor", "scripts", "docs/development.md", "docs/layout.html", "docs/usage"]) {
    await assert.rejects(access(new URL(path, root)), { code: "ENOENT" });
  }
  for (const path of ["styles.css", "app.js", "session.js", "CNAME", "assets/mascot.svg"]) {
    assert.deepEqual(await readFile(new URL(path, root)), await readFile(new URL(`../${path}`, import.meta.url)));
  }
});
