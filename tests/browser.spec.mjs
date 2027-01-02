import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { canonicalPages, guidePages, templatePages } from "../scripts/catalogue.mjs";

const releases = JSON.parse(readFileSync(new URL("../data/releases.json", import.meta.url), "utf8"));
const source = JSON.parse(readFileSync(new URL("../vendor/moguri/SOURCE.json", import.meta.url), "utf8"));

const url = (route) => `/${route.replace(/(^|\/)index\.html$/, "$1").replace(/\.html$/, "")}`;
const pages = [...templatePages.filter((route) => route !== "404.html"), ...guidePages.map((page) => page.route), ...canonicalPages.map((page) => page.route)].map(url);
const representative = ["/", "/download/", "/docs/", "/developers/", "/docs/getting-started", "/docs/installation", "/docs/settings/", "/docs/settings/general", "/docs/features", "/developers/sdk", "/developers/sdk-reference", "/404.html"];

const sessions = [
  ["What is Moguri?", "What is Moguri?"], ["Features", "What works in the beta?"], ["Downloads", "How do I install it?"],
  ["User guide", "How do I start my first session?"], ["Developer guide", "Can I script it?"], ["Terminal", "Can I stay in the terminal?"],
  ["Mobile", "Can I use it from my phone?"], ["Beta", "How ready is it?"], ["Warnings", "What should I know before I install?"],
  ["Fix tide times after clock change", "Tide times are an hour off after the clocks change. Find out why and fix it."],
  ["Add a July test", "Add a test for a date in July, then report back."], ["Draft the release notes", "When CI is done on the pull request, draft the release notes."],
  ["Why clocks change", "Why do the clocks change twice a year?"],
  ["Remove duplicate stations", "Some stations are in the list twice. Remove the duplicates."],
  ["Import the new tide tables", "Import the new tide tables and check them for gaps."],
];
const views = ["Dashboard", "Inbox", "Automations", "Capabilities", "Artifacts", "Ideas", "Settings"];
const guideSessions = {
  "User guide": ["Installation", "Getting started", "Projects and sessions", "Models and budgets", "Permissions and execution", "Tools and integrations", "CLI and shortcuts", "Troubleshooting"],
  Developers: ["Development setup", "Contributing", "Architecture", "SDK quickstart", "SDK and CLI reference", "Client design", "Releasing", "Security"],
};
async function switchProfile(page, name) {
  await page.getByRole("button", { name: "Current profile" }).click();
  await page.getByRole("menuitemradio", { name: new RegExp(`^${name}`) }).click();
}
// GitHub's answer for the latest release. Tests never reach the real API.
const github = (page, answer) => page.route("https://api.github.com/**", (route) => route.fulfill({ headers: { "access-control-allow-origin": "*" }, ...answer }));
const releaseAnswer = (version, files = []) => ({ json: { tag_name: `v${version}`, published_at: "2030-01-02T03:04:05Z", assets: files.map((name) => ({ name })) } });
test.beforeEach(({ page }) => github(page, releaseAnswer(releases.releases[0].version)));

const sessionList = (page) => page.getByRole("navigation", { name: "Sessions" });
async function openSession(page, name) {
  const menu = page.getByRole("button", { name: "Menu", exact: true });
  if (await menu.isVisible() && await menu.getAttribute("aria-expanded") === "false") await menu.click();
  await sessionList(page).getByRole("link", { name }).click();
}
async function choose(page, control, option) {
  await page.getByRole("button", { name: `${control}:` }).click();
  await page.getByRole("dialog", { name: control }).getByRole("button", { name: option }).click();
}
async function askMoguri(page, text) {
  await page.getByLabel("Ask about Moguri").fill(text);
  await page.getByLabel("Ask about Moguri").press("Enter");
}

async function overlaps(page) {
  return page.evaluate(() => {
    const groups = [".site-header", ".titlebar", ".rail", ".list-tabs", ".list-tools", ".composer-bar", ".suggestions", ".phone", ".hero-actions", ".answer-actions", ".approval-actions", ".choices", ".site-footer nav", ".docs-nav"];
    const found = [];
    for (const selector of groups) {
      for (const group of document.querySelectorAll(selector)) {
        const boxes = [...group.querySelectorAll("a, button, summary")]
          .filter((element) => element.checkVisibility() && !element.closest("details:not([open]) > nav"))
          .map((element) => ({ element, box: element.getBoundingClientRect() }))
          .filter(({ box }) => box.width > 0 && box.height > 0);
        for (let a = 0; a < boxes.length; a++) {
          for (let b = a + 1; b < boxes.length; b++) {
            const [one, two] = [boxes[a].box, boxes[b].box];
            const x = Math.min(one.right, two.right) - Math.max(one.left, two.left);
            const y = Math.min(one.bottom, two.bottom) - Math.max(one.top, two.top);
            if (x > 1 && y > 1 && !boxes[a].element.contains(boxes[b].element) && !boxes[b].element.contains(boxes[a].element)) {
              found.push(`${selector}: "${boxes[a].element.textContent.trim()}" overlaps "${boxes[b].element.textContent.trim()}"`);
            }
          }
        }
      }
    }
    return found;
  });
}

test("the homepage loads local assets without runtime errors", async ({ page }, testInfo) => {
  const errors = [];
  const failed = [];
  const requests = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("requestfailed", (request) => failed.push(request.url()));
  page.on("request", (request) => requests.push(request.url()));
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Coding agents on your terms");
  await expect(page.getByText(/^Beta \d+\.\d+\.\d+ for macOS, Linux and Windows$/).first()).toBeVisible();
  await expect(page.locator(".turn.asked")).toHaveCount(1);
  for (const [name] of sessions) {
    await openSession(page, name);
    for (const image of await page.locator("img[loading='lazy']:visible").all()) {
      await image.scrollIntoViewIfNeeded();
      await expect.poll(() => image.evaluate((element) => element.complete && element.naturalWidth > 0)).toBe(true);
    }
  }
  expect(errors).toEqual([]);
  expect(failed).toEqual([]);
  expect(requests.every((request) => request.startsWith("http://127.0.0.1:4187/") || /^https:\/\/api\.github\.com\/repos\/moguri-dev\/[\w-]+\/releases\/latest$/.test(request))).toBe(true);
  await page.screenshot({ path: testInfo.outputPath("moguri-home-desktop.png"), animations: "disabled" });
});

test("the header reaches every section with the keyboard", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("main")).toBeFocused();
  const primary = page.getByRole("navigation", { name: "Primary", exact: true });
  await page.locator(".titlebar-link").focus();
  await page.keyboard.press("Enter");
  for (const [name, path, heading] of [["Download", /\/download\/$/, "Download Moguri"], ["User guide", /\/docs\/$/, "Moguri user guide"], ["Developers", /\/developers\/$/, "Developer docs"]]) {
    await primary.getByRole("link", { name, exact: true }).focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
    await expect(primary.getByRole("link", { name, exact: true })).toHaveAttribute("aria-current", "page");
  }
  await primary.getByRole("link", { name: "Features", exact: true }).click();
  await expect(page).toHaveURL(/\/#features$/);
  await expect(page.getByRole("heading", { name: "What works in the beta?" })).toBeInViewport();
});

test("each session opens its own conversation", async ({ page }) => {
  await page.goto("/");
  for (const [name, question] of sessions) {
    await openSession(page, name);
    await expect(sessionList(page).getByRole("link", { name })).toHaveAttribute("aria-current", "true");
    await expect(page.locator("[data-session-title]")).toHaveText(name);
    await expect(page.locator(".turn:visible")).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 2, name: question })).toBeInViewport();
  }
  await page.goBack();
  await expect(page.locator("[data-session-title]")).toHaveText(sessions.at(-2)[0]);
  await page.getByRole("button", { name: "New", exact: true }).click();
  await expect(page.locator(".turn:visible")).toHaveCount(0);
  await expect(page.getByLabel("Ask about Moguri")).toBeFocused();
});

test("typed questions open the matching answer and unknown ones say so", async ({ page }) => {
  await page.goto("/");
  for (const [text, id] of [["how do i install this on my mac", "install"], ["does it work on my phone", "mobile"], ["is my code private?", "data"], ["how much is it", "price"], ["who are you, moguri", "what"], ["can i use my own model", "models"], ["can I run it in a sandbox", "terms"]]) {
    await askMoguri(page, text);
    await expect(page.locator(`#${id}`)).toBeVisible();
    await expect(page.locator(`#${id} h2`)).toHaveText(text);
  }
  await askMoguri(page, "<b>bake</b> a cake");
  await expect(page.getByRole("heading", { level: 2, name: "<b>bake</b> a cake" })).toBeVisible();
  await expect(page.getByText("I don't have an answer for that.")).toBeVisible();
});

test("an approval answered in the TUI or on the phone settles in both", async ({ page }) => {
  await page.goto("/#terminal");
  const terminal = page.getByRole("complementary", { name: "Terminal" });
  const browser = page.getByRole("complementary", { name: "Browser" });
  await expect(terminal.getByText("Approval required: run_command")).toBeVisible();
  await terminal.getByRole("button", { name: "Ctrl+Y approve" }).click();
  await expect(terminal.getByText("Fixed. Every station")).toBeVisible();
  await openSession(page, "Mobile");
  await expect(terminal).toBeHidden();
  await expect(browser.getByText("Fixed. Every station")).toBeVisible();
  await browser.getByRole("button", { name: "Run it again" }).click();
  await browser.getByRole("button", { name: "Deny" }).click();
  await expect(browser.getByText("I couldn't run the tests")).toBeVisible();
  await browser.getByLabel("Message Moguri from the phone").fill("what does it cost");
  await browser.getByRole("button", { name: "Send from the phone" }).click();
  await expect(browser.getByText("Moguri is free and MIT licensed")).toBeVisible();
  await browser.getByRole("button", { name: "Changes" }).click();
  await expect(browser.getByText("src/tides.ts", { exact: true })).toBeVisible();
  await page.getByRole("group", { name: "Panels" }).getByRole("button", { name: "Terminal" }).click();
  await expect(terminal.getByText("Run command / Denied")).toBeVisible();
});

test("the sample project goes from an approval to a merged pull request", async ({ page }) => {
  await page.goto("/");
  await openSession(page, "Fix tide times after clock change");
  const pull = page.getByRole("complementary", { name: "Code change" });
  await expect(pull).toContainText("No pull request yet");
  await page.locator("#tides").getByRole("button", { name: "Allow once" }).click();
  await expect(pull).toContainText("station.timeZone");
  await expect(sessionList(page).getByRole("link", { name: "Fix tide times" })).toContainText("Completed");
  await pull.getByRole("button", { name: "Mark ready for review" }).click();
  await pull.getByRole("button", { name: "Merge" }).click();
  await expect(pull.getByRole("status")).toContainText("Merged");
  await expect(sessionList(page).getByRole("link", { name: "Fix tide times" })).toContainText("Merged");
  await page.locator("#tides").getByRole("link", { name: "Open the subsession" }).click();
  await expect(page.locator("#july")).toBeFocused();
});

test("an external Claude Code session shows as a chat and waits for an answer", async ({ page }) => {
  await page.goto("/");
  const link = sessionList(page).getByRole("link", { name: "Remove duplicate stations" });
  await expect(sessionList(page).getByText("External sessions", { exact: true })).toBeVisible();
  await expect(link).toContainText("Needs your answer");
  await expect(link.locator('img[src="assets/claude.svg"]')).toBeVisible();
  await page.getByRole("link", { name: "Inbox" }).first().click();
  await page.getByRole("list", { name: "Unread" }).getByRole("link", { name: "Claude Code asks which name to keep" }).click();
  const chat = page.locator("#stations");
  await expect(chat.getByRole("button", { name: "Allow this call" })).toBeHidden();
  await chat.getByRole("button", { name: "The shorter name" }).click();
  await expect(chat.getByText("Which name should I keep? The shorter name")).toBeVisible();
  await expect(chat.getByRole("button", { name: "Allow this call" })).toBeFocused();
  await chat.getByRole("button", { name: "Allow this call" }).click();
  await expect(chat.getByText("the station check passes")).toBeVisible();
  await expect(link).toContainText("Terminal session, idle");
  await expect(sessionList(page).getByRole("link", { name: "Fix tide times" })).toContainText("Needs approval");
  await chat.getByRole("button", { name: "Ask again" }).click();
  await chat.getByLabel("Your own answer").fill("<b>Both</b>");
  await chat.getByRole("button", { name: "Send answer" }).click();
  await expect(chat.getByText("Which name should I keep? <b>Both</b>")).toBeVisible();
  await chat.getByRole("button", { name: "Deny" }).click();
  await expect(chat.getByText("I didn't run the station check")).toBeVisible();
  await expect(chat.getByRole("link", { name: "How to turn it on" })).toHaveAttribute("href", /^docs\/sessions#/);
});

test("Follow tells the simulated phone about the external session, and its own choice wins", async ({ page }) => {
  await page.goto("/#tides");
  const follow = page.locator("[data-follow]");
  await expect(follow).toBeHidden();
  await openSession(page, "Remove duplicate stations");
  await expect(follow).toHaveText("Follow");
  await follow.click();
  await expect(follow).toHaveText("Following");
  await page.getByRole("group", { name: "Panels" }).getByRole("button", { name: "Browser" }).click();
  const notice = page.locator("[data-phone-notice]");
  await expect(notice).toHaveText("Remove duplicate stations: needs your answer");
  await page.locator("#stations").getByRole("button", { name: "Don't answer" }).click();
  await page.locator("#stations").getByRole("button", { name: "Allow this call" }).click();
  await expect(notice).toHaveText("Remove duplicate stations: finished");
  await follow.click();
  await expect(notice).toBeHidden();
  await page.getByRole("link", { name: "Settings", exact: true }).click();
  await page.locator("#settings").getByRole("button", { name: "Models" }).click();
  await page.getByLabel("Notify my phone about all external sessions").check();
  await openSession(page, "Remove duplicate stations");
  await expect(follow).toHaveText("Follow");
});

test("the Inbox reads, snoozes and brings back entries, and keeps drafts and scheduled messages", async ({ page }) => {
  await page.goto("/#inbox");
  const inbox = page.locator("#inbox"), group = (name) => inbox.getByRole("list", { name, exact: true });
  await expect(group("Unread").getByRole("listitem")).toHaveCount(4);
  await inbox.getByRole("button", { name: "Mark read: Read before you install" }).click();
  await expect(group("Read").getByRole("listitem")).toHaveCount(1);
  await inbox.getByRole("button", { name: "Mark unread: Read before you install" }).click();
  await expect(group("Read")).toBeHidden();
  await inbox.getByRole("button", { name: "Snooze: Allow npm test" }).click();
  await page.getByRole("dialog", { name: "Snooze until" }).getByRole("button", { name: "Tomorrow" }).click();
  await expect(group("Snoozed")).toContainText("Returns tomorrow at 09:00");
  await inbox.getByRole("button", { name: "Bring back now: Allow npm test" }).click();
  await expect(group("Unread").getByRole("listitem")).toHaveCount(4);
  await group("Unread").getByRole("link", { name: "Allow npm test" }).click();
  await page.locator("#tides").getByRole("button", { name: "Allow once" }).click();
  await page.getByRole("link", { name: "Inbox" }).first().click();
  await expect(group("Unread").getByRole("link", { name: "Merge the tide times pull request" })).toBeVisible();
  await expect(inbox.getByRole("link", { name: "Allow npm test" })).toHaveCount(0);
  const folders = inbox.getByRole("group", { name: "Inbox folders" });
  await folders.getByRole("button", { name: "Drafts 1" }).click();
  await inbox.getByRole("button", { name: "Send later" }).click();
  await expect(folders.getByRole("button", { name: "Scheduled 1" })).toBeFocused();
  await expect(group("Scheduled")).toContainText("sends tomorrow at 09:00");
  await inbox.getByRole("button", { name: "Back to drafts" }).click();
  await inbox.getByRole("button", { name: "Send", exact: true }).click();
  await expect(inbox.getByText("No drafts.")).toBeVisible();
});

test("Ask Moguri changes a setting only after Apply change, and can undo it", async ({ page }) => {
  await page.goto("/#features");
  await page.getByRole("button", { name: "Ask Moguri", exact: true }).click();
  await page.getByRole("button", { name: "Use the light theme" }).click();
  const proposal = page.getByRole("group", { name: "Proposed change to Theme" });
  await expect(proposal).toContainText("Dark");
  await expect(page.locator("html")).not.toHaveAttribute("data-theme", "light");
  await proposal.getByRole("button", { name: "Apply change" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await proposal.getByRole("button", { name: "Undo" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await proposal.getByRole("link", { name: "Open in Settings" }).click();
  await expect(page.locator("[data-theme-mode]")).toBeVisible();
});

test("ideas, a second opinion, the usage limit and starred models work", async ({ page }) => {
  await page.goto("/#ideas");
  await page.getByLabel("New idea").fill("Why do the clocks change?");
  await page.getByRole("button", { name: "Save idea" }).click();
  await expect(page.getByRole("list", { name: "Ideas" }).getByRole("listitem")).toHaveCount(2);
  await page.getByRole("button", { name: "Delete idea: Explain in the help page" }).click();
  await page.getByRole("button", { name: "Start work" }).click();
  await expect(page.getByLabel("Ask about Moguri")).toHaveValue("Why do the clocks change?");
  await page.keyboard.press("Enter");
  await expect(page.locator("#chat")).toBeVisible();
  await openSession(page, "Fix tide times after clock change");
  await page.getByRole("button", { name: "Hand off" }).click();
  await page.getByRole("dialog", { name: "Hand off" }).getByRole("button", { name: "Second opinion" }).click();
  await expect(page.getByText("one hour happens twice")).toBeFocused();
  await openSession(page, "Draft the release notes");
  await page.getByLabel("Continue work when the limit resets").uncheck();
  await expect(page.getByText("This session stops at the limit")).toBeVisible();
  await page.getByRole("button", { name: "Dismiss" }).click();
  await expect(page.getByRole("group", { name: "Usage limit is close" })).toBeHidden();
  await page.getByRole("button", { name: "Model: Kupo" }).click();
  const menu = page.getByRole("dialog", { name: "Model" });
  await menu.getByRole("button", { name: "Star Your own server" }).click();
  await expect(menu.locator("[data-choice]").first()).toContainText("Your own server");
  await menu.getByRole("button", { name: /^Hosted/ }).click();
  await expect(menu.getByLabel("Ultracode")).toBeVisible();
  await menu.getByRole("button", { name: "Star Your own server" }).click();
  await expect(menu.locator("[data-choice]").first()).toContainText("Kupo");
});

test("Code change shows the merged pull request of the current minor release", async ({ page }) => {
  const { version, number } = releases.minorPullRequest;
  await page.goto("/#features");
  await page.getByRole("group", { name: "Panels" }).getByRole("button", { name: "Code change" }).click();
  const pull = page.getByRole("complementary", { name: "Code change" }), tabs = pull.getByRole("group", { name: "Pull requests" });
  await expect(tabs.getByRole("button", { name: `PR #${number}` })).toHaveAttribute("aria-pressed", "true");
  await expect(pull.getByRole("heading", { name: `Release ${version}` })).toBeVisible();
  await expect(pull.getByText("Merged", { exact: true })).toBeVisible();
  await expect(pull.getByRole("link", { name: "View on GitHub" })).toHaveAttribute("href", `https://github.com/${releases.repository}/pull/${number}`);
  await tabs.getByRole("button", { name: "Tide times" }).click();
  await expect(pull).toContainText("No pull request yet");
  await expect(pull.getByRole("heading", { name: `Release ${version}` })).toBeHidden();
});

test("app pages open from the sidebar, by address and with the back button", async ({ page }) => {
  await page.goto("/");
  for (const name of views) {
    await page.getByRole("link", { name }).first().click();
    await expect(page.locator(".view.active")).toBeFocused();
    await expect(page.getByRole("heading", { level: 2, name, exact: true })).toBeVisible();
    await expect(page.locator(".transcript")).toBeHidden();
  }
  await page.goBack();
  await expect(page.locator("#ideas")).toBeVisible();
  await openSession(page, "Features");
  await expect(page.locator("#features")).toBeVisible();
  await expect(page.locator(".view.active")).toHaveCount(0);
  await page.goto("about:blank");
  await page.goto("/#settings");
  await expect(page.locator("#settings")).toBeVisible();
});

test("settings change the page and share the session controls", async ({ page }) => {
  await page.goto("/#settings");
  const settings = page.locator("#settings");
  await settings.getByLabel("Your name").fill("Sam");
  await settings.getByRole("button", { name: "Sessions" }).click();
  await settings.getByLabel("Autonomy").selectOption("Guided");
  await expect(page.getByRole("complementary", { name: "Insights" })).toContainText("Guided");
  await settings.getByRole("button", { name: "Interface" }).click();
  await settings.getByLabel("Theme").selectOption("Light");
  await settings.getByLabel("Palette").selectOption("Ocean");
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(247, 247, 248)");
  await page.getByRole("button", { name: "New", exact: true }).click();
  await expect(page.getByText("What are we working on, Sam?")).toBeVisible();
  await expect(page.getByRole("button", { name: "Autonomy level: Guided" })).toBeVisible();
});

test("the model menu explains Kupo and lists the providers", async ({ page }) => {
  await page.goto("/#features");
  await page.getByRole("button", { name: "Model: Kupo" }).click();
  const menu = page.getByRole("dialog", { name: "Model" });
  await expect(menu).toContainText("Kupo is Moguri's router");
  await menu.getByRole("button", { name: /^Hosted/ }).click();
  await expect(menu.getByRole("list", { name: "Your subscriptions" })).toContainText("Claude CodeCodex");
  await expect(menu.getByRole("list", { name: "API accounts" }).getByRole("listitem")).toHaveCount(11);
  await expect(page.getByRole("complementary", { name: "Insights" })).toContainText("Hosted");
});

test("typing during the intro never mixes with it", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByLabel("Ask about Moguri")).not.toHaveValue("");
  await askMoguri(page, "how do i install this on my mac");
  await expect(page.locator("#install h2")).toHaveText("how do i install this on my mac");
});

test("composer menus open next to their button, close with Escape and add attachments", async ({ page }) => {
  await page.goto("/#terms");
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    for (const name of ["Attach", "Execution environment", "Model", "Autonomy level", "Budget and usage"]) {
      const button = page.locator(".composer-bar").getByRole("button", { name });
      await button.click();
      const menu = page.getByRole("dialog", { name });
      await expect(menu).toBeVisible();
      await expect(button).toHaveAttribute("aria-expanded", "true");
      const [box, anchor] = [await menu.boundingBox(), await button.boundingBox()];
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect(Math.abs(anchor.y - box.y - box.height - 8)).toBeLessThan(2);
      await page.keyboard.press("Escape");
      await expect(menu).toBeHidden();
      await expect(button).toBeFocused();
    }
  }
  await page.getByRole("button", { name: "Attach", exact: true }).click();
  await page.getByRole("dialog", { name: "Attach" }).getByRole("button", { name: "Image" }).click();
  await page.getByRole("button", { name: "Remove tide-chart.png" }).click();
  await expect(page.getByRole("list", { name: "Attachments" }).getByRole("listitem")).toHaveCount(0);
  await page.getByRole("switch", { name: "Agent mode" }).click();
  await expect(page.getByRole("complementary", { name: "Insights" })).toContainText("Read-only");
});

const strictAudit = (page) => async (label) => {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  expect(violations, label).toEqual([]);
};
async function useTheme(page, theme) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#settings");
  await page.locator("#settings").getByRole("button", { name: "Interface" }).click();
  await page.locator("[data-theme-mode]").selectOption(theme);
}
for (const theme of ["dark", "light"]) {
  test(`app pages, settings and profiles meet WCAG AA in the ${theme} theme`, async ({ page }) => {
    const audit = strictAudit(page);
    await useTheme(page, theme);
    for (const palette of ["amber", "ocean", "orchid", "rose", "terminal", "moguri"]) {
      await page.locator("[data-theme-palette]").selectOption(palette);
      await audit(palette);
    }
    for (const name of views.slice(0, -1)) {
      await page.getByRole("link", { name }).first().click();
      await audit(name);
    }
    for (const profile of ["User guide", "Developers"]) {
      await switchProfile(page, profile);
      await audit(profile);
    }
    await page.getByRole("button", { name: "Current profile" }).click();
    await audit("profiles");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Plan usage" }).click();
    await audit("plan usage");
    await page.keyboard.press("Escape");
  });

  test(`panels and the session list meet WCAG AA in the ${theme} theme`, async ({ page }) => {
    const audit = strictAudit(page);
    await useTheme(page, theme);
    for (const name of ["Files", "Plan", "Side chat", "Work item"]) {
      await page.getByRole("group", { name: "Panels" }).getByRole("button", { name }).click();
      await audit(name);
    }
    for (const name of ["Archived", "Issues", "Sessions"]) {
      await page.getByRole("group", { name: "Session list" }).getByRole("button", { name }).click();
      await audit(name);
    }
    await page.getByRole("button", { name: "Search sessions" }).click();
    for (const name of ["Filter sessions", "Order sessions", "Saved filters", "Projects menu"]) {
      await page.getByRole("button", { name }).click();
      await audit(name);
      await page.keyboard.press("Escape");
    }
  });

  test(`the pull request and the composer menus meet WCAG AA in the ${theme} theme`, async ({ page }) => {
    const audit = strictAudit(page);
    await useTheme(page, theme);
    await openSession(page, "Fix tide times after clock change");
    await audit("approval");
    await page.locator("#tides").getByRole("button", { name: "Allow once" }).click();
    await audit("pull request");
    await openSession(page, "Remove duplicate stations");
    await audit("external session");
    await page.locator("#stations").getByRole("button", { name: "The official name" }).click();
    await page.locator("[data-follow]").click();
    await audit("followed session");
    await openSession(page, "Draft the release notes");
    await audit("usage limit");
    await page.getByRole("link", { name: "Inbox" }).first().click();
    await page.locator("#inbox").getByRole("button", { name: /^Snooze: Read before/ }).click();
    await audit("snooze");
    await page.keyboard.press("Escape");
    await openSession(page, "Draft the release notes");
    await page.getByRole("button", { name: "Autonomy level" }).click();
    await audit("menu");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Model:" }).click();
    await page.getByRole("dialog", { name: "Model" }).getByRole("button", { name: /^Hosted/ }).click();
    await audit("providers");
  });
}

test("the session list has archived sessions and issues", async ({ page }) => {
  await page.goto("/#features");
  const tabs = page.getByRole("group", { name: "Session list" });
  await tabs.getByRole("button", { name: "Archived" }).click();
  await expect(sessionList(page).getByRole("link")).toHaveCount(1);
  await openSession(page, "Add station search");
  await expect(page.locator("#station-search")).toBeVisible();
  await tabs.getByRole("button", { name: "Sessions" }).click();
  await sessionList(page).getByRole("button", { name: "Kanban" }).click();
  await expect(tabs.getByRole("button", { name: "Issues" })).toHaveAttribute("aria-pressed", "true");
  await sessionList(page).getByRole("button", { name: "Show moon phases" }).click();
  await expect(page.getByRole("complementary", { name: "Work item" })).toContainText("No session is linked yet");
  await sessionList(page).getByRole("button", { name: "Tide times" }).click();
  await expect(page.getByRole("complementary", { name: "Work item" })).toContainText("In progress");
  await page.goto("about:blank");
  await page.goto("/#station-search");
  await expect(tabs.getByRole("button", { name: "Archived" })).toHaveAttribute("aria-pressed", "true");
  await switchProfile(page, "User guide");
  await tabs.getByRole("button", { name: "Archived" }).click();
  await expect(sessionList(page)).toContainText("No archived sessions in this profile");
});

test("sessions can be searched, filtered, ordered and saved as a filter", async ({ page }) => {
  await page.goto("/#features");
  const links = sessionList(page).getByRole("link");
  await page.getByRole("button", { name: "Search sessions" }).click();
  await page.getByRole("searchbox").fill("july");
  await expect(links).toHaveText([/^Fix tide times/, /^Add a July test/]);
  await page.getByRole("searchbox").fill("nothing like this");
  await expect(sessionList(page).getByRole("status")).toHaveText("No matches");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Search sessions" })).toBeFocused();
  await expect(links).toHaveCount(sessions.length);
  await page.getByRole("button", { name: "Filter sessions" }).click();
  await page.getByRole("dialog", { name: "Filter sessions" }).getByRole("button", { name: "In progress" }).click();
  await page.keyboard.press("Escape");
  await expect(links).toHaveText([/^Draft the release notes/]);
  await page.getByRole("button", { name: "Saved filters" }).click();
  await expect(page.getByRole("button", { name: "Waiting for me" })).toBeFocused();
  await page.getByLabel("Name for the current filter").fill("Still going");
  await page.getByLabel("Name for the current filter").press("Enter");
  await page.getByRole("button", { name: "Reset" }).click();
  await expect(links).toHaveCount(sessions.length);
  await page.getByRole("button", { name: "Saved filters" }).click();
  await page.getByRole("button", { name: "Still going" }).click();
  await expect(links).toHaveCount(1);
  await page.getByRole("button", { name: "Saved filters" }).click();
  await page.getByRole("button", { name: "Latest first" }).click();
  await expect(links.first()).toContainText("Features");
  await page.getByRole("button", { name: "Projects menu" }).click();
  await page.getByRole("button", { name: "Collapse all projects" }).click();
  await expect(links).toHaveCount(0);
});

test("files, plan, side chat and work item open from the rail and follow the session", async ({ page }) => {
  await page.goto("/#features");
  const rail = page.getByRole("group", { name: "Panels" });
  await expect(rail.getByRole("button")).toHaveText(["Terminal", "Browser", "Insights", "Code change", "Files", "Plan", "Side chat", "Work item"]);
  await rail.getByRole("button", { name: "Files" }).click();
  await expect(page.getByRole("complementary", { name: "Files" })).toContainText("station.timeZone");
  await rail.getByRole("button", { name: "Side chat" }).click();
  await page.getByRole("button", { name: "Does anything else use the offset?" }).click();
  await expect(page.getByRole("complementary", { name: "Side chat" })).toContainText("was the only file");
  await rail.getByRole("button", { name: "Plan" }).click();
  const plan = page.getByRole("complementary", { name: "Plan" });
  await expect(plan.getByRole("listitem").filter({ hasText: "Run the tests" })).toContainText("Needs approval");
  await plan.getByRole("button", { name: "Allow once" }).click();
  await expect(plan).not.toContainText("Needs approval", { useInnerText: true });
  await rail.getByRole("button", { name: "Work item" }).click();
  await expect(page.getByRole("complementary", { name: "Work item" })).toContainText("In review");
});

test("switching profile changes the active sessions", async ({ page }) => {
  await page.goto("/");
  await switchProfile(page, "User guide");
  await expect(sessionList(page).getByRole("link")).toHaveText(guideSessions["User guide"].map((name) => new RegExp(`^${name}`)));
  await expect(page.locator("#guide-installation")).toBeVisible();
  await askMoguri(page, "which shortcuts are there");
  await expect(page.locator("#guide-cli")).toBeVisible();
  await switchProfile(page, "Developers");
  await expect(sessionList(page).getByRole("link")).toHaveText([...guideSessions.Developers, ...guideSessions["User guide"]].map((name) => new RegExp(`^${name}`)));
  for (const name of guideSessions.Developers) {
    await openSession(page, name);
    await expect(page.locator(".turn:visible")).toHaveCount(1);
    await expect(page.locator(".turn:visible").getByRole("heading", { name: "In this guide" })).toBeVisible();
  }
  await openSession(page, "Troubleshooting");
  await expect(page.getByRole("button", { name: "Current profile: Developers" })).toBeVisible();
  await page.goto("about:blank");
  await page.goto("/#dev-sdk");
  await expect(page.getByRole("button", { name: "Current profile: Developers" })).toBeVisible();
  await switchProfile(page, "Default");
  await expect(sessionList(page).getByRole("link")).toHaveCount(sessions.length);
});

test("the sidebar bar has plan usage, Ask Moguri and settings, and About keeps the site links", async ({ page }) => {
  await page.goto("/#features");
  await page.getByRole("button", { name: "Plan usage" }).click();
  await expect(page.getByRole("dialog", { name: "Plan usage" }).getByRole("meter")).toHaveCount(4);
  await page.getByRole("dialog", { name: "Plan usage" }).getByRole("button", { name: "Codex" }).click();
  await expect(page.getByRole("dialog", { name: "Plan usage" }).getByRole("meter")).toHaveCount(2);
  await expect(page.locator('[data-menu="plan"]')).toHaveAccessibleName("Plan usage: 10% left");
  await page.getByRole("dialog", { name: "Plan usage" }).getByRole("button", { name: "Work API" }).click();
  await expect(page.getByRole("region", { name: "Work API" })).toContainText("Estimated cost");
  await expect(page.locator('[data-menu="plan"]')).toHaveAccessibleName("Plan usage: No plan limit");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Ask Moguri", exact: true }).click();
  await expect(page.getByText("Ask Moguri anything")).toBeVisible();
  await expect(page.getByLabel("Ask about Moguri")).toBeFocused();
  await page.getByRole("link", { name: "Settings", exact: true }).click();
  await page.getByRole("button", { name: "About" }).click();
  await expect(page.getByRole("navigation", { name: "Footer" }).getByRole("link", { name: "Privacy and cookies" })).toBeVisible();
});

test("a newer release replaces the version and every download link without a deploy", async ({ page }) => {
  const built = releases.releases[0].version;
  await page.goto("/download/");
  const files = await page.locator(`a[href*="moguri-dev/moguri/releases/download/v${built}/"]`).evaluateAll((links) => links.map((link) => link.href.split("/").pop()));
  await github(page, releaseAnswer("99.1.0", files.map((name) => name.replace(built, "99.1.0"))));
  await page.reload();
  await expect(page.getByRole("heading", { name: "Moguri 99.1.0" })).toBeVisible();
  await expect(page.getByText("Published 2030-01-02")).toBeVisible();
  await expect(page.getByRole("link", { name: "Download for macOS" })).toHaveAttribute("href", "https://github.com/moguri-dev/moguri/releases/download/v99.1.0/Moguri-99.1.0-macos-arm64.dmg");
  await expect(page.locator(`a[href*="moguri-dev/moguri/releases/download/v${built}/"]`)).toHaveCount(0);
  await expect(page.locator("main")).toContainText("sudo apt install ./Moguri-99.1.0-linux-x64.deb");
  await page.goto("/");
  await expect(page.locator(".titlebar .status")).toHaveText("Beta 99.1.0 for macOS, Linux and Windows");
});

for (const [name, answer] of [["is still uploading", releaseAnswer("99.1.0")], ["can't be read", { status: 403, json: {} }], ["is older", releaseAnswer("0.1.0")]]) {
  test(`the built release stays when the latest one ${name}`, async ({ page }) => {
    await github(page, answer);
    const checked = page.waitForResponse("https://api.github.com/repos/moguri-dev/moguri/releases/latest");
    await page.goto("/download/");
    await checked;
    const { version } = releases.releases[0];
    await expect(page.getByRole("heading", { name: `Moguri ${version}`, exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Download for macOS" })).toHaveAttribute("href", new RegExp(`/v${version}/Moguri-${version}-macos`));
  });
}

test("small screens open sessions and panels from symbols and close them with Escape", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/");
  const menu = page.getByRole("button", { name: "Menu", exact: true });
  await menu.click();
  await page.keyboard.press("Escape");
  await expect(sessionList(page)).toBeHidden();
  await expect(menu).toBeFocused();
  const toggle = page.getByRole("group", { name: "Panels" }).getByRole("button", { name: "Browser" });
  await toggle.click();
  await expect(page.getByRole("group", { name: "Simulated phone" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("group", { name: "Simulated phone" })).toBeHidden();
  await expect(toggle).toBeFocused();
});

test("docs sidebars open on wide screens, collapse on small ones and work with a keyboard", async ({ page }) => {
  await page.goto("/docs/settings/general");
  const guideMenu = page.locator("details.docs-menu").first();
  await expect(guideMenu).toHaveAttribute("open", "");
  await expect(page.getByRole("navigation", { name: "Settings pages" }).getByRole("link", { name: "General", exact: true })).toHaveAttribute("aria-current", "page");
  await page.getByRole("navigation", { name: "Settings pages" }).getByRole("link", { name: "Voice dictation", exact: true }).click();
  await expect(page).toHaveURL(/\/docs\/settings\/voice-dictation$/);
  await page.getByRole("navigation", { name: "On this page" }).getByRole("link").first().click();
  await expect(page).toHaveURL(/#[\w-]+$/);

  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/docs/");
  const summary = page.locator("details.docs-menu > summary");
  await expect(page.locator("details.docs-menu")).not.toHaveAttribute("open", "");
  await summary.focus();
  await summary.press("Enter");
  await expect(page.locator("details.docs-menu")).toHaveAttribute("open", "");
  await page.getByRole("navigation", { name: "User guide" }).getByRole("link", { name: "Installation", exact: true }).click();
  await expect(page).toHaveURL(/\/docs\/installation$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Installing, upgrading and removing Moguri");
});

test("the user guide's in-page navigation and questions work with a keyboard", async ({ page }) => {
  await page.goto("/docs/");
  await page.getByRole("navigation", { name: "On this page" }).getByRole("link", { name: "Session controls", exact: true }).click();
  await expect(page).toHaveURL(/\/docs\/#controls$/);
  await expect(page.getByRole("heading", { name: "Session controls", exact: true })).toBeInViewport();
  const question = page.getByText("Is remote execution sandboxed?", { exact: true });
  await question.focus();
  await page.keyboard.press("Enter");
  await expect(question.locator("..")).toHaveAttribute("open", "");
});

test("the download page offers the latest release and is honest about first launch", async ({ page }) => {
  const [latest] = releases.releases;
  await page.goto("/download/");
  await expect(page.getByRole("heading", { name: `Moguri ${latest.version}` })).toBeVisible();
  for (const [system, file] of [["macOS", "macos-arm64.dmg"], ["Linux", "linux-x64.deb"], ["Windows", "windows-x64.exe"]]) {
    await expect(page.getByRole("link", { name: `Download for ${system}` })).toHaveAttribute("href", `https://github.com/${releases.repository}/releases/download/v${latest.version}/Moguri-${latest.version}-${file}`);
  }
  for (const name of ["Install on macOS", "Install on Linux"]) {
    await expect(page.getByRole("region", { name }).getByText("brew install --cask mbianchidev/tap/moguri", { exact: true })).toBeVisible();
  }
  await expect(page.getByText("shasum -a 256 --check --ignore-missing SHA256SUMS")).toBeVisible();
  await expect(page.getByRole("link", { name: "Apple's guidance for opening apps that aren't notarized" })).toHaveAttribute("href", "https://support.apple.com/en-us/102445");
  for (const name of ["Install on Linux", "Install on Windows", "Install on macOS"]) {
    await page.getByRole("navigation", { name: "On this page" }).getByRole("link", { name }).click();
    await expect(page.getByRole("heading", { name })).toBeInViewport();
  }
  await page.getByRole("link", { name: "macOS launch troubleshooting" }).click();
  await expect(page).toHaveURL(/\/docs\/installation#macos-launch-troubleshooting$/);
  await expect(page.getByRole("heading", { name: "macOS launch troubleshooting" })).toBeInViewport();
});

test("synced documents link their source and unpublished upstream files on GitHub", async ({ page }) => {
  await page.goto("/docs/installation");
  await expect(page.getByRole("link", { name: "View source on GitHub" })).toHaveAttribute("href", `https://github.com/${source.repository}/blob/${source.commit}/docs/installation.md`);
  await expect(page.locator(`.docs-content a[href^="https://github.com/${source.repository}/blob/${source.commit}/"]`).first()).toBeVisible();
  await page.goto("/#settings");
  await page.getByRole("button", { name: "About" }).click();
  await page.getByRole("navigation", { name: "Footer" }).getByRole("link", { name: "Source code" }).click();
  await expect(page).toHaveURL(/\/developers\/#source$/);
  await expect(page.getByRole("heading", { name: "Source code" })).toBeInViewport();
  await expect(page.locator("#source").getByRole("link", { name: "moguri-dev/moguri", exact: true })).toHaveAttribute("href", "https://github.com/moguri-dev/moguri");
});

for (const width of [320, 375, 767, 768, 1024, 1440, 2560]) {
  test(`pages fit a ${width}px viewport without overlapping controls`, async ({ page }, testInfo) => {
    test.setTimeout(width <= 375 ? 180_000 : 60_000);
    await page.setViewportSize({ width, height: 900 });
    for (const path of width === 320 ? [...pages, "/404.html"] : representative) {
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      const dimensions = await page.evaluate(() => ({ content: document.documentElement.scrollWidth, viewport: innerWidth }));
      expect(dimensions.content, path).toBeLessThanOrEqual(dimensions.viewport);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect(await overlaps(page), path).toEqual([]);
      for (const table of await page.locator(".docs-table").all()) {
        if (await table.evaluate((element) => element.scrollWidth > element.clientWidth)) {
          await expect(table).toHaveAttribute("tabindex", "0");
        }
      }
      if (path === "/" && width === 375) {
        for (const [name] of sessions) {
          await openSession(page, name);
          expect(await overlaps(page), name).toEqual([]);
          expect(await page.locator(".transcript").evaluate((element) => element.scrollWidth - element.clientWidth), name).toBe(0);
          expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
        }
        await page.screenshot({ path: testInfo.outputPath("moguri-home-mobile.png"), animations: "disabled" });
      }
    }
  });
}

test("all content and navigation remain available without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.goto("http://127.0.0.1:4187/");
    await expect(page.locator(".composer")).toBeHidden();
    for (const turn of await page.locator(".turn").all()) await expect(turn).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Footer" })).toBeVisible();
    await page.locator(".choice", { hasText: "Remote host" }).click();
    await expect(page.locator(".contract dd:visible").first()).toContainText("SSH machine you own");
    await page.getByRole("navigation", { name: "Primary", exact: true }).getByRole("link", { name: "User guide", exact: true }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Moguri user guide");
    await page.locator("details.docs-menu > summary").click();
    await page.getByRole("navigation", { name: "User guide" }).getByRole("link", { name: "Settings reference" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Settings reference");
  } finally {
    await context.close();
  }
});

test("reduced motion shows the first answer at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator("#what")).toBeVisible();
  await expect(page.locator(".arriving")).toHaveCount(0);
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe("auto");
});

test("the first question types itself and any key skips to the answer", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Shift");
  await expect(page.locator("#what")).toBeVisible();
  await expect(page.getByLabel("Ask about Moguri")).toHaveValue("");
});

for (const path of [...pages, "/404.html"]) {
  test(`${path} meets automated WCAG AA checks`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    const audit = () => new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    expect((await audit()).violations).toEqual([]);
    if (path === "/") {
      test.setTimeout(60_000);
      for (const [name] of sessions) {
        await openSession(page, name);
        expect((await audit()).violations).toEqual([]);
      }
    }
  });
}

test("small-screen layouts meet automated WCAG AA checks", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 375, height: 800 });
  for (const path of ["/", "/download/", "/docs/", "/docs/settings/general", "/developers/"]) {
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    expect(violations, path).toEqual([]);
  }
});

test("the preview serves correct errors and never publishes source files", async ({ request }) => {
  const home = await request.head("/");
  expect(home.status()).toBe(200);
  expect(await home.body()).toHaveLength(0);
  expect(home.headers()["content-type"]).toContain("text/html");
  const directory = await request.get("/docs?topic=models", { maxRedirects: 0 });
  expect(directory.status()).toBe(301);
  expect(directory.headers().location).toBe("/docs/?topic=models");
  for (const path of ["/docs/settings/", "/docs/settings/general", "/docs/settings/general.html"]) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).toBe(200);
    expect(response.headers()["content-type"], path).toContain("text/html");
  }
  expect(await (await request.get("/docs/settings/general")).text()).toContain("<h1>General</h1>");
  for (const path of ["/not-a-page", "/docs/settings/general/", "/assets", "/docs/index.html/", "/missing/nested/page", "/package.json", "/README.md", "/docs/development.md", "/docs/layout.html", "/docs/usage/getting-started.md", "/vendor/moguri/SOURCE.json", "/vendor/moguri/docs/installation.md", "/data/releases.json", "/scripts/catalogue.mjs", "/.git/config", "/tests/site.test.mjs", "/%2e%2e%2fpackage.json"]) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(404);
    expect(await response.text()).toContain("<h1>Page not found</h1>");
  }
  expect((await request.get("/%E0%A4%A")).status()).toBe(400);
  expect((await request.get("/%00")).status()).toBe(400);
  const unsupported = await request.post("/");
  expect(unsupported.status()).toBe(405);
  expect(unsupported.headers().allow).toBe("GET, HEAD");
});

test("the session controls explain each choice with a mouse or keyboard", async ({ page }) => {
  await page.goto("/#terms");
  const form = page.getByRole("form", { name: "Example session controls" });
  const contract = page.locator(".contract dd:visible");
  await expect(contract).toHaveCount(4);
  await expect(contract.nth(2)).toContainText("Shell commands");
  await form.getByRole("radio", { name: "Sandbox" }).check();
  await expect(contract.nth(0)).toContainText("SendBox VM");
  await form.getByRole("radio", { name: "Manual" }).focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(form.getByRole("radio", { name: "Autonomous" })).toBeChecked();
  await expect(contract.nth(2)).toContainText("No tool or command");
  await expect(contract).toHaveCount(4);
  const insights = page.getByRole("complementary", { name: "Insights" });
  await expect(insights).toContainText("Autonomous");
  await choose(page, "Execution environment", "Remote host");
  await expect(contract.nth(0)).toContainText("SSH machine you own");
  await expect(insights).toContainText("Remote host");
});

test("approving the install command copies it", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/#install");
  const approval = page.locator("[data-approval]");
  await approval.getByRole("button", { name: "Deny" }).click();
  await expect(approval.getByRole("status")).toHaveText("Denied. Nothing ran.");
  await approval.getByRole("button", { name: "Allow once" }).click();
  await expect(approval.getByRole("status")).toContainText("Copied");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("brew install --cask mbianchidev/tap/moguri");
  await choose(page, "Autonomy level", "Autonomous");
  await expect(approval).toContainText("allowed without asking");
});

test("real app screenshots load responsively and open at full size", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 900 });
  await page.goto("/");
  const links = page.locator(".screenshot-link");
  await expect(links).toHaveCount(9);
  const hero = page.locator(".hero-shot img");
  await expect.poll(() => hero.evaluate((image) => image.currentSrc)).toContain("moguri-approval-narrow.webp");
  // Asked questions move to the end of the conversation, so find each screenshot by its address.
  for (const href of await links.evaluateAll((elements) => elements.map((element) => element.getAttribute("href")))) {
    const link = page.locator(`.screenshot-link[href="${href}"]`);
    const image = link.locator("img");
    await expect(image).toHaveAttribute("alt", /.{60,}/);
    const size = [Number(await image.getAttribute("width")), Number(await image.getAttribute("height"))];
    const response = await page.request.get(await link.getAttribute("href"));
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("image/png");
    const bytes = await response.body();
    expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual(size);
    const id = await link.evaluate((element) => element.closest(".turn").id);
    if (!await link.isVisible()) await page.goto(`/#${id}`);
    await expect(link).toBeVisible();
    await image.scrollIntoViewIfNeeded();
    await expect.poll(() => image.evaluate((element) => element.complete && element.naturalWidth > 0)).toBe(true);
    expect(await image.evaluate((element) => element.currentSrc)).toMatch(/\.webp$/);
    await link.focus();
    await expect(link).toBeFocused();
  }
  await page.goto("/#features");
  await page.locator(".showcase .screenshot-link").first().press("Enter");
  await expect(page).toHaveURL(/\/assets\/screenshots\/moguri-code-change\.png$/);
});
