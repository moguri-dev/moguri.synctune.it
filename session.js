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
  const setProfile = (name) => {
    profile = name;
    sidebar.dataset.profile = name;
    sidebar.querySelectorAll("[data-profiles]").forEach((folder) => { folder.hidden = !folder.dataset.profiles.split(" ").includes(name); });
    sidebar.querySelectorAll("[data-profile]").forEach((option) => option.setAttribute("aria-checked", String(option.dataset.profile === name)));
    const label = find(`button[data-profile="${name}"] .choice-name`).textContent;
    find("[data-profile-name]").textContent = label;
    find('[data-menu="profile"]').setAttribute("aria-label", `Current profile: ${label}`);
  };
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  const small = window.matchMedia("(max-width: 63.99rem)");
  let current;
  let questionCount = 0;
  let working;
  let intro;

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
    button.addEventListener("click", () => openPanelFrom(button.dataset.openPanel, button));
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
    showState();
  };

  const openSession = (name) => {
    current = name;
    if (name && !profilesOf(name).includes(profile)) setProfile(profilesOf(name)[0]);
    closeView();
    markCurrent(name && sessionLink(name));
    if (name) {
      const link = sessionLink(name);
      link.classList.add("opened");
      if (name === "warnings") status(name, "Read");
    }
    heading.textContent = name ? sessionName(name) : "New session";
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

  const submit = () => {
    const text = prompt.value.trim();
    if (!text) return;
    prompt.value = "";
    attachments.replaceChildren();
    const known = match(text);
    if (known) {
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
    openSession();
    heading.textContent = name;
    find(".blank-title").textContent = welcome;
    setMenu(false);
    announce.textContent = name;
    prompt.focus();
  };
  fresh.addEventListener("click", () => startSession("New session", greeting));
  find(".ask-moguri").addEventListener("click", () => startSession("Ask Moguri", "Ask Moguri anything"));
  for (const option of sidebar.querySelectorAll("button[data-profile]")) {
    option.addEventListener("click", () => {
      find("#menu-profile").hidePopover();
      setProfile(option.dataset.profile);
      find("[data-profiles]:not([hidden]) [data-open-session]", sidebar).click();
    });
  }

  // Composer menus open above their button and close after a choice.
  for (const trigger of document.querySelectorAll("[data-menu]")) {
    const popover = find(`#${trigger.getAttribute("popovertarget")}`);
    popover.addEventListener("beforetoggle", (event) => {
      if (event.newState !== "open") return;
      const box = trigger.getBoundingClientRect();
      const width = Math.min(320, innerWidth - 16);
      popover.style.bottom = `${innerHeight - box.top + 8}px`;
      popover.style.left = `${Math.max(8, Math.min(box.left, innerWidth - width - 8))}px`;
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
    const text = `${find(".menu-title", option.parentElement).textContent}: ${label}`;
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
    } catch (error) {
      console.error("The install command could not be copied.", error);
      result.textContent = "Your browser didn't allow copying. Select the command and copy it.";
    }
  });
  deny.addEventListener("click", () => { result.textContent = "Denied. Nothing ran."; status("downloads", "Denied"); });

  // One simulated session, shown in the conversation, the TUI, the phone and the pull request. Answering in one updates all.
  const prSteps = {
    draft: { label: "Draft", next: "Mark ready for review", note: "" },
    open: { label: "Open", next: "Merge", note: "Ready for review." },
    merged: { label: "Merged", note: "Merged. The session detaches the pull request, and its worktree can go." },
  };
  const prNext = find("[data-pr-next]");
  const setPr = (step) => {
    find("[data-pr]").dataset.pr = step;
    find("[data-pr-state]").textContent = prSteps[step].label;
    find("[data-pr-note]").textContent = prSteps[step].note;
    prNext.hidden = !prSteps[step].next;
    if (prSteps[step].next) prNext.textContent = prSteps[step].next;
    if (step === "merged") status("tides", "Merged");
  };
  prNext.addEventListener("click", () => setPr(find("[data-pr]").dataset.pr === "draft" ? "open" : "merged"));

  const demos = document.querySelectorAll("[data-demo]");
  const setDemo = (value) => {
    demos.forEach((demo) => { demo.dataset.demo = value; });
    status("tides", value === "pending" ? "Needs approval" : "Completed", value === "pending");
    find("[data-waiting]").textContent = value === "pending" ? "1" : "0";
    setPr("draft");
  };
  for (const button of document.querySelectorAll("[data-demo-set]")) {
    button.addEventListener("click", () => {
      const demo = button.closest("[data-demo]");
      setDemo(button.dataset.demoSet);
      announce.textContent = { allowed: "Command allowed. The session completed.", denied: "Command denied.", pending: "Approval required." }[button.dataset.demoSet];
      [...demo.querySelectorAll("[data-demo-set]")].find((item) => item.checkVisibility())?.focus();
    });
  }
  setDemo("pending");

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
