import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { Lexer } from "marked";
import { guidePages, releaseAssets } from "../scripts/catalogue.mjs";
import { createSlugger, renderMarkdown, routeHref } from "../scripts/markdown.mjs";
import { fill, packageVersion, renderDownloads, renderMinorPullRequest, renderPackages, renderReleaseFiles, renderSitemap } from "../scripts/site.mjs";

const routes = new Map([
  ["docs/usage/getting-started.md", "docs/getting-started.html"],
  ["docs/usage/models.md", "docs/models.html"],
  ["vendor/moguri/docs/installation.md", "docs/installation.html"],
  ["vendor/moguri/docs/settings/README.md", "docs/settings/index.html"],
  ["vendor/moguri/docs/settings/general.md", "docs/settings/general.html"],
  ["download/index.html", "download/index.html"],
]);
const guide = (source) => renderMarkdown(source, { path: "docs/usage/getting-started.md", route: "docs/getting-started.html", routes });
const upstream = (source, fallbackTitle = null) => renderMarkdown(source, {
  path: "vendor/moguri/docs/settings/general.md", route: "docs/settings/general.html", routes, upstreamRoot: "vendor/moguri/", fallbackTitle,
});

test("heading anchors match GitHub's, including duplicates and punctuation", () => {
  const slug = createSlugger();
  assert.deepEqual(["Install", "Install", "Ctrl+L / Ctrl+M", "`MOGURI_STATE_DIR` setup", "Install"].map(slug), [
    "install", "install-1", "ctrll--ctrlm", "moguri_state_dir-setup", "install-2",
  ]);
  const { title, content, headings } = guide("# Getting started\n\n## Install\n\nText.\n\n## Install\n\n### Notes");
  assert.equal(title, "Getting started");
  assert.ok(content.includes('<h2 id="install">') && content.includes('<h2 id="install-1">') && content.includes('<h3 id="notes">'));
  assert.deepEqual(headings.map((heading) => heading.id), ["install", "install-1"]);
});

test("links resolve to published routes from both guides and synced documents", () => {
  const { content } = guide("# Getting started\n\n[Models](models.md#choose-a-model) [Install](../../vendor/moguri/docs/installation.md#first-use) [Download](../../download/index.html) [Top](#install)");
  assert.ok(content.includes('href="models#choose-a-model"'));
  assert.ok(content.includes('href="installation#first-use"'));
  assert.ok(content.includes('href="../download/"'));
  assert.ok(content.includes('href="#install"'));
  const synced = upstream("# General\n\n[Settings](README.md) [Install](../installation.md#upgrade) [Mail](mailto:demo@example.test)").content;
  assert.ok(synced.includes('href="./"'));
  assert.ok(synced.includes('href="../installation#upgrade"'));
  assert.ok(synced.includes('href="mailto:demo@example.test"'));
  assert.equal(routeHref("docs/settings/general.html", "index.html", "#features"), "../../#features");
  assert.equal(routeHref("docs/settings/general.html", "developers/security.html"), "../../developers/security");
  assert.equal(routeHref("docs/index.html", "docs/settings/index.html"), "settings/");
});

test("unpublished upstream files link to GitHub at the synced commit, moved repositories use their new owner and private repositories stay plain text", () => {
  const commit = "0123456789abcdef0123456789abcdef01234567";
  const { content, privateLinks, sourceLinks } = renderMarkdown([
    "# General",
    "[setup guide](../setup.md#claude-agent) [agents](../../AGENTS.md) [source](../../src/)",
    "[issue](https://github.com/moguri-dev/moguri/issues/39) [private](https://github.com/mbianchidev/vslocal) [clone](https://github.com/MBianchiDev/VSLocal.git)",
    "[old issue](https://github.com/mbianchidev/moguri/issues/26#top) [SendBox](https://github.com/MBianchiDev/SendBox) [lookalike](https://github.com/mbianchidev/moguri-extra)",
  ].join("\n\n"), {
    path: "vendor/moguri/docs/settings/general.md", route: "docs/settings/general.html", routes, upstreamRoot: "vendor/moguri/", upstream: { repository: "example/moguri", commit },
  });
  assert.equal(sourceLinks, 3);
  assert.equal(privateLinks, 2);
  assert.ok(content.includes(`href="https://github.com/example/moguri/blob/${commit}/docs/setup.md#claude-agent"`));
  assert.ok(content.includes(`href="https://github.com/example/moguri/blob/${commit}/AGENTS.md"`));
  assert.ok(content.includes(`href="https://github.com/example/moguri/tree/${commit}/src/"`));
  assert.ok(content.includes('href="https://github.com/moguri-dev/moguri/issues/39"'));
  assert.ok(content.includes('href="https://github.com/moguri-dev/moguri/issues/26#top"'));
  assert.ok(content.includes('href="https://github.com/sendbox-dev/sendbox"'));
  assert.ok(content.includes('href="https://github.com/mbianchidev/moguri-extra"'));
  assert.doesNotMatch(content, /href="[^"]*vslocal/i);
  assert.equal([...content.matchAll(/\(not public\)/g)].length, 2);
  const unlinked = upstream("# General\n\n[setup guide](../setup.md)");
  assert.equal(unlinked.privateLinks, 1);
  assert.doesNotMatch(unlinked.content, /href="[^"]*setup/);
});

test("site guides fail on links to unpublished files or unsafe protocols", () => {
  assert.throws(() => guide("# Getting started\n\n[Missing](unknown.md)"), /unpublished/);
  assert.throws(() => guide("# Getting started\n\n[Setup](../../vendor/moguri/docs/setup.md)"), /unpublished/);
  assert.throws(() => guide("# Getting started\n\n[Unsafe](javascript:alert(1))"), /protocol/);
  assert.throws(() => guide("# Getting started\n\n[Plain](http://example.test/)"), /protocol/);
});

test("code and raw HTML stay text, except GitHub-style anchors", () => {
  const { content } = upstream('# General\n\n<a id="legacy-anchor"></a>\n\nUse <version> and <script>alert(1)</script>.\n\n```js\nconst sample = "<script>demo</script> $&";\n```');
  assert.ok(content.includes('<a id="legacy-anchor"></a>'));
  assert.ok(content.includes("&lt;version&gt;"));
  assert.ok(content.includes("&lt;script&gt;alert(1)&lt;/script&gt;"));
  assert.ok(content.includes("&lt;script&gt;demo&lt;/script&gt; $&amp;"));
  assert.doesNotMatch(content, /<script>/);
});

test("task-list checkboxes have accessible names", () => {
  const { content } = upstream("# General\n\n- [x] Shipped\n- [ ] Pending");
  assert.ok(content.includes('<input type="checkbox" disabled checked aria-label="Done">'));
  assert.ok(content.includes('<input type="checkbox" disabled aria-label="Not done">'));
});

test("titles, images and template markers fail explicitly", () => {
  assert.equal(upstream("MIT License\n\nText.", "MIT License").title, "MIT License");
  assert.throws(() => upstream("No title."), /title/);
  assert.throws(() => guide("# One\n\n# Two"), /more than one/);
  assert.throws(() => guide("# Getting started\n\n![Shot](shot.png)"), /image/);
  assert.equal(fill("{{A}} {{B:x}}", { A: "a", B: (value) => value.toUpperCase() }, "page"), "a X");
  assert.throws(() => fill("{{MISSING}}", {}, "page.html"), /page\.html.*MISSING/);
});

test("the merged release pull request follows the current minor version", () => {
  const data = (version) => ({
    repository: "example/moguri", releases: [{ version, date: "2026-01-02", prerelease: false }],
    minorPullRequest: { version: "1.2.0", from: "1.1.9", number: 7, branch: "chore/1.2.0", merged: "2026-01-02", checks: 3, description: "Moves to <1.2.0>." },
  });
  for (const version of ["1.2.0", "1.2.5"]) {
    const html = renderMinorPullRequest(data(version));
    assert.match(html, /Release 1\.2\.0/);
    assert.match(html, /href="https:\/\/github\.com\/example\/moguri\/pull\/7"/);
    assert.match(html, /&lt;1\.2\.0&gt;/);
  }
  assert.throws(() => renderMinorPullRequest(data("1.3.0")), /released 1\.3\.0, not 1\.2\.0/);
  assert.throws(() => renderMinorPullRequest({ ...data("1.2.0"), minorPullRequest: undefined }), /minorPullRequest/);
});

test("downloads render only real assets of a published release in a public repository", () => {
  const empty = renderDownloads({ repository: "example/moguri", releases: [] });
  assert.match(empty, /No public release yet/);
  assert.doesNotMatch(empty, /releases\/download/);
  const release = { version: "1.2.0-alpha.1", date: "2027-01-15", prerelease: true };
  const html = renderDownloads({ repository: "example/moguri", releases: [release] });
  const files = renderReleaseFiles({ repository: "example/moguri", releases: [release] });
  const links = (source) => [...source.matchAll(/href="([^"]+\/releases\/download\/[^"]+)"/g)].map((match) => match[1]);
  const expected = releaseAssets(release.version).map((asset) => `https://github.com/example/moguri/releases/download/v1.2.0-alpha.1/${asset.file}`);
  assert.deepEqual(links(files), expected);
  assert.deepEqual(links(html).filter((link) => !expected.includes(link)), []);
  for (const installer of expected.filter((link) => /\.(?:dmg|deb|AppImage|exe)$/.test(link))) assert.ok(links(html).includes(installer), installer);
  assert.doesNotMatch(renderReleaseFiles({ repository: "example/moguri", releases: [] }), /releases\/download/);
  assert.match(html, /This is a prerelease/);
  assert.throws(() => renderDownloads({ repository: "mbianchidev/vslocal", releases: [release] }), /private/);
  assert.throws(() => renderDownloads({ repository: "MBianchiDev/VSLocal", releases: [release] }), /private/);
  assert.throws(() => renderDownloads({ repository: "example/moguri", releases: [{ ...release, version: "1.2" }] }), /SemVer/);
  assert.throws(() => renderDownloads({ repository: "example/moguri", releases: [{ ...release, version: "1.2.0+build" }] }), /SemVer/);
  assert.throws(() => renderDownloads({ repository: "example/moguri", releases: [{ ...release, prerelease: false }] }), /prerelease/);
  assert.throws(() => renderDownloads({ repository: "example/moguri", releases: [{ ...release, date: "soon" }] }), /date/);
  assert.throws(() => renderDownloads({ releases: [] }), /repository/);
});

test("package releases render versions and links only for valid public packages", () => {
  const data = { packages: [{ name: "@example/tui", repository: "example/tui", version: "1.0.0-alpha.2", date: "2027-01-15", prerelease: true }] };
  const html = renderPackages(data);
  assert.ok(html.includes('href="https://github.com/example/tui/releases/tag/v1.0.0-alpha.2"'));
  assert.match(html, /\(prerelease\)/);
  assert.equal(packageVersion(data, "@example/tui"), '<span data-release="example/tui">1.0.0-alpha.2</span>');
  assert.throws(() => packageVersion(data, "@example/sdk"), /no package named @example\/sdk/);
  const broken = (change) => ({ packages: [{ ...data.packages[0], ...change }] });
  assert.throws(() => renderPackages(broken({ repository: "mbianchidev/vslocal" })), /private/);
  assert.throws(() => renderPackages(broken({ version: "1.0" })), /SemVer/);
  assert.throws(() => renderPackages(broken({ prerelease: false })), /prerelease/);
  assert.throws(() => renderPackages(broken({ date: "soon" })), /date/);
  assert.throws(() => renderPackages(broken({ name: "tui" })), /scoped/);
  assert.throws(() => renderPackages({}), /packages/);
});

test("the sitemap lists clean URLs: directories for index pages, no .html for others", () => {
  const sitemap = renderSitemap(["index.html", "docs/index.html", "docs/models.html"]);
  assert.ok(sitemap.includes("<loc>https://moguri.synctune.it/</loc>"));
  assert.ok(sitemap.includes("<loc>https://moguri.synctune.it/docs/</loc>"));
  assert.ok(sitemap.includes("<loc>https://moguri.synctune.it/docs/models</loc>"));
  assert.doesNotMatch(sitemap, /\.html</);
});

for (const page of guidePages) {
  test(`${page.slug} code examples have valid shell, JavaScript and JSON syntax`, async () => {
    const source = await readFile(new URL(`../${page.source}`, import.meta.url), "utf8");
    for (const token of Lexer.lex(source)) {
      if (token.type !== "code") continue;
      try {
        if (token.lang === "json") JSON.parse(token.text);
        else if (["sh", "bash"].includes(token.lang)) {
          execFileSync("bash", ["-n"], { input: token.text, stdio: ["pipe", "pipe", "pipe"] });
        } else if (["js", "javascript"].includes(token.lang)) {
          execFileSync(process.execPath, ["--check", "--input-type=module"], { input: token.text, stdio: ["pipe", "pipe", "pipe"] });
        }
      } catch (error) {
        assert.fail(`${page.slug} has an invalid ${token.lang} example: ${error.message}`);
      }
    }
  });
}
