// The homepage as a Moguri session. Every answer is already in the HTML: without this script the whole
// conversation is visible. The "js" class, set before first paint, hides the questions nobody asked yet.
const page = document.documentElement;
page.classList.add("js");

function startSession() {
  const find = (selector, parent = document) => {
    const element = parent.querySelector(selector);
    if (!element) throw new Error(`The Moguri session is missing ${selector}.`);
    return element;
  };
  const transcript = find(".transcript");
  const list = find(".turns");
  const composer = find(".composer");
  const prompt = find("#prompt");
  const state = find("[data-state]");
  const announce = find("[data-announce]");
  const next = find(".next");
  const suggestions = find(".suggestions");
  const sidebar = find("#sidebar");
  const menu = find(".menu-button");
  const fresh = find(".new-session");
  const count = find('[data-value="questions"]');
  const unknown = find("#unknown-turn");
  const turns = [...list.querySelectorAll(".turn")];
  const byId = new Map(turns.map((turn) => [turn.id, turn]));
  const title = (turn) => find("h2", turn);
  const sessionLink = (name) => find(`[data-open-session="${name}"]`);
  const sessionName = (name) => find(".session-name", sessionLink(name)).textContent;
  const heading = find("[data-session-title]");
  const main = find("#main");
  const views = new Map([...main.querySelectorAll(".view")].map((view) => [view.id, view]));
  const closeView = () => {
    delete main.dataset.view;
    views.forEach((view) => view.classList.remove("active"));
  };
  const markCurrent = (link) => {
    sidebar.querySelectorAll("[aria-current]").forEach((item) => item.removeAttribute("aria-current"));
    link?.setAttribute("aria-current", "true");
    link?.scrollIntoView({ block: "nearest" });
  };
  const questions = new Map(turns.map((turn) => [turn, title(turn).textContent]));
  // A profile shows its own folders of sessions. Opening a session from another profile switches to it.
  let profile = "default";
  const profilesOf = (name) => sessionLink(name).closest("[data-profiles]").dataset.profiles.split(" ");
  const inProfile = (turn) => profilesOf(turn.dataset.session).includes(profile);
  // The session list: its tab, search words, status filters and order.
  const filters = { list: "sessions", search: "", statuses: [], order: "default" };
  const folders = [...sidebar.querySelectorAll("[data-profiles]")];
  const rows = new Map(folders.map((folder) => [find("ul", folder), [...find("ul", folder).children]]));
  const promptedAt = new Map();
  const statusOf = (link) => {
    const text = find("small", link).textContent;
    if (/^Needs/.test(text)) return "attention";
    if (/^Waiting/.test(text)) return "progress";
    return text === "Active" && !link.classList.contains("opened") ? "new" : "finished";
  };
  const filtering = () => Boolean(filters.search || filters.statuses.length);
  const showList = () => {
    const words = filters.search.toLowerCase();
    let shown = 0;
    for (const folder of folders) {
      const open = folder.dataset.profiles.split(" ").includes(profile) && (folder.dataset.list ?? "sessions") === filters.list;
      const project = find("summary", folder).textContent.toLowerCase().includes(words);
      let matches = 0;
      // Children come first, so a parent stays visible above a match.
      for (const item of [...folder.querySelectorAll("li")].reverse()) {
        const link = item.querySelector("[data-open-session]");
        const own = (project || find(".session-name", item).textContent.toLowerCase().includes(words))
          && (!filters.statuses.length || Boolean(link && filters.statuses.includes(statusOf(link))));
        item.hidden = !own && !item.querySelector("li:not([hidden])");
        if (own) matches += 1;
      }
      folder.hidden = !open || !matches;
      if (open) shown += matches;
    }
    for (const [parent, items] of rows) {
      const time = (item) => promptedAt.get(item.querySelector("[data-open-session]")?.dataset.openSession) ?? 0;
      const sorted = filters.order === "default" ? items : [...items].sort((a, b) => time(b) - time(a));
      if (filters.order === "oldest") sorted.reverse();
      if (sorted.some((item, index) => parent.children[index] !== item)) parent.replaceChildren(...sorted);
    }
    find("[data-list-status]").textContent = filtering() ? (shown ? `${shown} found` : "No matches") : shown ? "" : `No ${filters.list === "issues" ? "issues" : "archived sessions"} in this profile`;
    find("[data-list-reset]").hidden = !filters.statuses.length && filters.order === "default";
    const press = (selector, on) => sidebar.querySelectorAll(selector).forEach((button) => button.setAttribute("aria-pressed", String(on(button.dataset))));
    press("[data-list-tab]", ({ listTab }) => listTab === filters.list);
    press("[data-status]", ({ status }) => filters.statuses.includes(status));
    press("[data-order]", ({ order }) => order === filters.order);
    find("[data-save-filter]").hidden = !filtering() && filters.order === "default";
  };
  const setFilters = (change) => {
    Object.assign(filters, change);
    find("#session-search").value = filters.search;
    if (filters.search) setSearch(true);
    showList();
  };
  const setSearch = (open) => {
    find("#session-search").hidden = !open;
    find("[data-search-toggle]").setAttribute("aria-expanded", String(open));
  };
  const setProfile = (name) => {
    profile = name;
    sidebar.dataset.profile = name;
    showList();
    sidebar.querySelectorAll("[data-profile]").forEach((option) => option.setAttribute("aria-checked", String(option.dataset.profile === name)));
    const label = find(`button[data-profile="${name}"] .choice-name`).textContent;
    find("[data-profile-name]").textContent = label;
    find('[data-menu="profile"]').setAttribute("aria-label", `Current profile: ${label}`);
  };
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  const small = window.matchMedia("(max-width: 63.99rem)");
  let current;
  let blankTitle = "New session";
  const demoState = { sample: "pending", external: "pending", question: "pending", pull: "draft" };
  let questionCount = 0;
  let working;
  let intro;

  // A menu opens on the side of its button with more room.
  const place = (popover, trigger) => {
    const box = trigger.getBoundingClientRect();
    const width = Math.min(320, innerWidth - 16);
    const below = box.bottom < innerHeight / 2;
    popover.style.top = below ? `${box.bottom + 4}px` : "auto";
    popover.style.bottom = below ? "auto" : `${innerHeight - box.top + 8}px`;
    popover.style.left = `${Math.max(8, Math.min(box.left, innerWidth - width - 8))}px`;
  };
  const scrollTo = (turn, smooth = true) => {
    transcript.scrollTo({ top: turn.offsetTop, behavior: smooth && !calm.matches ? "smooth" : "instant" });
  };

  // Terminal, Browser and Insights share the right-hand panel. On small screens it covers the conversation.
  const wide = window.matchMedia("(min-width: 80rem)");
  const workspace = find(".workspace");
  const panels = new Map([...document.querySelectorAll(".panel")].map((panel) => [panel.id.replace("panel-", ""), panel]));
  const toggles = [...document.querySelectorAll("[data-panel-toggle]")];
  const panelFor = { terminal: "terminal", mobile: "browser", tides: "pr" };
  let panelOpener;
  const openPanel = (name) => {
    for (const [key, panel] of panels) panel.hidden = key !== name;
    for (const toggle of toggles) toggle.setAttribute("aria-expanded", String(toggle.dataset.panelToggle === name));
    if (name) workspace.dataset.panel = name;
    else delete workspace.dataset.panel;
  };
  const closePanel = () => {
    openPanel();
    if (panelOpener?.checkVisibility()) panelOpener.focus();
  };
  // Code change shows the sample project's pull request, or the one that released the current minor version of Moguri.
  const sampleSessions = ["tides", "july", "notes", "stations", "station-search"];
  const prTabs = [...document.querySelectorAll("[data-pr-tab]")];
  const showPull = (name) => {
    for (const tab of prTabs) tab.setAttribute("aria-pressed", String(tab.dataset.prTab === name));
    for (const view of document.querySelectorAll("[data-pr-view]")) view.hidden = view.dataset.prView !== name;
  };
  for (const tab of prTabs) tab.addEventListener("click", () => showPull(tab.dataset.prTab));
  const openPanelFrom = (name, opener) => {
    panelOpener = opener;
    openPanel(name);
    if (!wide.matches) find("[data-close-panel]", panels.get(name)).focus();
  };
  for (const toggle of toggles) {
    toggle.addEventListener("click", () => {
      if (toggle.getAttribute("aria-expanded") === "true") closePanel();
      else openPanelFrom(toggle.dataset.panelToggle, toggle);
    });
  }
  document.querySelectorAll("[data-close-panel]").forEach((button) => button.addEventListener("click", closePanel));
  document.querySelectorAll("[data-open-panel]").forEach((button) => {
    button.hidden = false;
    button.addEventListener("click", () => {
      if (button.dataset.openPanel === "pr") showPull("sample");
      openPanelFrom(button.dataset.openPanel, button);
    });
  });
  wide.addEventListener("change", () => openPanel(wide.matches ? "insights" : undefined));

  const setMenu = (open) => {
    sidebar.classList.toggle("open", open);
    menu.setAttribute("aria-expanded", String(open));
  };

  // Unasked questions from this session come first, then the first question of sessions nobody opened.
  const suggest = () => {
    const open = turns.filter((turn) => !turn.classList.contains("asked"));
    const here = open.filter((turn) => turn.dataset.session === current);
    const others = open.filter((turn) => turn.dataset.session !== current && inProfile(turn) && sessionLink(turn.dataset.session).hash === `#${turn.id}`);
    suggestions.replaceChildren(...[...here, ...others].slice(0, 3).map((turn) => {
      const link = document.createElement("a");
      link.href = `#${turn.id}`;
      link.textContent = questions.get(turn);
      return link;
    }));
    next.hidden = suggestions.childElementCount === 0;
  };

  // The title bar repeats what the sidebar says about a session that is waiting.
  const showState = () => {
    if (state.classList.contains("running")) return;
    const text = current ? find("small", sessionLink(current)).textContent : "";
    const waiting = /^(Needs|Waiting)/.test(text);
    state.textContent = waiting ? text : "Completed";
    state.classList.toggle("waiting", waiting);
  };

  const status = (name, text, attention = false) => {
    const link = sessionLink(name);
    link.classList.toggle("attention", attention);
    find("small", link).textContent = text;
    showList();
    showState();
  };

  // Follow: this session's own choice wins over the switch in Settings. Following puts a notice on the simulated phone.
  const follow = find("[data-follow]");
  const followAll = find("[data-follow-all]");
  let followed;
  const following = () => followed ?? followAll.checked;
  const showFollow = () => {
    const on = following();
    follow.hidden = current !== "stations";
    follow.setAttribute("aria-pressed", String(on));
    find("span", follow).textContent = on ? "Following" : "Follow";
    follow.title = on ? "Your phone is told when this session needs you, finishes or fails. Press to stop." : "Tells your paired phone when this session needs you, finishes or fails.";
    const notice = find("[data-phone-notice]");
    notice.hidden = !on;
    notice.textContent = on ? `${sessionName("stations")}: ${find("small", sessionLink("stations")).textContent.startsWith("Needs") ? "needs your answer" : "finished"}` : "";
  };
  follow.addEventListener("click", () => {
    followed = !following();
    showFollow();
    announce.textContent = followed ? "Your phone is told about this session." : "Your phone is no longer told about this session.";
  });
  followAll.addEventListener("change", () => showFollow());

  // The Inbox shows what still waits. Reading or snoozing an entry moves it, and an entry that was dealt with leaves.
  const mails = [...document.querySelectorAll("[data-mail]")];
  const mailState = new Map(mails.map((mail) => [mail, { place: "unread", note: "" }]));
  const mailNote = new Map(mails.map((mail) => [mail, find("small", mail).textContent]));
  const downloads = () => /^Needs/.test(find("small", sessionLink("downloads")).textContent);
  const mailWaits = {
    question: () => demoState.question === "pending",
    call: () => demoState.question !== "pending" && demoState.external === "pending",
    test: () => demoState.sample === "pending",
    pull: () => demoState.sample === "allowed" && demoState.pull !== "merged",
    install: downloads,
    warnings: () => true,
  };
  const showInbox = () => {
    for (const mail of mails) {
      const waits = mailWaits[mail.dataset.mail]();
      // An entry that comes back is new again.
      if (!waits) mailState.set(mail, { place: "unread", note: "" });
      const { place, note } = mailState.get(mail);
      mail.hidden = !waits;
      find(`[data-mail-list="${place}"]`).append(mail);
      find("small", mail).textContent = note || mailNote.get(mail);
      const name = find("strong", mail).textContent;
      const read = find("[data-mail-read]", mail);
      read.title = place === "unread" ? "Mark read" : place === "read" ? "Mark unread" : "Bring back now";
      read.setAttribute("aria-label", `${read.title}: ${name}`);
      read.dataset.place = place;
      const snooze = find("[data-mail-snooze]", mail);
      snooze.hidden = place === "snoozed";
      snooze.setAttribute("aria-label", `Snooze: ${name}`);
    }
    const shown = (place) => mails.filter((mail) => !mail.hidden && mailState.get(mail).place === place).length;
    for (const group of document.querySelectorAll("[data-mail-group]")) group.hidden = !shown(group.dataset.mailGroup);
    find("[data-mail-empty]").hidden = shown("unread") > 0;
    find('[data-folder-count="inbox"]').textContent = shown("unread") || "";
    find(".app-nav .unread").hidden = !shown("unread");
  };
  const moveMail = (mail, place, note = "") => {
    mailState.set(mail, { place, note });
    showInbox();
  };
  let snoozing;
  const snoozeMenu = find("#menu-snooze");
  for (const mail of mails) {
    find("a", mail).addEventListener("click", () => moveMail(mail, "read"));
    find("[data-mail-read]", mail).addEventListener("click", ({ currentTarget }) => {
      moveMail(mail, mailState.get(mail).place === "unread" ? "read" : "unread");
      currentTarget.focus();
    });
    find("[data-mail-snooze]", mail).addEventListener("click", ({ currentTarget }) => {
      snoozing = mail;
      place(snoozeMenu, currentTarget);
      snoozeMenu.showPopover();
    });
  }
  snoozeMenu.addEventListener("toggle", ({ newState }) => {
    find("[data-mail-snooze]", snoozing).setAttribute("aria-expanded", String(newState === "open"));
    if (newState === "open") find("button", snoozeMenu).focus();
  });
  snoozeMenu.querySelectorAll("[data-snooze]").forEach((option) => option.addEventListener("click", () => {
    snoozeMenu.hidePopover();
    moveMail(snoozing, "snoozed", option.dataset.snooze);
    find("[data-mail-read]", snoozing).focus();
    announce.textContent = option.dataset.snooze;
  }));

  const folderPages = [...document.querySelectorAll("[data-folder-page]")];
  const draft = find("[data-draft]");
  const showFolder = (name) => {
    document.querySelectorAll("[data-folder]").forEach((tab) => tab.setAttribute("aria-pressed", String(tab.dataset.folder === name)));
    for (const folder of folderPages) {
      folder.hidden = folder.dataset.folderPage !== name;
      if (folder.dataset.folderPage === "inbox") continue;
      const count = folder.querySelectorAll("li").length;
      find("[data-folder-empty]", folder).hidden = count > 0;
      find(`[data-folder-count="${folder.dataset.folderPage}"]`).textContent = count || "";
    }
  };
  document.querySelectorAll("[data-folder]").forEach((tab) => tab.addEventListener("click", () => showFolder(tab.dataset.folder)));
  draft.querySelectorAll("[data-draft-to]").forEach((button) => button.addEventListener("click", () => {
    const { draftTo } = button.dataset;
    if (draftTo === "sent") {
      draft.remove();
      announce.textContent = "Sent.";
      showFolder("drafts");
    } else {
      const later = draftTo === "scheduled";
      find(`[data-folder-page="${draftTo}"] ul`).append(draft);
      find("[data-draft-note]", draft).textContent = `Fix tide times after clock change${later ? ", sends tomorrow at 09:00" : ""}`;
      button.textContent = later ? "Back to drafts" : "Send later";
      button.dataset.draftTo = later ? "drafts" : "scheduled";
      announce.textContent = later ? "Scheduled for tomorrow at 09:00." : "Back in Drafts.";
      showFolder(draftTo);
    }
    find(`[data-folder="${draftTo === "sent" ? "drafts" : draftTo}"]`).focus();
  }));
  showFolder("inbox");

  const openSession = (name) => {
    current = name;
    find("[data-starters]").hidden = true;
    showFollow();
    showPull(sampleSessions.includes(name) ? "sample" : "release");
    if (name && !profilesOf(name).includes(profile)) setProfile(profilesOf(name)[0]);
    closeView();
    markCurrent(name && sessionLink(name));
    if (name) {
      const link = sessionLink(name);
      link.classList.add("opened");
      const { list: tab = "sessions" } = link.closest("[data-profiles]").dataset;
      if (filters.list !== "issues") filters.list = tab;
      showList();
      if (name === "warnings") status(name, "Read");
    }
    heading.textContent = name ? sessionName(name) : blankTitle;
    list.querySelectorAll(".turn").forEach((turn) => turn.classList.toggle("elsewhere", turn.dataset.session !== (name ?? "")));
    main.classList.toggle("empty", !name && !list.querySelector(".turn:not(.elsewhere)"));
    suggest();
    showState();
  };

  // Dashboard, Inbox, Settings and the other app pages replace the conversation.
  const showView = (name) => {
    settle();
    closeView();
    const view = views.get(name);
    main.dataset.view = name;
    view.classList.add("active");
    markCurrent(find(`[data-open-view="${name}"]`));
    setMenu(false);
    view.scrollTop = 0;
    view.focus({ preventScroll: true });
  };

  const add = (turn, text) => {
    if (questions.has(turn)) title(turn).textContent = text ?? questions.get(turn);
    else turn.dataset.session = current ?? "";
    turn.classList.add("asked");
    promptedAt.set(turn.dataset.session, questionCount + 1);
    list.append(turn);
    questionCount += 1;
    count.textContent = String(questionCount);
  };

  const settle = () => {
    clearTimeout(working);
    list.querySelectorAll(".arriving").forEach((turn) => turn.classList.remove("arriving"));
    state.classList.remove("running");
    showState();
  };

  const show = (turn, { focus = true, smooth = true } = {}) => {
    openSession(turn.dataset.session || undefined);
    setMenu(false);
    if (focus) turn.focus({ preventScroll: true });
    scrollTo(turn, smooth);
  };

  const ask = (turn, { text, focus = true, animate = true } = {}) => {
    settle();
    if (text !== undefined || !turn.classList.contains("asked")) {
      add(turn, text);
      if (animate && !calm.matches) {
        turn.classList.add("arriving");
        state.textContent = "Running";
        state.classList.remove("waiting");
        state.classList.add("running");
        working = setTimeout(settle, 1400);
      }
      announce.textContent = `Moguri answered: ${title(turn).textContent}`;
    }
    show(turn, { focus, smooth: animate });
    const panel = panelFor[turn.id];
    if (panel && wide.matches) openPanel(panel);
  };

  const wordsOf = (text) => text.toLowerCase().replace(/['\u2019]/g, "").match(/[a-z0-9]+/g) ?? [];
  // Words that appear in most questions say nothing about the topic, so they only break ties.
  const common = new Set(["what", "why", "who", "where", "can", "do", "use", "go", "get", "run", "work", "works", "moguri", "agent", "agents", "about", "set", "ask", "start", "app", "send", "code", "stop"]);
  const vocabulary = new Map(turns.map((turn) => [turn, new Set(wordsOf(turn.dataset.words))]));
  const match = (text) => {
    const exact = turns.find((turn) => wordsOf(questions.get(turn)).join(" ") === wordsOf(text).join(" "));
    if (exact) return exact;
    let best;
    let bestScore = 0;
    // Answers from the open profile win a tie.
    for (const [turn, words] of [...vocabulary].sort(([a], [b]) => inProfile(b) - inProfile(a))) {
      const score = [...new Set(wordsOf(text))].reduce((sum, word) => sum + (words.has(word) ? (common.has(word) ? 1 : 5) : 0), 0);
      if (score > bestScore) [best, bestScore] = [turn, score];
    }
    if (bestScore >= 5) return best;
    return /\bmoguri\b/i.test(text) ? byId.get("what") : undefined;
  };

  const finishIntro = () => {
    if (!intro) return;
    clearInterval(intro);
    intro = undefined;
    if (questions.get(byId.get("what")).startsWith(prompt.value)) prompt.value = "";
    ask(byId.get("what"), { focus: false });
  };

  // Ask Moguri can change a setting: it shows the value before and after, and waits for Apply change.
  const proposeTheme = (text, value) => {
    const turn = find("#setting-turn").content.firstElementChild.cloneNode(true);
    const select = find("[data-theme-mode]");
    const before = select.value;
    const label = (name) => find(`option[value="${name}"]`, select).textContent;
    const note = find("[data-setting-note]", turn);
    const apply = find("[data-setting-apply]", turn);
    title(turn).textContent = text;
    find("[data-setting-before]", turn).textContent = label(before);
    find("[data-setting-after]", turn).textContent = label(value);
    if (before === value) {
      note.textContent = `Theme is already set to ${label(value)}. Nothing to change.`;
      apply.hidden = true;
    }
    find('a[href="#settings"]', turn).addEventListener("click", () => find('[data-settings-tab="interface"]').click());
    apply.addEventListener("click", () => {
      const undo = apply.textContent === "Undo";
      select.value = undo ? before : value;
      select.dispatchEvent(new Event("change"));
      note.textContent = `${undo ? "Undone" : "Applied"}. Theme is ${label(select.value)}.`;
      apply.textContent = undo ? "Apply change" : "Undo";
    });
    return turn;
  };
  const submit = () => {
    const text = prompt.value.trim();
    if (!text) return;
    prompt.value = "";
    attachments.replaceChildren();
    const theme = /\b(light|dark)\s+(?:theme|mode)\b/i.exec(text)?.[1].toLowerCase();
    const known = match(text);
    if (theme) {
      ask(proposeTheme(text, theme), { text, focus: false });
    } else if (known) {
      ask(known, { text, focus: false });
    } else {
      const turn = unknown.content.firstElementChild.cloneNode(true);
      title(turn).textContent = text;
      ask(turn, { text, focus: false });
    }
  };

  composer.addEventListener("submit", (event) => {
    event.preventDefault();
    submit();
  });
  prompt.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || event.shiftKey || event.isComposing) return;
    event.preventDefault();
    submit();
  });

  document.addEventListener("click", (event) => {
    const link = event.target.closest?.('a[href^="#"]');
    const target = link?.getAttribute("href").slice(1);
    const turn = byId.get(target);
    if (!(turn || views.has(target)) || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    if (views.has(target)) {
      if (location.hash !== `#${target}`) history.pushState(null, "", `#${target}`);
      showView(target);
      return;
    }
    // A session opens on its latest question. Its first question is asked if there is none yet.
    const session = link.dataset.openSession;
    const last = session && [...list.querySelectorAll(".turn.asked")].findLast((item) => item.dataset.session === session);
    if (location.hash !== `#${turn.id}`) history.pushState(null, "", `#${turn.id}`);
    if (last) show(last);
    else ask(turn);
    const panel = link.dataset.openPanelLink ?? panelFor[turn.id];
    if (panel && wide.matches) openPanel(panel);
  });
  window.addEventListener("popstate", () => {
    const target = location.hash.slice(1) || "what";
    const turn = byId.get(target);
    if (views.has(target)) showView(target);
    if (turn) ask(turn, { animate: false });
  });

  menu.addEventListener("click", () => setMenu(!sidebar.classList.contains("open")));
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || document.querySelector(".menu:popover-open")) return;
    if (sidebar.classList.contains("open")) {
      setMenu(false);
      menu.focus();
    } else if (!wide.matches && workspace.dataset.panel) {
      closePanel();
    }
  });
  document.addEventListener("pointerdown", (event) => {
    if (!sidebar.contains(event.target) && !menu.contains(event.target)) setMenu(false);
  });
  small.addEventListener("change", () => setMenu(false));

  let greeting = "What are we working on?";
  const startSession = (name, welcome) => {
    settle();
    list.querySelectorAll(".turn").forEach((turn) => {
      if (questions.has(turn)) turn.classList.remove("asked");
      else turn.remove();
    });
    questionCount = 0;
    count.textContent = "0";
    history.replaceState(null, "", location.pathname);
    blankTitle = name;
    openSession();
    find(".blank-title").textContent = welcome;
    setMenu(false);
    announce.textContent = name;
    prompt.focus();
  };
  fresh.addEventListener("click", () => startSession("New session", greeting));
  find(".ask-moguri").addEventListener("click", () => {
    startSession("Ask Moguri", "Ask Moguri anything");
    find("[data-starters]").hidden = false;
  });
  document.querySelectorAll("[data-starter]").forEach((starter) => starter.addEventListener("click", () => {
    prompt.value = starter.dataset.starter;
    submit();
  }));
  for (const option of sidebar.querySelectorAll("button[data-profile]")) {
    option.addEventListener("click", () => {
      find("#menu-profile").hidePopover();
      setSearch(false);
      setFilters({ list: "sessions", search: "", statuses: [], order: "default" });
      setProfile(option.dataset.profile);
      find("[data-profiles]:not([hidden]) [data-open-session]", sidebar).click();
    });
  }

  const search = find("#session-search");
  find("[data-search-toggle]").addEventListener("click", () => {
    const open = search.hidden;
    setFilters({ search: "" });
    setSearch(open);
    if (open) search.focus();
  });
  search.addEventListener("input", () => setFilters({ search: search.value.trim() ? search.value : "" }));
  search.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    if (search.value) return setFilters({ search: "" });
    setSearch(false);
    find("[data-search-toggle]").focus();
  });
  sidebar.querySelectorAll("[data-list-tab]").forEach((tab) => tab.addEventListener("click", () => setFilters({ list: tab.dataset.listTab })));
  sidebar.querySelectorAll("[data-status]").forEach((option) => option.addEventListener("click", () => {
    const { status: value } = option.dataset;
    setFilters({ statuses: filters.statuses.includes(value) ? filters.statuses.filter((item) => item !== value) : [...filters.statuses, value] });
  }));
  sidebar.querySelectorAll("[data-order]").forEach((option) => option.addEventListener("click", () => {
    setFilters({ order: option.dataset.order });
    option.closest(".menu").hidePopover();
  }));
  find("[data-list-reset]").addEventListener("click", () => {
    setFilters({ statuses: [], order: "default" });
    find('[data-menu="filter"]').focus();
  });
  sidebar.querySelectorAll("[data-folders]").forEach((option) => option.addEventListener("click", () => {
    folders.forEach((folder) => { folder.open = option.dataset.folders === "open"; });
    option.closest(".menu").hidePopover();
  }));
  const saveFilter = (name, filter) => {
    const option = document.createElement("button");
    option.type = "button";
    option.textContent = name;
    option.addEventListener("click", () => {
      setFilters(filter);
      option.closest(".menu").hidePopover();
    });
    find("[data-saved-list]").append(option);
  };
  saveFilter("Waiting for me", { search: "", statuses: ["attention"], order: "default" });
  saveFilter("Latest first", { search: "", statuses: [], order: "newest" });
  find("[data-save-filter]").addEventListener("submit", (event) => {
    event.preventDefault();
    const input = find("input", event.target);
    const name = input.value.trim();
    if (!name) return;
    const { search: words, statuses, order } = filters;
    saveFilter(name, { search: words, statuses, order });
    input.value = "";
    find("#menu-saved").hidePopover();
    announce.textContent = `Saved the filter ${name}.`;
  });
  find("[data-open-issues]").addEventListener("click", () => {
    setFilters({ list: "issues" });
    find('[data-list-tab="issues"]').focus();
  });
  sidebar.querySelectorAll("[data-issue]").forEach((option) => option.addEventListener("click", () => {
    document.querySelectorAll("[data-issue-detail]").forEach((detail) => { detail.hidden = detail.dataset.issueDetail !== option.dataset.issue; });
    setMenu(false);
    openPanelFrom("work", small.matches ? menu : option);
  }));
  document.querySelectorAll("[data-side]").forEach((question) => question.addEventListener("click", () => {
    const answer = find(`[data-side-answer="${question.dataset.side}"]`);
    answer.hidden = false;
    question.hidden = true;
    answer.focus();
  }));

  // Menus open next to their button and close after a choice.
  for (const trigger of document.querySelectorAll("[data-menu]")) {
    const popover = find(`#${trigger.getAttribute("popovertarget")}`);
    popover.addEventListener("beforetoggle", (event) => {
      if (event.newState !== "open") return;
      place(popover, trigger);
    });
    popover.addEventListener("toggle", (event) => {
      const open = event.newState === "open";
      trigger.setAttribute("aria-expanded", String(open));
      if (open) (popover.querySelector('[aria-pressed="true"], [aria-checked="true"]') ?? popover.querySelector("button") ?? popover).focus();
    });
  }
  window.addEventListener("resize", () => document.querySelectorAll(".menu:popover-open").forEach((popover) => popover.hidePopover()));

  const attachments = find(".attachments");
  for (const option of document.querySelectorAll("[data-attach]")) {
    option.addEventListener("click", () => {
      const item = document.createElement("li");
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = option.dataset.attach;
      remove.setAttribute("aria-label", `Remove ${option.dataset.attach}`);
      remove.append(find(".panel-close .icon").cloneNode(true));
      remove.addEventListener("click", () => { item.remove(); prompt.focus(); });
      item.append(remove);
      attachments.append(item);
      find("#menu-attach").hidePopover();
      prompt.focus();
    });
  }
  const mode = find(".mode");
  mode.addEventListener("click", () => {
    const agent = mode.getAttribute("aria-checked") !== "true";
    mode.setAttribute("aria-checked", String(agent));
    find("span", mode).textContent = agent ? "Agent" : "Read-only";
    find('[data-value="mode"]').textContent = agent ? "Agent" : "Read-only";
  });
  const enlarge = find(".enlarge");
  enlarge.addEventListener("click", () => {
    const large = composer.classList.toggle("large");
    enlarge.setAttribute("aria-pressed", String(large));
    prompt.focus();
  });

  // The composer menus, the radio buttons in the answer, Settings and Insights show the same four controls.
  const approval = find("[data-approval]");
  const allow = find("[data-allow]", approval);
  const deny = find("[data-deny]", approval);
  const result = find(".approval-result", approval);
  const boundaries = {
    local: "Runs on your computer, with no sandbox around it.",
    sandbox: "Runs in the session's VM, within its network rules.",
    remote: "Runs on your SSH machine.",
  };
  const choose = (name, value) => {
    const option = find(`[data-choice="${name}:${value}"]`);
    const label = find(".choice-name", option).textContent;
    document.querySelectorAll(`[data-choice^="${name}:"]`).forEach((item) => item.setAttribute("aria-pressed", String(item === option)));
    const trigger = find(`[data-menu="${name}"]`);
    const text = `${find(".menu-title", option.closest(".menu")).textContent}: ${label}`;
    trigger.setAttribute("aria-label", text);
    trigger.title = text;
    if (name === "model") {
      find("[data-menu-text]", trigger).textContent = label;
      document.querySelectorAll("[data-detail]").forEach((detail) => { detail.hidden = detail.dataset.detail !== value; });
    }
    else trigger.replaceChildren(find(".icon", option).cloneNode(true));
    find(`[data-control="${name}"]`).value = value;
    find(`#${name}-${value}`).checked = true;
    find(`[data-value="${name}"]`).textContent = label;
    if (name === "env") find("[data-approval-boundary]", approval).textContent = boundaries[value];
    if (name === "autonomy") {
      const automatic = value === "autonomous" || value === "autopilot";
      find("[data-approval-title]", approval).textContent = automatic ? "Run command: allowed without asking" : "Approval required: Run command";
      allow.textContent = automatic ? "Copy command" : "Allow once";
      deny.hidden = automatic;
      result.textContent = "";
    }
  };
  for (const select of document.querySelectorAll("[data-control]")) {
    const name = select.dataset.control;
    select.addEventListener("change", () => choose(name, select.value));
    document.querySelectorAll(`input[name="${name}"]`).forEach((radio) => radio.addEventListener("change", () => choose(name, radio.value)));
    choose(name, find(`input[name="${name}"]:checked`).value);
  }
  for (const option of document.querySelectorAll("[data-choice]")) {
    option.addEventListener("click", () => {
      const [name, value] = option.dataset.choice.split(":");
      choose(name, value);
      // The model menu stays open to explain the choice.
      if (name !== "model") option.closest(".menu").hidePopover();
    });
  }
  allow.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(find("code", approval).textContent);
      result.textContent = "Copied. Paste it into your terminal.";
      status("downloads", "Approved");
      showInbox();
    } catch (error) {
      console.error("The install command could not be copied.", error);
      result.textContent = "Your browser didn't allow copying. Select the command and copy it.";
    }
  });
  deny.addEventListener("click", () => { result.textContent = "Denied. Nothing ran."; status("downloads", "Denied"); showInbox(); });

  // One simulated session, shown in the conversation, the TUI, the phone and the pull request. Answering in one updates all.
  const prSteps = {
    draft: { label: "Draft", next: "Mark ready for review", note: "" },
    open: { label: "Open", next: "Merge", note: "Ready for review." },
    merged: { label: "Merged", note: "Merged. The session detaches the pull request, and its worktree can go." },
  };
  const prNext = find("[data-pr-next]");
  const setPr = (step) => {
    find("[data-pr]").dataset.pr = step;
    demoState.pull = step;
    find("[data-pr-state]").textContent = prSteps[step].label;
    find("[data-pr-note]").textContent = prSteps[step].note;
    prNext.hidden = !prSteps[step].next;
    if (prSteps[step].next) prNext.textContent = prSteps[step].next;
    if (step === "merged") status("tides", "Merged");
    const phase = step === "merged" ? "Done" : find("[data-pr]").dataset.demo === "allowed" ? "In review" : "In progress";
    document.querySelectorAll("[data-issue-phase]").forEach((item) => { item.textContent = phase; });
    showInbox();
  };
  prNext.addEventListener("click", () => setPr(find("[data-pr]").dataset.pr === "draft" ? "open" : "merged"));

  const demos = document.querySelectorAll("[data-demo]:not([data-external])");
  const setDemo = (value) => {
    demoState.sample = value;
    demos.forEach((demo) => { demo.dataset.demo = value; });
    status("tides", value === "pending" ? "Needs approval" : "Completed", value === "pending");
    find("[data-waiting]").textContent = value === "pending" ? "1" : "0";
    setPr("draft");
  };
  // The sample Claude Code session asks a question first, then for permission. Both are in the conversation and the Inbox.
  const question = find("[data-question]");
  const ownAnswer = find("[data-question-own]");
  const sendAnswer = find("[data-question-send]");
  const showExternal = () => {
    const { question: asked, external } = demoState;
    question.dataset.question = asked;
    const demo = find("[data-external]");
    demo.dataset.demo = external;
    demo.hidden = asked === "pending";
    const waiting = asked === "pending" || external === "pending";
    status("stations", waiting ? "Needs your answer" : "Terminal session, idle", waiting);
    showInbox();
    showFollow();
  };
  const setExternal = (value) => {
    demoState.external = value;
    if (value === "pending") demoState.question = "pending";
    showExternal();
  };
  const answerQuestion = (text) => {
    find("[data-question-answer]").textContent = text;
    demoState.question = "answered";
    ownAnswer.value = "";
    sendAnswer.hidden = true;
    showExternal();
    announce.textContent = "Answer sent. Claude Code asks for permission to run a command.";
    find('[data-external] [data-demo-set="allowed"]').focus();
  };
  question.querySelectorAll("[data-question-option]").forEach((option) => option.addEventListener("click", () => answerQuestion(option.dataset.questionOption)));
  find("[data-question-skip]").addEventListener("click", () => answerQuestion("You didn't answer, so Claude decides."));
  ownAnswer.addEventListener("input", () => { sendAnswer.hidden = !ownAnswer.value.trim(); });
  find("form", question).addEventListener("submit", (event) => {
    event.preventDefault();
    if (ownAnswer.value.trim()) answerQuestion(ownAnswer.value.trim());
  });
  for (const button of document.querySelectorAll("[data-demo-set]")) {
    button.addEventListener("click", () => {
      const demo = button.closest("[data-demo]");
      (demo.hasAttribute("data-external") ? setExternal : setDemo)(button.dataset.demoSet);
      announce.textContent = { allowed: "Command allowed. The session completed.", denied: "Command denied.", pending: "Approval required." }[button.dataset.demoSet];
      const next = demo.hasAttribute("data-external") && demoState.question === "pending" ? question : demo;
      [...next.querySelectorAll("button")].find((item) => item.checkVisibility())?.focus();
    });
  }
  setDemo("pending");
  setExternal("pending");

  // A starred model moves to the top of the menu. The others keep their order.
  const models = [...document.querySelectorAll(".model-choice")];
  document.querySelectorAll("[data-star]").forEach((star) => star.addEventListener("click", () => {
    star.setAttribute("aria-pressed", String(star.getAttribute("aria-pressed") !== "true"));
    const starred = models.filter((model) => find("[data-star]", model).getAttribute("aria-pressed") === "true");
    find("[data-starred]").append(...starred);
    find("[data-starred]").hidden = !starred.length;
    find("[data-models]").append(...models.filter((model) => !starred.includes(model)));
    star.focus();
  }));

  const limitDismiss = find("[data-limit-dismiss]");
  limitDismiss.hidden = false;
  limitDismiss.addEventListener("click", () => {
    find("[data-limit]").hidden = true;
    find("#notes").focus({ preventScroll: true });
  });
  find("[data-limit-continue]").addEventListener("change", (event) => {
    find("[data-limit-note]").textContent = event.target.checked ? "This session goes on by itself at 20:30" : "This session stops at the limit until you continue it";
  });

  find('[data-menu="handoff"]').hidden = false;
  document.querySelectorAll("[data-handoff]").forEach((option) => option.addEventListener("click", () => {
    option.closest(".menu").hidePopover();
    document.querySelectorAll("[data-handoff-result]").forEach((result) => { result.hidden = result.dataset.handoffResult !== option.dataset.handoff; });
    find(`[data-handoff-result="${option.dataset.handoff}"]`).focus();
  }));

  const ideas = find("[data-ideas]");
  const ideaRow = find("li", ideas).cloneNode(true);
  const wireIdea = (row) => {
    const text = find(".idea-text", row).textContent;
    find("[data-idea-delete]", row).setAttribute("aria-label", `Delete idea: ${text}`);
    find("[data-idea-delete]", row).addEventListener("click", () => {
      row.remove();
      announce.textContent = "Idea deleted.";
      find("[data-idea-form] input").focus();
    });
    find("[data-idea-start]", row).addEventListener("click", () => {
      row.remove();
      startSession("New session", greeting);
      prompt.value = text;
    });
  };
  wireIdea(find("li", ideas));
  find("[data-idea-form]").addEventListener("submit", (event) => {
    event.preventDefault();
    const input = find("input", event.target);
    if (!input.value.trim()) return;
    const row = ideaRow.cloneNode(true);
    find(".idea-text", row).textContent = input.value.trim();
    wireIdea(row);
    ideas.prepend(row);
    input.value = "";
    announce.textContent = "Idea saved.";
  });

  const accounts = document.querySelectorAll("[data-account-tab]");
  accounts.forEach((tab) => tab.addEventListener("click", () => {
    const { accountTab, left } = tab.dataset;
    // An API account is billed per use, so it has nothing left to show.
    const text = left ? `${left}% left` : "No plan limit";
    accounts.forEach((item) => item.setAttribute("aria-pressed", String(item === tab)));
    document.querySelectorAll("[data-account]").forEach((section) => { section.hidden = accountTab !== "all" && section.dataset.account !== accountTab; });
    find("[data-plan-left]").textContent = text;
    find(".plan-left").setAttribute("stroke-dasharray", `${left || 0} 100`);
    const plan = find('[data-menu="plan"]');
    plan.title = `Plan usage: ${text}`;
    plan.setAttribute("aria-label", plan.title);
  }));

  const tabs = [...document.querySelectorAll("[data-settings-tab]")];
  const showTab = (tab) => {
    tabs.forEach((item) => item.setAttribute("aria-pressed", String(item === tab)));
    document.querySelectorAll("[data-settings-page]").forEach((section) => { section.hidden = section.dataset.settingsPage !== tab.dataset.settingsTab; });
  };
  tabs.forEach((tab) => tab.addEventListener("click", () => showTab(tab)));
  find("[data-settings-link]").addEventListener("click", ({ currentTarget }) => tabs.find((tab) => tab.dataset.settingsTab === currentTarget.dataset.settingsLink).click());
  showTab(tabs[0]);
  find("[data-theme-mode]").addEventListener("change", (event) => { page.dataset.theme = event.target.value; });
  find("[data-theme-palette]").addEventListener("change", (event) => { page.dataset.palette = event.target.value; });
  find("[data-name]").addEventListener("input", (event) => {
    const name = event.target.value.trim();
    greeting = name ? `What are we working on, ${name}?` : "What are we working on?";
  });

  const phone = find(".phone");
  const phoneTabs = [...phone.querySelectorAll("[data-phone-tab]")];
  const phoneView = (name) => {
    phoneTabs.forEach((tab) => tab.setAttribute("aria-pressed", String(tab.dataset.phoneTab === name)));
    phone.querySelectorAll("[data-phone-view]").forEach((view) => { view.hidden = view.dataset.phoneView !== name; });
  };
  phoneTabs.forEach((tab) => tab.addEventListener("click", () => phoneView(tab.dataset.phoneTab)));
  find(".phone-composer").addEventListener("submit", (event) => {
    event.preventDefault();
    const field = find("input", phone);
    const text = field.value.trim();
    if (!text) return;
    field.value = "";
    phoneView("chat");
    const known = match(text);
    const reply = find(".answer > p:not(.speaker)", known ?? unknown.content);
    const messages = [text, reply.textContent].map((content, index) => {
      const message = document.createElement("p");
      if (index === 0) message.className = "phone-you";
      message.textContent = content;
      return message;
    });
    find("[data-phone-chat]", phone).append(...messages);
    const screen = find('[data-phone-view="chat"]', phone);
    screen.scrollTop = screen.scrollHeight;
  });

  setProfile("default");
  for (const element of [composer, menu, fresh, find(".rail"), find(".approval-actions", approval)]) element.hidden = false;

  if (wide.matches) openPanel("insights");
  const linkedView = views.has(location.hash.slice(1));
  const linked = byId.get(location.hash.slice(1));
  if (linked) {
    ask(byId.get("what"), { focus: false, animate: false });
    if (linked.id !== "what") ask(linked, { animate: false });
  } else if (calm.matches || location.hash) {
    ask(byId.get("what"), { focus: false, animate: false });
    if (linkedView) showView(location.hash.slice(1));
  } else {
    // The visitor's first question types itself. Any key, click or scroll skips to the answer.
    openSession("start");
    const text = questions.get(byId.get("what"));
    let typed = 0;
    intro = setInterval(() => {
      typed += 1;
      prompt.value = text.slice(0, typed);
      if (typed > text.length + 5) finishIntro();
    }, 35);
    for (const type of ["keydown", "pointerdown", "wheel", "focusin", "input"]) window.addEventListener(type, finishIntro, { once: true, capture: true, passive: true });
  }
}

document.addEventListener("DOMContentLoaded", () => {
  try {
    startSession();
  } catch (error) {
    page.classList.remove("js");
    throw error;
  }
});
