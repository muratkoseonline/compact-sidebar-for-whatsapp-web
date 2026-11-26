(() => {
  "use strict";

  const DEFAULT_SETTINGS = {
    compactMode: true,
    hoverExpand: false,
    showFolderRail: true,
    hideNativeNav: true
  };

  const IGNORED_LABELS = new Set([
    "menü",
    "yeni sohbet",
    "new chat",
    "menu",
    "kilitlenmiş sohbetler",
    "arşivlenmiş",
    "archived"
  ]);

  function message(key, fallback) {
    return globalThis.chrome?.i18n?.getMessage(key) || fallback;
  }

  const narrowWindow = matchMedia("(max-width: 640px)");

  let settings = { ...DEFAULT_SETTINGS };
  let isExpanded = false;
  let expandedBySearch = false;
  let hoverTimer = null;
  let leaveTimer = null;
  let syncQueued = false;

  function loadSettings(cb) {
    if (typeof chrome !== "undefined" && chrome.storage?.local) {
      chrome.storage.local.get({ ...DEFAULT_SETTINGS, hoverExpandMigratedV2: false }, (items) => {
        const { hoverExpandMigratedV2, ...rest } = items;
        settings = { ...DEFAULT_SETTINGS, ...rest };
        if (!hoverExpandMigratedV2) {
          settings.hoverExpand = false;
          chrome.storage.local.set({ hoverExpand: false, hoverExpandMigratedV2: true });
        }
        cb();
      });
    } else {
      cb();
    }
  }

  function saveSetting(patch) {
    settings = { ...settings, ...patch };
    if (typeof chrome !== "undefined" && chrome.storage?.local) {
      chrome.storage.local.set(patch);
    }
    applyBodyClasses();
  }

  function applyBodyClasses() {
    const b = document.body;
    if (!b) return;
    const enabled = !narrowWindow.matches;
    b.classList.toggle("wtui-enabled", enabled);
    b.classList.toggle("wtui-compact", enabled && Boolean(settings.compactMode));
    b.classList.toggle("wtui-expanded", Boolean(isExpanded));
    b.classList.toggle("wtui-rail-visible", enabled && Boolean(settings.showFolderRail));
    b.classList.toggle("wtui-hide-native-nav", enabled && Boolean(settings.hideNativeNav));
  }

  function getCleanButtonLabel(btn) {
    const clone = btn.cloneNode(true);
    clone.querySelectorAll("svg, [data-icon], [aria-hidden='true']").forEach((el) => el.remove());
    const txt = (clone.textContent || "").replace(/\s+/g, " ").trim();
    if (!txt || txt.startsWith("ic-") || IGNORED_LABELS.has(txt.toLowerCase())) {
      return "";
    }
    return txt;
  }

  function getFolderIcon(btn, label) {
    const nativeType = /^(all|unread|favorites?|groups?|contacts?)-filter$/.exec(btn.id)?.[1];
    const t = nativeType || (label || "").toLowerCase();
    if (["tümü", "tüm", "all"].includes(t)) return "💬";
    if (["okunmam??", "unread"].includes(t)) return "📩";
    if (["favoriler", "favorite", "favorites"].includes(t)) return "⭐";
    if (["gruplar", "group", "groups"].includes(t)) return "👥";
    if (["kişiler", "people", "contact", "contacts"].includes(t)) return "👤";
    return "📁";
  }

  function ensureRail() {
    let rail = document.getElementById("wtui-folder-rail");
    if (rail) return rail;

    rail = document.createElement("aside");
    rail.id = "wtui-folder-rail";
    rail.setAttribute("aria-label", message("folderRail", "Chat filters"));

    const top = document.createElement("div");
    top.className = "wtui-rail-top";

    const toggleBtn = document.createElement("button");
    toggleBtn.type = "button";
    toggleBtn.id = "wtui-toggle-compact";
    toggleBtn.className = "wtui-rail-btn wtui-rail-toggle";
    toggleBtn.title = message("toggleCompact", "Collapse or expand chat list (Alt+T)");
    toggleBtn.innerHTML = '<span class="wtui-rail-icon">☰</span>';
    toggleBtn.addEventListener("click", () => {
      expandedBySearch = false;
      if (!settings.compactMode) {
        isExpanded = false;
        saveSetting({ compactMode: true });
      } else {
        isExpanded = !isExpanded;
        applyBodyClasses();
      }
    });
    top.appendChild(toggleBtn);

    const folders = document.createElement("div");
    folders.className = "wtui-rail-folders";
    folders.id = "wtui-rail-folders";

    const bottom = document.createElement("div");
    bottom.className = "wtui-rail-bottom";

    const navBtn = document.createElement("button");
    navBtn.type = "button";
    navBtn.id = "wtui-toggle-native-nav";
    navBtn.className = "wtui-rail-btn";
    navBtn.title = message("toggleNav", "Show or hide WhatsApp navigation");
    navBtn.innerHTML =
      '<span class="wtui-rail-icon">⚙️</span><span class="wtui-rail-label"></span>';
    navBtn.querySelector(".wtui-rail-label").textContent = message("menu", "Menu");
    navBtn.addEventListener("click", () => {
      saveSetting({ hideNativeNav: !settings.hideNativeNav });
    });
    bottom.appendChild(navBtn);

    rail.appendChild(top);
    rail.appendChild(folders);
    rail.appendChild(bottom);
    document.body.appendChild(rail);
    return rail;
  }

  function ensureTooltip() {
    let tip = document.getElementById("wtui-tooltip");
    if (tip) return tip;
    tip = document.createElement("div");
    tip.id = "wtui-tooltip";
    document.body.appendChild(tip);
    return tip;
  }

  function showTooltip(text, rect) {
    if (!text || narrowWindow.matches || !settings.compactMode || isExpanded) return;
    const tip = ensureTooltip();
    tip.textContent = text;
    tip.style.left = `${Math.max(0, Math.min(rect.right + 10, document.documentElement.clientWidth - tip.offsetWidth - 8))}px`;
    tip.style.top = `${Math.max(0, Math.min(rect.top + rect.height / 2 - 14, document.documentElement.clientHeight - tip.offsetHeight - 8))}px`;
    tip.classList.add("wtui-visible");
  }

  function hideTooltip() {
    const tip = document.getElementById("wtui-tooltip");
    if (tip) tip.classList.remove("wtui-visible");
  }

  let layoutMarkers = new Map();
  const filterSelector = '[role="tab"], button[aria-selected], button[aria-pressed], [role="button"][aria-pressed]';
  const searchSelector = '[contenteditable="true"], input[type="text"], input[type="search"]';

  function tagLayoutContainers() {
    const markers = new Map();
    const pane = document.getElementById("pane-side");
    const side = document.getElementById("side");
    const screen = pane?.closest('[data-testid="wa-web-main-screen"]');
    const main = document.getElementById("main") || screen?.querySelector('section[data-testid="intro-panel"]');
    const nativeNav = 'header[data-testid="chatlist-header"]';
    const isPrimaryNav = el => el?.matches(nativeNav) &&
      Boolean(el.querySelector('[data-testid="navbar-primary-section"]'));
    const screenNav = screen && [...screen.querySelectorAll(nativeNav)].find(isPrimaryNav);
    const screenShell = screenNav?.parentElement;
    const screenColumn = screenShell && [...screenShell.children].find(el => el.contains(pane));
    const hasSidebar = side && pane && side.contains(pane);
    const listHeader = hasSidebar && side.previousElementSibling?.matches('header[data-testid="chatlist-header"]');
    let column = screenColumn || (hasSidebar ? (listHeader ? side.parentElement : side) : null);
    if (screenColumn && screenColumn !== screenNav) markers.set("native-nav", screenNav);
    let branch = pane;

    // Limit layout overrides to horizontal siblings inside the application shell.
    while (main && branch?.parentElement && branch.parentElement !== document.body) {
      const shell = branch.parentElement;
      if (shell.contains(main) && !branch.contains(main)) {
        const mainColumn = [...shell.children].find(el => el.contains(main));
        const style = getComputedStyle(shell);
        const nav = [...shell.children].find(isPrimaryNav) || branch.previousElementSibling;
        const isNav = isPrimaryNav(nav) || nav?.matches('nav, [role="navigation"], header[aria-label="Gezinme" i], header[aria-label="Navigation" i]');
        if (isNav) markers.set("native-nav", nav);
        const columns = [...shell.children].filter(el =>
          !["absolute", "fixed"].includes(getComputedStyle(el).position) &&
          (el === nav || getComputedStyle(el).display !== "none")
        );
        const expected = isNav ? [nav, branch, mainColumn] : [branch, mainColumn];
        const simpleGrid = style.display === "grid" &&
          columns.length === expected.length && columns.every((el, i) => el === expected[i]) &&
          (style.gridTemplateColumns.split(" ").length === expected.length ||
           (isNav && shell === layoutMarkers.get("grid-with-nav")));
        if (simpleGrid || (style.display === "flex" && style.flexDirection === "row")) {
          column = branch;
          markers.set("main-col", mainColumn);
          if (simpleGrid) markers.set(isNav ? "grid-with-nav" : "grid", shell);
        }
        break;
      }
      branch = shell;
    }

    const drawer = screen?.querySelector('[data-testid="drawer-middle"]');
    if (drawer && [...drawer.children].some(el => el.matches('div:only-child') &&
      el.querySelector(':scope > span:only-child:empty'))) {
      markers.set("empty-drawer", drawer);
    }

    if (column && pane) {
      markers.set("side", column);
      const outsideList = el => !pane.contains(el) && !el.contains(pane);
      const bar = column.querySelector('[data-testid="chat_list_filters_row"]') ||
        [...column.querySelectorAll('[role="tablist"]')].find(outsideList);
      if (bar && outsideList(bar)) markers.set("filter-bar", bar);
      const header = [...column.children].find(el => el.tagName === "HEADER" && outsideList(el));
      if (header) markers.set("side-header", header);
      const search = [...column.querySelectorAll(searchSelector)].find(outsideList);
      if (search && !bar?.contains(search)) {
        markers.set("search", search);
        let wrap = search;
        while (
          wrap.parentElement &&
          wrap.parentElement !== column &&
          wrap.parentElement !== side &&
          outsideList(wrap.parentElement) &&
          !(bar && wrap.parentElement.contains(bar)) &&
          !(header && wrap.parentElement.contains(header))
        ) {
          wrap = wrap.parentElement;
        }
        markers.set("search-wrap", wrap);
      }
      if (side && side !== column && column.contains(side) && side.contains(pane)) markers.set("inner-side", side);
      bindSideHover(column);
      if (search) ensureCompactSearchButton(column);
    }

    for (const [name, el] of layoutMarkers) {
      if (markers.get(name) !== el) el.removeAttribute("data-wtui-" + name);
    }
    for (const [name, el] of markers) el.setAttribute("data-wtui-" + name, "1");
    layoutMarkers = markers;
    return column;
  }

  function ensureCompactSearchButton(sideCol) {
    let btn = document.getElementById("wtui-compact-search");
    if (!btn) {
      btn = document.createElement("button");
      btn.type = "button";
      btn.id = "wtui-compact-search";
      btn.title = message("searchChats", "Search chats");
      btn.textContent = "🔍";
      btn.addEventListener("click", () => {
        isExpanded = true;
        expandedBySearch = true;
        hideTooltip();
        applyBodyClasses();
        setTimeout(() => {
          const input = layoutMarkers.get("search");
          if (input) input.focus();
        }, 80);
      });
    }
    if (btn.parentElement !== sideCol) sideCol.prepend(btn);
  }

  function bindSideHover(sideCol) {
    if (sideCol.dataset.wtuiHoverBound === "1") return;
    sideCol.dataset.wtuiHoverBound = "1";

    sideCol.addEventListener("mouseenter", () => {
      if (!settings.compactMode || !settings.hoverExpand) return;
      clearTimeout(leaveTimer);
      hoverTimer = setTimeout(() => {
        isExpanded = true;
        hideTooltip();
        applyBodyClasses();
      }, 180);
    });

    sideCol.addEventListener("mouseleave", () => {
      clearTimeout(hoverTimer);
      if (!settings.compactMode || !settings.hoverExpand) return;
      leaveTimer = setTimeout(() => {
        isExpanded = false;
        applyBodyClasses();
      }, 220);
    });
  }

  function filterButtons(bar) {
    if (!bar) return [];
    const selector = bar.matches('[data-testid="chat_list_filters_row"]')
      ? 'button[id$="-filter"][aria-pressed], button[id^="label_item_"][aria-pressed], [data-testid="filter-button"] button[aria-pressed], button[data-testid="filter-button"][aria-pressed], [role="tab"][aria-selected]'
      : filterSelector;
    return Array.from(bar.querySelectorAll(selector));
  }

  function triggerNativeFilterClick(target) {
    if (!target) return;
    const before =
      target.getAttribute("aria-pressed") ||
      target.getAttribute("aria-selected") ||
      "";
    target.click();
    const after =
      target.getAttribute("aria-pressed") ||
      target.getAttribute("aria-selected") ||
      "";
    if (before === after) {
      const opts = { bubbles: true, cancelable: true, view: window };
      if (typeof PointerEvent !== "undefined") {
        target.dispatchEvent(new PointerEvent("pointerdown", opts));
      }
      target.dispatchEvent(new MouseEvent("mousedown", opts));
      if (typeof PointerEvent !== "undefined") {
        target.dispatchEvent(new PointerEvent("pointerup", opts));
      }
      target.dispatchEvent(new MouseEvent("mouseup", opts));
      target.dispatchEvent(new MouseEvent("click", opts));
    }
  }

  function findLiveFilterButton(id, label) {
    const bar =
      layoutMarkers.get("filter-bar") ||
      document.querySelector('[data-testid="chat_list_filters_row"]') ||
      document.querySelector('[data-wtui-filter-bar="1"]');
    if (!bar) return null;
    if (id) {
      const byId = document.getElementById(id);
      if (byId && bar.contains(byId)) return byId;
    }
    return filterButtons(bar).find((current) => getCleanButtonLabel(current) === label) || null;
  }

  function syncFolderRail() {
    const railFolders = document.getElementById("wtui-rail-folders");
    const sideCol = document.querySelector('[data-wtui-side="1"]');
    if (!railFolders) return;

    const filterBar =
      sideCol?.querySelector('[data-wtui-filter-bar="1"]') ||
      document.querySelector('[data-testid="chat_list_filters_row"]');

    const nativeButtons = filterButtons(filterBar);
    const items = [];
    for (const btn of nativeButtons) {
      const label = getCleanButtonLabel(btn);
      if (label) {
        items.push({ btn, id: btn.id || "", label });
      }
    }
    filterBar?.toggleAttribute("data-wtui-has-folders", items.length > 0);
    const signature = items
      .map(
        ({ btn, id, label }) =>
          `${id}:${label}:${btn.getAttribute("aria-selected") || btn.getAttribute("aria-pressed") || ""}`
      )
      .join("|");

    if (railFolders.dataset.sig === signature) return;
    railFolders.dataset.sig = signature;
    railFolders.innerHTML = "";

    items.forEach(({ btn, id, label }) => {
      const active =
        btn.getAttribute("aria-selected") === "true" ||
        btn.getAttribute("aria-pressed") === "true" ||
        btn.classList.contains("active");

      const item = document.createElement("button");
      item.type = "button";
      item.className = `wtui-rail-btn${active ? " wtui-active" : ""}`;
      item.title = label;
      item.innerHTML = `<span class="wtui-rail-icon">${getFolderIcon(btn, label)}</span><span class="wtui-rail-label"></span>`;
      item.querySelector(".wtui-rail-label").textContent = label;
      item.addEventListener("click", () => {
        const target = findLiveFilterButton(id, label) || (btn.isConnected ? btn : null);
        triggerNativeFilterClick(target);
        setTimeout(scheduleSync, 60);
        setTimeout(scheduleSync, 220);
      });
      railFolders.appendChild(item);
    });
  }

  function extractUnreadCount(row) {
    const badges = row.querySelectorAll(
       '[data-testid="unread-count"], [data-testid="unread-badge"], [data-testid="unread-message-count"], [data-wtui-unread], [aria-label*="okunmam" i], [aria-label*="unread" i]' 
    );
    for (const badge of badges) {
      const aria = (badge.getAttribute("aria-label") || "").trim();
      const lowerAria = aria.toLowerCase();
      if (
        lowerAria.includes("yok") ||
        lowerAria.includes("işaretle") ||
        lowerAria.includes("isaretle") ||
        lowerAria.includes("mark")
      ) {
        continue;
      }
      const txt = (badge.textContent || "").trim();
      const txtNum = txt.match(/\d+/);
      if (txtNum) {
        const n = parseInt(txtNum[0], 10);
        if (n > 0) return n;
        continue;
      }
      const ariaNum = aria.match(/\d+/);
      if (ariaNum) {
        const n = parseInt(ariaNum[0], 10);
        if (n > 0) return n;
        continue;
      }
      if (lowerAria === "okunmamış" || lowerAria === "okunmamış mesaj" || lowerAria === "unread" || lowerAria === "unread message") {
        return 1;
      }
    }
    return 0;
  }

  function findRowSplit(row) {
    const avatar = row.querySelector('img, [data-icon*="default-user"], [data-icon*="default-group"]');
    const title = row.querySelector("span[title], [data-wtui-title]");
    if (!avatar || !title) return null;
    for (let el = avatar; el && el !== row; el = el.parentElement) {
      const parent = el.parentElement;
      const meta = [...parent.children].find(sib => sib !== el && sib.contains(title));
      if (meta) return {flexRow: parent, avatarCol: el, metaCol: meta};
    }
    return null;
  }

  function enhanceChatRows() {
    const paneSide = document.getElementById("pane-side");
    if (!paneSide) return;

    const rows = paneSide.querySelectorAll('[role="listitem"], [role="row"], [data-wtui-chat-row="1"]');
    rows.forEach((row) => {
      row.setAttribute("data-wtui-chat-row", "1");

      const split = findRowSplit(row);
      if (split) {
        split.flexRow.setAttribute("data-wtui-row-flex", "1");
        split.avatarCol.setAttribute("data-wtui-avatar-wrap", "1");
        split.metaCol.setAttribute("data-wtui-chat-meta", "1");

        let pill = split.avatarCol.querySelector(".wtui-unread-pill");
        if (!pill) {
          pill = document.createElement("span");
          pill.className = "wtui-unread-pill";
          split.avatarCol.appendChild(pill);
        }
        const count = extractUnreadCount(row);
        const countStr = String(count);
        if (pill.dataset.count !== countStr) pill.dataset.count = countStr;
        const text = count > 99 ? "99+" : countStr;
        if (pill.textContent !== text) pill.textContent = text;
      } else {
        row.querySelectorAll(".wtui-unread-pill").forEach((pill) => {
          if (pill.dataset.count !== "0") pill.dataset.count = "0";
          if (pill.textContent !== "0") pill.textContent = "0";
        });
      }

      if (row.dataset.wtuiBound !== "1") {
        row.dataset.wtuiBound = "1";
        row.addEventListener("click", () => {
          setTimeout(scheduleSync, 150);
          setTimeout(scheduleSync, 700);
        });
        row.addEventListener("mouseenter", () => {
          const titleEl = row.querySelector("span[title], [data-wtui-title]");
          const title = titleEl
            ? titleEl.getAttribute("title") || titleEl.textContent.trim()
            : "";
          if (title) showTooltip(title, row.getBoundingClientRect());
        });
        row.addEventListener("mouseleave", hideTooltip);
      }
    });
  }

  function runSync() {
    syncQueued = false;
    if (!document.body) return;
    ensureRail();
    tagLayoutContainers();
    syncFolderRail();
    enhanceChatRows();
    applyBodyClasses();
  }

  function scheduleSync() {
    if (syncQueued) return;
    syncQueued = true;
    requestAnimationFrame(runSync);
  }

  function bindGlobalListeners() {
    narrowWindow.addEventListener("change", () => {
      hideTooltip();
      scheduleSync();
    });
    window.addEventListener("resize", scheduleSync);

    document.addEventListener("keydown", (e) => {
      if (!narrowWindow.matches && e.altKey && e.code === "KeyT" && !e.repeat && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
        e.preventDefault();
        expandedBySearch = false;
        isExpanded = !isExpanded;
        applyBodyClasses();
      } else if (e.key === "Escape" && isExpanded && expandedBySearch) {
        isExpanded = false;
        expandedBySearch = false;
        applyBodyClasses();
      }
    });

    document.addEventListener("click", (e) => {
      if (!isExpanded || !expandedBySearch) return;
      const target = e.target;
      if (!(target instanceof Element)) return;
      if (
        target.closest("#wtui-compact-search") ||
        target.closest('[data-wtui-search-wrap="1"]') ||
        target.closest('[data-wtui-search="1"]') ||
        target.closest('[data-wtui-filter-bar="1"]') ||
        target.closest("#wtui-folder-rail")
      ) {
        return;
      }
      setTimeout(() => {
        if (isExpanded && expandedBySearch) {
          isExpanded = false;
          expandedBySearch = false;
          applyBodyClasses();
        }
      }, 80);
    }, true);

    if (typeof chrome !== "undefined" && chrome.storage?.onChanged) {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== "local") return;
        for (const [k, v] of Object.entries(changes)) {
          settings[k] = v.newValue;
        }
        if (!settings.compactMode) {
          isExpanded = false;
          expandedBySearch = false;
        }
        applyBodyClasses();
      });
    }

    document.addEventListener("mousedown", (e) => {
      const target = e.target;
      if (target instanceof Element && target.closest("#pane-side")) {
        setTimeout(enhanceChatRows, 200);
        setTimeout(enhanceChatRows, 800);
        setTimeout(enhanceChatRows, 1800);
      }
    }, true);

    setInterval(() => {
      if (document.visibilityState === "visible") {
        enhanceChatRows();
      }
    }, 1000);

    const observer = new MutationObserver(() => scheduleSync());
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["aria-selected", "aria-pressed", "aria-label", "data-testid"]
    });
  }

  loadSettings(() => {
    runSync();
    bindGlobalListeners();
  });
})();
