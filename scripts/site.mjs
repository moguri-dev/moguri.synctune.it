import { canonicalPages, guidePages, isPrivateRepository, origin, releaseAssets, screenshotFiles, screenshots, settingsMenu } from "./catalogue.mjs";
import { escapeHtml, routeHref } from "./markdown.mjs";

const external = '<span aria-hidden="true">&#8599;</span>';

const iconPaths = {
  menu: "M4 7h16M4 12h16M4 17h16",
  plus: "M12 5v14M5 12h14",
  terminal: "M4 4h16v16H4ZM8 9l3 3-3 3M13 15h3",
  branch: "M6 4v16M6 14c0-4 12-2 12-8M4 4h4M4 20h4M16 6h4",
  file: "M6 3h8l4 4v14H6ZM14 3v4h4M9 12h6M9 16h6",
  shield: "M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6ZM12 8v5M12 16v.5",
  download: "M12 4v11M7 11l5 5 5-5M4 20h16",
  close: "M6 6l12 12M18 6L6 18",
  check: "M5 12.5l4.5 4.5L19 7",
  replay: "M5 12a7 7 0 1 0 2-5M5 4v4h4",
  chat: "M4 5h16v11H10l-5 4v-4H4Z",
  diff: "M12 4v8M8 8h8M8 18h8",
  browser: "M3 5h18v14H3ZM3 9h18",
  chart: "M4 4v16h16M8 16v-4M12 16V8M16 16v-6",
  external: "M14 4h6v6M20 4l-9 9M18 13v7H4V6h7",
  env: "M4 11l8-7 8 7v9H4ZM10 20v-6h4v6",
  model: "M7 7h10v10H7ZM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4",
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM16 16l5 5",
  dashboard: "M4 4h7v9H4ZM13 4h7v5h-7ZM13 11h7v9h-7ZM4 15h7v5H4Z",
  inbox: "M5 5h14l2 8v6H3v-6ZM3 13h5l2 3h4l2-3h5",
  clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 7v5l3 2",
  book: "M12 6v14M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1Z",
  archive: "M3 4h18v5H3ZM5 9v11h14V9M10 13h4",
  folder: "M3 6h6l2 3h10v10H3Z",
  gear: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1",
  pr: "M6 9v11M6 4a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5ZM18 15a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5ZM18 15V9c0-2-1-3-3-3h-3M14 3l-3 3 3 3",
  pencil: "M4 20l1-5L16 4l4 4L9 19ZM14 6l4 4",
  sandbox: "M12 3l8 4.5v9L12 21l-8-4.5v-9ZM4 7.5l8 4.5 8-4.5M12 12v9",
  remote: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM3 12h18M12 3c-5 5-5 13 0 18 5-5 5-13 0-18",
  guided: "M9 3h6l4 17H5ZM7.5 9h9M6 15h12M3 20h18",
  autonomous: "M4 16v-4l2-5h12l2 5v4ZM4 12h16M7 16v2M17 16v2M7.5 14h.5M16 14h.5",
  autopilot: "M12 3c4 3 5 7 4 12H8C7 10 8 6 12 3ZM8 11l-3 4v3l3-3M16 11l3 4v3l-3-3M12 18v3M12 8v2",
  unlimited: "M7 8.5c4 0 6 7 10 7a3.5 3.5 0 0 0 0-7c-4 0-6 7-10 7a3.5 3.5 0 0 1 0-7Z",
  mic: "M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM5 11a7 7 0 0 0 14 0M12 18v3",
  expand: "M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7",
  autonomy: "M8 12V6a1.5 1.5 0 0 1 3 0V4a1.5 1.5 0 0 1 3 0v2a1.5 1.5 0 0 1 3 0v8c0 4-2 6-5 6-4 0-5-2-7-6 0-2 2-3 3-1",
  budget: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM15 9c-1-2-6-2-6 0s6 1.5 6 4-5 2.5-6 .5M12 6v12",
  filter: "M4 5h16l-6 8v6l-4-2v-4Z",
  sort: "M8 5v14M4 15l4 4 4-4M16 19V5M12 9l4-4 4 4",
  bookmark: "M6 3h12v18l-6-4-6 4Z",
  more: "M5 11v2M4 12h2M12 11v2M11 12h2M19 11v2M18 12h2",
  pin: "M9 3h6l-1 6 4 4H6l4-4ZM12 13v8",
  plan: "M4 6l1.5 1.5L8 5M4 13l1.5 1.5L8 12M11 6h9M11 13h9M11 20h9M5 20h1",
  issue: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 11a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z",
  bell: "M6 16V11a6 6 0 0 1 12 0v5l2 2H4ZM10 21h4",
  question: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.7M12 16.5v.5",
  star: "M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8Z",
  idea: "M9 17c0-2-3-3.5-3-7a6 6 0 0 1 12 0c0 3.5-3 5-3 7ZM9.5 20.5h5",
  send: "M4 5l16 7-16 7 3-7ZM7 12h13",
};

export function icon(name) {
  const path = iconPaths[name];
  if (!path) throw new Error(`Unknown icon: ${name}`);
  return `<svg class="icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="${path}" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

// "" for the root, "../" one level down. The 404 page is served at any depth, so it uses "/".
export const rootFor = (route) => "../".repeat(route.split("/").length - 1);
const home = (root) => root || "./";
const sectionOf = (route) => route.split("/").length > 1 && ["docs", "developers", "download"].includes(route.split("/")[0]) ? route.split("/")[0] : "home";

export function siteHeader(root, route) {
  const section = sectionOf(route);
  const item = (href, label, key, page) => {
    const current = route === page ? ' aria-current="page"' : section === key ? ' aria-current="true"' : "";
    return `<a href="${href}"${current}>${label}</a>`;
  };
  return `<header class="site-header shell">
    <a class="brand" href="${home(root)}" aria-label="Moguri home"><img class="brand-face" src="${root}assets/mascot.svg" width="36" height="36" alt=""><img class="brand-wordmark" src="${root}assets/wordmark.svg" width="128" height="40" alt=""></a>
    <nav class="site-nav" aria-label="Primary">${[
      item(`${home(root)}#features`, "Features", "features", null),
      item(`${root}download/`, "Download", "download", "download/index.html"),
      item(`${root}docs/`, "User guide", "docs", "docs/index.html"),
      item(`${root}developers/`, "Developers", "developers", "developers/index.html"),
    ].join("")}</nav>
    <a class="header-github" href="https://github.com/moguri-dev">GitHub ${external}</a>
  </header>`;
}

export function siteFooter(root) {
  return `<footer class="site-footer shell">
    <div><a class="footer-brand" href="${home(root)}"><img src="${root}assets/wordmark.svg" width="128" height="40" alt="Moguri home"></a><p>Coding agents on your terms. A beta for macOS, Linux and Windows.</p></div>
    <nav aria-label="Footer"><a href="${root}download/">Download</a><a href="${root}docs/">User guide</a><a href="${root}developers/">Developers</a><a href="${root}developers/#source">Source code</a><a href="${root}developers/security">Security</a><a href="${root}developers/license">MIT License</a><a href="${root}privacy">Privacy and cookies</a><a href="https://github.com/moguri-dev/moguri.synctune.it">Site source ${external}</a><a href="https://synctune.it">A Synctune project ${external}</a></nav>
  </footer>`;
}

// Navigation entries for each documentation section, in display order.
export function sectionPages(titles) {
  const title = (page) => page.title ?? titles.get(page.route);
  const pages = [
    { route: "docs/index.html", section: "user", group: "Start", title: "Overview" },
    { route: "download/index.html", section: "user", group: "Start", title: "Download" },
    { route: "developers/index.html", section: "developers", group: "Start", title: "Overview" },
    ...canonicalPages.filter((page) => page.group !== "Settings"),
    ...guidePages,
  ].map((page) => ({ ...page, title: title(page) }));
  const order = { user: ["Start", "Guides", "Reference"], developers: ["Start", "Architecture and API", "Project"] };
  const startOrder = ["docs/index.html", "download/index.html", "docs/installation.html", "docs/getting-started.html", "developers/index.html", "developers/development.html", "developers/contributing.html"];
  const rank = (page) => startOrder.includes(page.route) ? startOrder.indexOf(page.route) : 100;
  return Object.fromEntries(Object.entries(order).map(([section, groups]) => [section, groups.map((group) => ({
    group,
    pages: pages.filter((page) => page.section === section && page.group === group).sort((a, b) => rank(a) - rank(b)),
  }))]));
}

function links(route, pages) {
  return pages.map((page) => `<a href="${routeHref(route, page.route)}"${page.route === route ? ' aria-current="page"' : ""}>${escapeHtml(page.title)}</a>`).join("");
}

export function docsNavigation({ route, titles, headings = [] }) {
  const section = route.startsWith("developers/") ? "developers" : "user";
  const label = section === "user" ? "User guide" : "Developer docs";
  const groups = sectionPages(titles)[section];
  let html = `<details class="docs-menu" data-docs-menu><summary>${label} pages</summary><nav aria-label="${label}">${groups.map(({ group, pages }) => `<p class="docs-nav-group">${group}</p>${links(route, pages)}`).join("")}</nav></details>`;
  if (route.startsWith("docs/settings/")) {
    const settings = settingsMenu.map(([group, slugs]) => `<p class="docs-nav-group">${group}</p>${links(route, slugs.map((slug) => ({ route: `docs/settings/${slug}.html`, title: titles.get(`docs/settings/${slug}.html`) })))}`).join("");
    html += `<details class="docs-menu" data-docs-menu><summary>Settings pages</summary><nav aria-label="Settings pages">${links(route, [{ route: "docs/settings/index.html", title: "All settings" }])}${settings}</nav></details>`;
  }
  if (headings.length) {
    html += `<p class="docs-nav-label">On this page</p><nav aria-label="On this page">${headings.map((heading) => `<a href="#${heading.id}">${heading.html}</a>`).join("")}</nav>`;
  }
  return html;
}

export function cards(route, titles, section, group) {
  const entry = sectionPages(titles)[section].find((item) => item.group === group);
  if (!entry) throw new Error(`Unknown card group: ${section}/${group}`);
  const all = [...canonicalPages, ...guidePages];
  return `<div class="docs-guide-grid">${entry.pages.filter((page) => page.route !== route).map((page) => {
    const description = all.find((item) => item.route === page.route)?.description;
    return `<a href="${routeHref(route, page.route)}"><strong>${escapeHtml(page.title)}</strong>${description ? `<span>${escapeHtml(description)}</span>` : ""}</a>`;
  }).join("\n")}</div>`;
}

export function screenshotFigure(name, { root, record, eager = false }) {
  const shot = screenshots.find((item) => item.name === name);
  if (!shot) throw new Error(`Unknown screenshot: ${name}`);
  const [wide, narrow] = screenshotFiles(shot).map(({ png, suffix }) => {
    const size = record.screenshots.files[png];
    if (!size) throw new Error(`${png} is missing from vendor/moguri/SOURCE.json. Run the Moguri sync.`);
    return { suffix, png: `${root}${png}`, webp: `${root}${png.replace(/\.png$/, ".webp")}`, width: size.width, height: size.height };
  });
  const sources = [
    ...(narrow ? [`<source media="(max-width: 40rem)" type="image/webp" srcset="${narrow.webp}" width="${narrow.width}" height="${narrow.height}">`, `<source media="(max-width: 40rem)" srcset="${narrow.png}" width="${narrow.width}" height="${narrow.height}">`] : []),
    `<source type="image/webp" srcset="${wide.webp}" width="${wide.width}" height="${wide.height}">`,
  ].join("");
  const loading = eager ? 'fetchpriority="high"' : 'loading="lazy"';
  return `<figure class="screenshot screenshot-${name}">
      <a class="screenshot-link" href="${wide.png}">
        <picture>${sources}<img src="${wide.png}" width="${wide.width}" height="${wide.height}" ${loading} decoding="async" alt="${escapeHtml(shot.alt)}"></picture>
        <span class="visually-hidden">Open the full-size screenshot</span>
      </a>
      <figcaption><strong>${escapeHtml(shot.title)}.</strong></figcaption>
    </figure>`;
}

const semver = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?$/;
const repositoryName = /^[\w.-]+\/[\w.-]+$/;

function checkPublicRepository(repository) {
  if (isPrivateRepository(repository)) {
    throw new Error(`${repository} is private, so its release assets return 404 to visitors. Remove it from privateRepositories in scripts/catalogue.mjs once the repository is public.`);
  }
}

function checkRelease(release, label) {
  if (!semver.test(release.version ?? "")) throw new Error(`${label} has an invalid SemVer version: ${release.version}`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(release.date ?? "")) throw new Error(`${label} ${release.version} needs a YYYY-MM-DD date.`);
  if (release.prerelease !== release.version.includes("-")) throw new Error(`${label} ${release.version} has the wrong prerelease flag.`);
}

// Download links only render for published releases in a public repository.
// Marked numbers and links are updated in the browser by release.js.
export const releaseNumber = (repository, version) => `<span data-release="${repository}">${escapeHtml(version)}</span>`;
const releaseDate = (repository, date) => `<span data-release-date="${repository}">${escapeHtml(date)}</span>`;

export function renderDownloads(data) {
  if (!data || typeof data.repository !== "string" || !repositoryName.test(data.repository) || !Array.isArray(data.releases)) {
    throw new Error("data/releases.json needs a repository (owner/name) and a releases array.");
  }
  if (data.releases.length === 0) {
    return `<div class="release-status">
        <p class="section-label">Release status</p>
        <h2 id="release-title">No public release yet</h2>
        <p>The first Moguri release hasn't been published, so there's nothing to download from this site yet. The release process is ready: each release will publish installers for macOS, Linux and Windows with their checksums to GitHub Releases. Builds are not available from any other source.</p>
        <p>Follow <a href="https://github.com/moguri-dev">Moguri on GitHub</a> for the release. Until then, read the <a href="../docs/installation">installation guide</a> to see exactly what installing will involve.</p>
      </div>`;
  }
  const { latest, base, href } = latestRelease(data);
  const file = (name) => href(`Moguri-${latest.version}-${name}`);
  const button = (name, label) => `<a class="button button-primary" href="${file(name)}">${label} <span aria-hidden="true">&darr;</span></a>`;
  return `<div class="release-status" data-release-links>
        <p class="section-label">Latest release</p>
        <h2 id="release-title">Moguri ${releaseNumber(data.repository, latest.version)}</h2>
        <p>Published ${releaseDate(data.repository, latest.date)}${latest.prerelease ? ". This is a prerelease." : "."} For Macs with Apple silicon, Linux on x64 and arm64, and Windows 11 on x64.</p>
        <div class="hero-actions">${button("macos-arm64.dmg", "Download for macOS")}${button("linux-x64.deb", "Download for Linux")}${button("windows-x64.exe", "Download for Windows")}</div>
        <p>The Linux button is the <code>.deb</code> for Debian and Ubuntu on x64. Also for Linux: <a href="${file("linux-arm64.deb")}">.deb for arm64</a>, <a href="${file("linux-x64.AppImage")}">AppImage for x64</a> and <a href="${file("linux-arm64.AppImage")}">AppImage for arm64</a>.</p>
        <div class="hero-actions"><a class="text-link" href="${base}/tag/v${latest.version}">Release notes ${external}</a><a class="text-link" href="${base}">All releases ${external}</a></div>
      </div>`;
}

function latestRelease(data) {
  checkPublicRepository(data.repository);
  data.releases.forEach((release, index) => checkRelease(release, `Release ${index}`));
  const [latest] = data.releases, base = `https://github.com/${data.repository}/releases`;
  return { latest, base, href: (name) => `${base}/download/v${latest.version}/${name}` };
}

// The merged pull request that released the current minor version, shown in the homepage's Code change panel.
// A new minor release fails the build until minorPullRequest describes it. Patch releases keep it.
export function renderMinorPullRequest(data) {
  const { latest } = latestRelease(data), pull = data.minorPullRequest, minor = `${latest.version.split(".").slice(0, 2).join(".")}.0`;
  if (pull?.version !== minor) throw new Error(`minorPullRequest in data/releases.json must describe the pull request that released ${minor}, not ${pull?.version}.`);
  if (!semver.test(pull.from ?? "")) throw new Error("minorPullRequest needs the SemVer version it replaced in from.");
  if (!Number.isInteger(pull.number) || pull.number < 1 || !Number.isInteger(pull.checks) || pull.checks < 1) throw new Error("minorPullRequest needs a pull request number and its count of passed checks.");
  if (!pull.branch || !pull.description) throw new Error("minorPullRequest needs a branch and a description.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(pull.merged ?? "")) throw new Error("minorPullRequest needs a YYYY-MM-DD merged date.");
  return `<h3>Release ${pull.version} <small>#${pull.number}</small></h3>
          <p><span class="tag tag-merged">${icon("pr")}Merged</span> <code>${escapeHtml(pull.branch)}</code> into <code>main</code></p>
          <details open><summary>Description</summary><p>${escapeHtml(pull.description)}</p></details>
          <details open><summary>Diff <small>package.json</small></summary><pre><del>- "version": "${pull.from}"</del>
<ins>+ "version": "${pull.version}"</ins></pre></details>
          <p>Merged on ${pull.merged}. ${pull.checks} checks passed.</p>
          <p><a href="https://github.com/${data.repository}/pull/${pull.number}">View on GitHub ${external}</a></p>`;
}

// Every file of the latest release, with a link and what it is for.
export function renderReleaseFiles(data) {
  if (!data.releases.length) return "<p>There are no release files yet.</p>";
  const { latest, href } = latestRelease(data);
  const rows = releaseAssets(latest.version).map((asset) => `<tr><td>${escapeHtml(asset.system)}</td><td><a href="${href(asset.file)}">${escapeHtml(asset.file).replace(latest.version, releaseNumber(data.repository, latest.version))}</a></td><td>${escapeHtml(asset.purpose)}</td></tr>`).join("");
  return `<div class="docs-table" data-release-links><table><thead><tr><th>System</th><th>File</th><th>Purpose</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

// The published npm packages (terminal UI, SDK) from data/releases.json, each checked like a desktop release.
export function packageReleases(data) {
  if (!Array.isArray(data?.packages)) throw new Error("data/releases.json needs a packages array.");
  for (const entry of data.packages) {
    if (!/^@[\w.-]+\/[\w.-]+$/.test(entry.name ?? "")) throw new Error(`Package ${entry.name} needs a scoped npm name.`);
    if (typeof entry.repository !== "string" || !repositoryName.test(entry.repository)) throw new Error(`Package ${entry.name} needs a repository (owner/name).`);
    checkPublicRepository(entry.repository);
    checkRelease(entry, `Package ${entry.name}`);
  }
  return data.packages;
}

export function renderPackages(data) {
  const rows = packageReleases(data).map((entry) => `<tr><td><a href="https://github.com/${entry.repository}"><code>${escapeHtml(entry.name)}</code></a></td><td><a href="https://github.com/${entry.repository}/releases/tag/v${entry.version}">${releaseNumber(entry.repository, entry.version)}</a>${entry.prerelease ? " (prerelease)" : ""}</td><td>${releaseDate(entry.repository, entry.date)}</td></tr>`).join("");
  return `<div class="docs-table" data-release-links><table><thead><tr><th>Package</th><th>Latest release</th><th>Published</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

// The latest version of one package, for install commands such as {{PACKAGE:@moguri-dev/tui}}.
export function packageVersion(data, name) {
  const entry = packageReleases(data).find((item) => item.name === name);
  if (!entry) throw new Error(`data/releases.json has no package named ${name}.`);
  return releaseNumber(entry.repository, entry.version);
}

// The absolute clean URL GitHub Pages serves a route at: "docs/models.html" is /docs/models, "docs/index.html" is /docs/.
export const canonicalUrl = (route) => `${origin}/${route.replace(/(^|\/)index\.html$/, "$1").replace(/\.html$/, "")}`;

export function renderSitemap(routes) {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${routes.map((route) => `  <url><loc>${canonicalUrl(route)}</loc></url>`).join("\n")}\n</urlset>\n`;
}

// Replaces {{MARKER}} and {{KIND:argument}} markers. Unknown markers fail the build.
export function fill(template, values, path) {
  const output = template.replace(/\{\{([A-Z_]+)(?::([^}]+))?\}\}/g, (marker, key, argument) => {
    const value = values[key];
    if (value === undefined) throw new Error(`${path} has an unknown template marker: ${marker}`);
    return typeof value === "function" ? value(argument) : value;
  });
  return output;
}

