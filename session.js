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
  const questions = new Map(turns.map((turn) => [turn, title(turn).textContent]));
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
  const panelFor = { terminal: "terminal", mobile: "browser" };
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
    const others = open.filter((turn) => turn.dataset.session !== current && sessionLink(turn.dataset.session).hash === `#${turn.id}`);
    suggestions.replaceChildren(...[...here, ...others].slice(0, 3).map((turn) => {
      const link = document.createElement("a");
      link.href = `#${turn.id}`;
      link.textContent = questions.get(turn);
      return link;
    }));
    next.hidden = suggestions.childElementCount === 0;
  };

  const status = (name, text, attention = false) => {
    const link = sessionLink(name);
    link.classList.toggle("attention", attention);
    find("small", link).textContent = text;
  };

  const openSession = (name) => {
    current = name;
    sidebar.querySelectorAll("[aria-current]").forEach((link) => link.removeAttribute("aria-current"));
    if (name) {
      const link = sessionLink(name);
      link.setAttribute("aria-current", "true");
      link.classList.add("opened");
      if (name === "warnings") status(name, "Read");
    }
    heading.textContent = name ? sessionName(name) : "New session";
    list.querySelectorAll(".turn").forEach((turn) => turn.classList.toggle("elsewhere", turn.dataset.session !== (name ?? "")));
    suggest();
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
    state.textContent = "Completed";
    state.classList.remove("running");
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
    for (const [turn, words] of vocabulary) {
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
    const turn = link && byId.get(link.getAttribute("href").slice(1));
    if (!turn || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    // A session opens on its latest question. Its first question is asked if there is none yet.
    const session = link.dataset.openSession;
    const last = session && [...list.querySelectorAll(".turn.asked")].findLast((item) => item.dataset.session === session);
    if (location.hash !== `#${turn.id}`) history.pushState(null, "", `#${turn.id}`);
    if (last) show(last);
    else ask(turn);
    const panel = panelFor[turn.id];
    if (panel && wide.matches) openPanel(panel);
  });
  window.addEventListener("popstate", () => {
    const turn = byId.get(location.hash.slice(1) || "what");
    if (turn) ask(turn, { animate: false });
  });

  menu.addEventListener("click", () => setMenu(!sidebar.classList.contains("open")));
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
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

  fresh.addEventListener("click", () => {
    settle();
    list.querySelectorAll(".turn").forEach((turn) => {
      if (questions.has(turn)) turn.classList.remove("asked");
      else turn.remove();
    });
    questionCount = 0;
    count.textContent = "0";
    history.replaceState(null, "", location.pathname);
    openSession();
    setMenu(false);
    announce.textContent = "New session";
    prompt.focus();
  });

  // The selects under the prompt, the radio buttons in the answer and Insights show the same four controls.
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
    const select = find(`[data-control="${name}"]`);
    select.value = value;
    find(`#${name}-${value}`).checked = true;
    find(`[data-value="${name}"]`).textContent = select.selectedOptions[0].textContent;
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
  allow.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(find("code", approval).textContent);
      result.textContent = "A web page can't run this for you, so it's on your clipboard. Paste it into your terminal.";
      status("downloads", "Approved");
    } catch (error) {
      console.error("The install command could not be copied.", error);
      result.textContent = "A web page can't run this for you, and your browser didn't allow copying. Select the command and copy it.";
    }
  });
  deny.addEventListener("click", () => { result.textContent = "Denied. Nothing ran."; status("downloads", "Denied"); });

  // One simulated session, shown in the TUI and on the phone. Answering in either updates both.
  const demos = document.querySelectorAll("[data-demo]");
  const setDemo = (value) => demos.forEach((demo) => { demo.dataset.demo = value; });
  for (const button of document.querySelectorAll("[data-demo-set]")) {
    button.addEventListener("click", () => {
      const demo = button.closest("[data-demo]");
      setDemo(button.dataset.demoSet);
      announce.textContent = { allowed: "Command allowed. The session completed.", denied: "Command denied.", pending: "Approval required." }[button.dataset.demoSet];
      [...demo.querySelectorAll("[data-demo-set]")].find((item) => item.checkVisibility())?.focus();
    });
  }
  setDemo("pending");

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

  for (const element of [composer, menu, fresh, find(".rail"), find(".approval-actions", approval)]) element.hidden = false;

  if (wide.matches) openPanel("insights");
  const linked = byId.get(location.hash.slice(1));
  if (linked) {
    ask(byId.get("what"), { focus: false, animate: false });
    if (linked.id !== "what") ask(linked, { animate: false });
  } else if (calm.matches || location.hash) {
    ask(byId.get("what"), { focus: false, animate: false });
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
    for (const type of ["keydown", "pointerdown", "wheel", "input"]) window.addEventListener(type, finishIntro, { once: true, capture: true, passive: true });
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
