const DEFAULT_SETTINGS = {
  compactMode: true,
  hoverExpand: false,
  showFolderRail: true,
  hideNativeNav: true
};

const KEYS = Object.keys(DEFAULT_SETTINGS);

function loadSettings() {
  if (typeof chrome === "undefined" || !chrome?.storage?.local) return;
  chrome.storage.local.get(DEFAULT_SETTINGS, (items) => {
    for (const key of KEYS) {
      const el = document.getElementById(key);
      if (el) el.checked = Boolean(items[key]);
    }
  });
}

function bindEvents() {
  for (const key of KEYS) {
    const el = document.getElementById(key);
    if (!el) continue;
    el.addEventListener("change", () => {
      if (typeof chrome === "undefined" || !chrome?.storage?.local) return;
      chrome.storage.local.set({ [key]: el.checked });
    });
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const i18n = globalThis.chrome?.i18n;
  if (i18n) {
    document.documentElement.lang = i18n.getUILanguage();
    document.title = i18n.getMessage("extensionName") || document.title;
    for (const element of document.querySelectorAll("[data-i18n]")) {
      element.textContent = i18n.getMessage(element.dataset.i18n) || element.textContent;
    }
  }
  loadSettings();
  bindEvents();
});
