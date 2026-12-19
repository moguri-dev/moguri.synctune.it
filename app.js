for (const group of document.querySelectorAll("[data-interface-tabs]")) {
  const tablist = group.querySelector("[data-tablist]");
  const tabs = [...group.querySelectorAll("[data-tablist] button")];
  const panels = tabs.map((tab) => document.getElementById(tab.getAttribute("aria-controls")));

  if (!(tablist instanceof HTMLElement) || tabs.length === 0 ||
      !tabs.every((tab) => tab instanceof HTMLButtonElement) ||
      !panels.every((panel) => panel instanceof HTMLElement)) {
    throw new Error("Moguri interface navigation has missing buttons or panels.");
  }

  const activate = (index, moveFocus = false) => {
    tabs.forEach((tab, current) => {
      const selected = current === index;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
      panels[current].hidden = !selected;
    });
    if (moveFocus) tabs[index].focus();
  };

  tablist.setAttribute("role", "tablist");
  tabs.forEach((tab, index) => {
    tab.setAttribute("role", "tab");
    panels[index].setAttribute("role", "tabpanel");
    panels[index].setAttribute("aria-labelledby", tab.id);
    panels[index].tabIndex = 0;
    tab.addEventListener("click", () => activate(index));
    tab.addEventListener("keydown", (event) => {
      let next;
      switch (event.key) {
        case "ArrowRight": next = (index + 1) % tabs.length; break;
        case "ArrowLeft": next = (index + tabs.length - 1) % tabs.length; break;
        case "Home": next = 0; break;
        case "End": next = tabs.length - 1; break;
        default: return;
      }
      event.preventDefault();
      activate(next, true);
    });
  });

  group.classList.add("tabs-ready");
  activate(0);
  tablist.hidden = false;
}

// Copy buttons appear only where the browser can write to the clipboard.
for (const block of document.querySelectorAll("[data-copy]")) {
  const button = block.querySelector("button");
  if (!navigator.clipboard) continue;
  let timer;
  button.hidden = false;
  button.setAttribute("aria-live", "polite");
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(block.querySelector("code").textContent);
      button.textContent = "Copied";
    } catch (error) {
      console.error("The install command could not be copied.", error);
      button.textContent = "Not copied";
    }
    clearTimeout(timer);
    timer = setTimeout(() => { button.textContent = "Copy"; }, 2000);
  });
}

// Docs sidebar menus start closed for small screens and open on wide ones.
const menus = [...document.querySelectorAll("[data-docs-menu]")];
if (menus.length) {
  const wide = window.matchMedia("(min-width: 48rem)");
  const sync = () => menus.forEach((menu) => { menu.open = wide.matches; });
  wide.addEventListener("change", sync);
  sync();
}

// Tables that overflow become focusable so keyboard users can scroll them.
const tables = [...document.querySelectorAll(".docs-table")];
if (tables.length) {
  const update = () => tables.forEach((table) => {
    if (table.scrollWidth > table.clientWidth) {
      table.tabIndex = 0;
      table.setAttribute("role", "region");
      table.setAttribute("aria-label", "Scrollable table");
    } else {
      table.removeAttribute("tabindex");
      table.removeAttribute("role");
      table.removeAttribute("aria-label");
    }
  });
  let frame = 0;
  window.addEventListener("resize", () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(update);
  });
  update();
}
