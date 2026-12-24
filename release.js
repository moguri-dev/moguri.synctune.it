// Release numbers are built into the page, then updated from GitHub if a newer release is out.
// If GitHub can't be reached, the built numbers and links stay.
const releaseParts = (version) => /^\d+\.\d+\.\d+$/.test(version) ? version.split(".").map(Number) : undefined;
const isNewer = (version, than) => {
  const [next, now] = [releaseParts(version), releaseParts(than)];
  if (!next || !now) return false;
  const part = next.findIndex((value, index) => value !== now[index]);
  return part !== -1 && next[part] > now[part];
};

const updateRelease = async (repository, elements) => {
  const response = await fetch(`https://api.github.com/repos/${repository}/releases/latest`, {
    credentials: "omit",
    headers: { Accept: "application/vnd.github+json" },
    referrerPolicy: "no-referrer",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`GitHub answered ${response.status}`);
  const { tag_name: tag, published_at: published, assets } = await response.json();
  const version = tag.replace(/^v/, "");
  const files = new Set(assets.map((asset) => asset.name));
  const base = `https://github.com/${repository}/releases/`;
  const links = [...document.querySelectorAll(`[data-release-links] a[href^="${base}"]`)]
    .map((link) => ({ link, built: /\/v([^/]+)/.exec(link.href.slice(base.length - 1))?.[1] }))
    .filter(({ built }) => built && isNewer(version, built))
    .map(({ link, built }) => ({ link, href: link.href.replaceAll(built, version) }));
  // A release that is still uploading, or that renamed a file, must not break a download button.
  const missing = links.map(({ href }) => href).filter((href) => href.startsWith(`${base}download/`) && !files.has(href.split("/").pop()));
  if (missing.length) throw new Error(`release ${version} has no ${missing.map((href) => href.split("/").pop()).join(", ")}`);
  if (!elements.some((element) => isNewer(version, element.textContent))) return;
  for (const { link, href } of links) link.href = href;
  for (const element of elements) element.textContent = version;
  document.querySelectorAll(`[data-release-date="${repository}"]`).forEach((element) => { element.textContent = published.slice(0, 10); });
};

const releases = Map.groupBy(document.querySelectorAll("[data-release]"), (element) => element.dataset.release);
for (const [repository, elements] of releases) {
  updateRelease(repository, elements).catch((error) => console.warn(`Couldn't check ${repository} for a newer release: ${error.message}`));
}
