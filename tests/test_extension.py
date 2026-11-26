import json
import os
from itertools import product
from pathlib import Path
from playwright.sync_api import sync_playwright

EXT_DIR = Path(__file__).resolve().parent.parent

MOCK_HTML = """<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8" />
  <title>WhatsApp Mock</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: sans-serif; height: 100vh; overflow: hidden; }
    #app { width: 100vw; height: 100vh; display: flex; }
    .two { width: 100%; height: 100%; display: grid; grid-template-columns: 64px 380px 1fr; }
    .native-nav { width: 64px; height: 100%; background: #f0f2f5; flex-shrink: 0; }
    .left-col { height: 100%; display: flex; flex-direction: column; background: #fff; border-right: 1px solid #ddd; }
    .side-header { height: 56px; display: flex; align-items: center; justify-content: space-between; padding: 0 16px; }
    .search-wrap { padding: 8px 12px; }
    .search-wrap input { width: 100%; padding: 6px 10px; }
    .filter-bar { display: flex; gap: 6px; padding: 6px 12px; }
    .filter-bar button { padding: 4px 10px; border-radius: 14px; border: 1px solid #ccc; background: #fff; cursor: pointer; }
    .filter-bar button[aria-selected="true"] { background: #d9fdd3; }
    #side { flex: 1; display: flex; flex-direction: column; min-height: 0; }
    #pane-side { flex: 1; overflow-y: auto; }
    [role="listitem"] { display: flex; align-items: center; padding: 10px 14px; cursor: pointer; }
    [role="listitem"] > div { display: flex; align-items: center; width: 100%; gap: 12px; }
    .avatar-col { width: 48px; height: 48px; flex-shrink: 0; position: relative; }
    .avatar-col img { width: 48px; height: 48px; border-radius: 50%; background: #cbd5e1; display: block; }
    .meta-col { flex: 1; min-width: 0; }
    .unread-badge { background: #25d366; color: #fff; border-radius: 999px; padding: 1px 6px; font-size: 11px; }
    #main { flex: 1; height: 100%; background: #efeae2; display: flex; align-items: center; justify-content: center; }
  </style>
</head>
<body>
  <div id="app">
    <div class="two">
      <header class="native-nav" role="navigation" aria-label="Gezinme">Nav</header>
      <div class="left-col">
        <div class="side-header">
          <h1>WhatsApp</h1>
          <div>
            <button><svg><title>ic-more-vert</title></svg></button>
            <button><svg><title>ic-add</title></svg></button>
          </div>
        </div>
        <div class="search-wrap"><input type="text" placeholder="Aratın" /></div>
        <div class="filter-bar" role="tablist">
          <button role="tab" aria-selected="true">Tümü</button>
          <button role="tab" aria-selected="false">Proje</button>
          <button role="tab" aria-selected="false">Gruplar</button>
          <button aria-label="Diğer"><svg><title>ic-arrow-down</title></svg></button>
        </div>
        <div id="side">
          <div id="pane-side">
            <div role="listitem" aria-selected="false">
              <div>
                <div>
                  <div class="avatar-col"><img alt="A1" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==" /></div>
                  <div class="meta-col"><span title="Ece">Ece</span><div>Son mesaj</div></div>
                </div>
              </div>
            </div>
            <div role="listitem" aria-selected="true">
              <div>
                <div>
                  <div class="avatar-col"><img alt="A2" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==" /></div>
                  <div class="meta-col"><span title="Deniz">Deniz</span><span aria-label="3 okunmamış mesaj" class="unread-badge">3</span></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div id="main">Sohbet Alanı</div>
      <div id="menu-overlay" style="position:absolute; right:0; top:0; width:60px">Menü</div>
    </div>
  </div>
  <script>
    document.querySelectorAll('.filter-bar button').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.filter-bar button').forEach((b) => b.setAttribute('aria-selected', 'false'));
        btn.setAttribute('aria-selected', 'true');
      });
    });
  </script>
</body>
</html>
"""


VIEWPORTS = [(800, 900), (960, 1080), (1280, 720), (1366, 768),
             (1440, 900), (1920, 1080), (2560, 1440)]
SCALE_FACTORS = (1, 1.25, 1.5, 2)
THEMES = ("light", "dark")
LOCALES = ("en", "tr")


def run_layout_matrix(browser):
    for (width, height), scale, theme, locale in product(
        VIEWPORTS, SCALE_FACTORS, THEMES, LOCALES
    ):
        with browser.new_context(
            viewport={"width": width, "height": height},
            device_scale_factor=scale, color_scheme=theme,
        ) as context:
            case = (width, height, scale, theme, locale)
            page = context.new_page()
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.set_content(MOCK_HTML)
            messages = json.loads(
                (EXT_DIR / "_locales" / locale / "messages.json").read_text(encoding="utf-8")
            )
            page.evaluate("""({messages, theme}) => {
              window.chrome ??= {};
              window.chrome.i18n = {getMessage: key => messages[key]?.message};
              document.body.classList.add(theme);
              document.documentElement.lang = 'de';
              document.querySelector('.native-nav').setAttribute('aria-label', 'Navigation auf Deutsch');
              const bar = document.querySelector('.filter-bar');
              bar.dataset.testid = 'chat_list_filters_row';
              Object.assign(bar.children[0], {id: 'all-filter', textContent: 'Alle'});
              Object.assign(bar.children[1], {id: 'unread-filter', textContent: 'Ungelesen'});
              for (const button of [...bar.children].slice(0, 2)) {
                button.setAttribute('aria-pressed', button.getAttribute('aria-selected'));
              }
              const badge = document.querySelector('.unread-badge');
              badge.dataset.testid = 'unread-count';
              badge.setAttribute('aria-label', '3 ungelesene Nachrichten');
              for (const proto of [Document.prototype, Element.prototype]) {
                for (const method of ['querySelector', 'querySelectorAll', 'matches', 'closest']) {
                  const original = proto[method];
                  if (!original) continue;
                  proto[method] = function(selector, ...rest) {
                    if (selector.includes(':has(')) throw new DOMException('Unsupported selector', 'SyntaxError');
                    return original.call(this, selector, ...rest);
                  };
                }
              }
            }""", {"messages": messages, "theme": theme})
            page.add_style_tag(path=str(EXT_DIR / "styles.css"))
            page.add_script_tag(path=str(EXT_DIR / "content.js"))
            page.wait_for_selector("#wtui-folder-rail")
            assert page.evaluate("devicePixelRatio") == scale, case
            assert page.locator(".native-nav").is_hidden(), case
            assert page.locator(".wtui-unread-pill:visible").inner_text() == "3", case
            assert page.locator("#wtui-compact-search").get_attribute("title") == messages["searchChats"]["message"], case
            assert page.locator("#wtui-rail-folders .wtui-rail-icon").first.inner_text() == "\U0001f4ac", case
            assert page.locator("#wtui-folder-rail").evaluate(
                "el => getComputedStyle(el).backgroundColor"
            ) == {"light": "rgb(232, 239, 247)", "dark": "rgb(41, 58, 76)"}[theme], case
            for expanded in (False, True, False):
                if expanded != page.locator("body").evaluate("el => el.classList.contains('wtui-expanded')"):
                    page.evaluate("""document.dispatchEvent(new KeyboardEvent('keydown', {
                      altKey: true, code: 'KeyT', key: '\u2020', bubbles: true,
                    }))""")
                page.wait_for_function(
                    "expanded => document.body.classList.contains('wtui-expanded') === expanded", arg=expanded
                )
                assert page.evaluate("""() => [document.documentElement, document.body, document.querySelector('#app')]
                    .every(el => el.scrollWidth <= el.clientWidth)"""), case
                pane = page.locator("#pane-side").bounding_box()
                main = page.locator("#main").bounding_box()
                assert pane and pane["height"] > 300 and pane["width"] > 0, case
                assert main and main["x"] >= pane["x"] + pane["width"] - 1, case
            assert not errors, (case, errors)


def run_tests():
    # 1. Manifest check
    manifest = json.loads((EXT_DIR / "manifest.json").read_text(encoding="utf-8"))
    assert manifest["manifest_version"] == 3, "Manifest v3 olmali"
    assert manifest["host_permissions"] == ["https://web.whatsapp.com/*"], "Yalniz web.whatsapp.com"
    assert manifest["permissions"] == ["storage"], "Yalniz storage izni"
    assert manifest["default_locale"] == "en"
    assert manifest["minimum_chrome_version"] == "109"
    assert set(manifest["icons"]) == {"16", "48", "128"}
    assert all((EXT_DIR / filename).is_file() for filename in manifest["icons"].values())
    for filename in ("content.js", "styles.css"):
        assert ":has(" not in (EXT_DIR / filename).read_text(encoding="utf-8")


    # 2. Playwright DOM & CSS verification on mock WhatsApp Web
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True, executable_path=os.environ.get("WTUI_CHROMIUM"), args=["--disable-gpu"])
        page = browser.new_page(viewport={"width": 1280, "height": 800})
        page.set_content(MOCK_HTML)
        page.add_style_tag(path=str(EXT_DIR / "styles.css"))
        page.add_script_tag(path=str(EXT_DIR / "content.js"))
        page.wait_for_timeout(150)

        assert page.locator("#menu-overlay").is_visible(), "Dar bir menü katmanı gezinme çubuğu değildir"
        assert page.locator(".wtui-unread-pill").count() == 2, "Her avatarın tek rozeti olmalı"
        assert page.locator(".avatar-col img:visible").count() == 2

        # Verify Telegram folder rail exists and has 3 filter buttons
        rail = page.locator("#wtui-folder-rail")
        assert rail.is_visible(), "Sol Telegram klasor cubugu gorunur olmali"
        folder_btns = page.locator("#wtui-rail-folders .wtui-rail-btn")
        assert folder_btns.count() == 3, f"3 klasor bekleniyor, bulundu: {folder_btns.count()}"
        assert folder_btns.nth(0).inner_text().strip().endswith("Tümü")
        assert folder_btns.nth(1).inner_text().strip().endswith("Proje")

        # Verify compact chat strip width <= 84px, #pane-side height > 400px, and main pane expanded
        side_box = page.locator('[data-wtui-side="1"]').bounding_box()
        pane_box = page.locator("#pane-side").bounding_box()
        main_box = page.locator("#main").bounding_box()
        assert side_box and side_box["width"] <= 84, f"Dar serit <= 84px olmali, bulunan: {side_box}"
        assert pane_box and pane_box["height"] > 400, f"#pane-side yuksekligi korunmali: {pane_box}"
        assert main_box and main_box["width"] >= 1100, f"Ana sohbet alani genis olmali: {main_box}"

        # Verify unread pill on Deniz row and that it clears when chat is read
        pill = page.locator('[role="listitem"]').nth(1).locator(".wtui-unread-pill")
        assert pill.inner_text().strip() == "3", f"Okunmamis rozeti 3 olmali, bulunan: {pill.inner_text()}"
        page.evaluate("""() => {
          const b = document.querySelector('.unread-badge');
          b.textContent = '';
          b.setAttribute('aria-label', '0 okunmamış mesaj');
        }""")
        page.wait_for_timeout(120)
        assert pill.get_attribute("data-count") == "0", f"Okununca rozet 0 olmali, bulunan: {pill.get_attribute('data-count')}"
        assert pill.is_hidden(), "Okununca rozet gizlenmeli"

        # Verify clicking folder button in rail triggers native filter tab
        folder_btns.nth(1).click()
        page.wait_for_timeout(120)
        project_selected = page.locator('.filter-bar button').nth(1).get_attribute("aria-selected")
        assert project_selected == "true" or folder_btns.nth(1).evaluate("el => el.classList.contains('wtui-active')")

        # Verify toggle button expands and collapses chat strip
        page.locator("#wtui-toggle-compact").click()
        page.wait_for_timeout(220)
        expanded_box = page.locator("#side").bounding_box()
        assert expanded_box["width"] > 200, f"Genisletme sonrasi #side genislemeli: {expanded_box}"

        page.locator("#wtui-toggle-compact").click()
        page.wait_for_timeout(220)
        collapsed_box = page.locator("#side").bounding_box()
        assert collapsed_box["width"] <= 84, f"Tekrar daralmali: {collapsed_box}"

        # Recreate the measured 813px shell, nested sidebar and virtual row geometry.
        page = browser.new_page(viewport={"width": 813, "height": 943})
        page.set_content(MOCK_HTML)
        page.evaluate("""() => {
          const shell = document.querySelector('.two');
          shell.dataset.testid = 'wa-web-main-screen';
          shell.style.display = 'flex';
          const outer = document.querySelector('.left-col');
          outer.style.flex = '0 0 45%';
          const nav = document.querySelector('.native-nav');
          nav.dataset.testid = 'chatlist-header';
          nav.innerHTML = '<div data-testid="navbar-primary-section"></div>';
          const header = document.createElement('header');
          header.dataset.testid = 'chatlist-header';
          header.innerHTML = '<button>Yeni sohbet</button>';
          outer.querySelector('.side-header').replaceWith(header);
          const side = document.querySelector('#side');
          side.style.height = '100%';
          const filters = document.querySelector('.filter-bar');
          filters.dataset.testid = 'chat_list_filters_row';
          filters.setAttribute('role', 'group');
          filters.innerHTML = '<button id="all-filter" aria-pressed="true">Tümü</button>' +
            '<button id="label_item_42" aria-pressed="false">Proje</button>' +
            '<button id="additional-filters" aria-pressed="false">Diğer filtreler</button>';
          side.prepend(filters);
          side.prepend(document.querySelector('.search-wrap'));
          const grid = document.createElement('div');
          grid.setAttribute('role', 'grid');
          grid.style.position = 'relative';
          const pane = document.querySelector('#pane-side');
          for (const [i, row] of [...pane.children].entries()) {
            row.setAttribute('role', 'row');
            row.firstElementChild.setAttribute('role', 'gridcell');
            Object.assign(row.style, {position:'absolute', top: i*72+'px', width:'100%'});
            grid.append(row);
          }
          pane.append(grid);
        }""")
        page.add_style_tag(path=str(EXT_DIR / "styles.css"))
        page.add_script_tag(path=str(EXT_DIR / "content.js"))
        assert page.locator("[data-wtui-side]").count() == 1
        assert page.locator("#pane-side").bounding_box()["height"] > 800
        assert page.locator("#main").bounding_box()["width"] >= 660
        assert page.locator(".search-wrap").is_hidden(), "Dar modda yerel arama kapsayicisi gizlenmeli"
        filter_box = page.locator('[data-testid="chat_list_filters_row"]').bounding_box()
        assert filter_box and filter_box["width"] >= 1000, f"Filtre satiri ekran disinda tam genislikte kalmali: {filter_box}"
        # Hovering avatar strip must NOT expand by default
        page.locator('[data-wtui-side="1"]').hover()
        page.wait_for_timeout(260)
        assert page.locator('[data-wtui-side="1"]').bounding_box()["width"] <= 84, "Varsayilan olarak hover ile genislememeli"
        # Clicking compact search button expands and focuses search input, Escape collapses
        page.locator("#wtui-compact-search").click()
        page.wait_for_timeout(160)
        assert page.locator('[data-wtui-side="1"]').bounding_box()["width"] > 200, "Arama dugmesiyle genislemeli"
        page.keyboard.press("Escape")
        page.wait_for_timeout(120)
        assert page.locator('[data-wtui-side="1"]').bounding_box()["width"] <= 84, "Escape ile tekrar daralmali"
        # Clicking compact search then clicking a chat row collapses back
        page.locator("#wtui-compact-search").click()
        page.wait_for_timeout(160)
        page.locator("#main").click()
        page.wait_for_timeout(140)
        assert page.locator('[data-wtui-side="1"]').bounding_box()["width"] <= 84, "Arama sonrasi disari tiklayinca daralmali"
        avatar = page.locator(".avatar-col img").first
        assert avatar.evaluate("""el => {
          const r = el.getBoundingClientRect();
          return document.elementFromPoint(r.x+r.width/2, r.y+r.height/2) === el;
        }""")
        rail_labels = page.locator("#wtui-rail-folders .wtui-rail-label")
        assert rail_labels.all_text_contents() == ["Tümü", "Proje"]
        page.evaluate("""() => {
          const old = document.getElementById('label_item_42');
          const replacement = old.cloneNode(true);
          replacement.onclick = () => replacement.setAttribute('aria-pressed','true');
          old.replaceWith(replacement);
        }""")
        rail_labels.nth(1).click()
        assert page.locator("#label_item_42").get_attribute("aria-pressed") == "true"
        page.keyboard.press("Alt+t")
        assert page.locator("#additional-filters").is_visible()
        assert page.get_by_text("Yeni sohbet").is_visible()
        page.keyboard.press("Alt+t")
        page.locator("#wtui-toggle-native-nav").click()
        assert page.locator(".native-nav").is_visible()
        assert page.locator("#menu-overlay").is_visible()
        page.locator("#wtui-toggle-native-nav").click()
        page.evaluate("document.querySelector('#main').remove()")
        page.wait_for_function("!document.querySelector('[data-wtui-main-col]') && document.querySelector('.left-col').hasAttribute('data-wtui-side')")
        assert page.locator(".native-nav").is_hidden()
        assert page.locator("#pane-side").bounding_box()["height"] > 800
        page.keyboard.press("Alt+t")
        assert page.get_by_text("Yeni sohbet").is_visible()
        page.keyboard.press("Alt+t")
        page.evaluate("""() => {
          const welcome = document.createElement('div');
          welcome.style.flex = '0 0 346px';
          welcome.innerHTML = '<section data-testid="intro-panel"></section>';
          document.querySelector('.two').append(welcome);
        }""")
        page.wait_for_function("document.querySelector('[data-wtui-main-col]')?.offsetWidth > 660")
        page.evaluate("""() => {
          const overlay = document.querySelector('#menu-overlay');
          overlay.innerHTML = '<div data-testid="drawer-middle" style="border-left:1px solid black"><div><span></span></div></div>';
        }""")
        drawer = page.locator('[data-testid="drawer-middle"]')
        page.wait_for_function("document.querySelector('[data-wtui-empty-drawer]')")
        assert drawer.evaluate("el => getComputedStyle(el).borderLeftColor") == "rgba(0, 0, 0, 0)"
        drawer.locator("span").evaluate("el => el.append(document.createElement('button'))")
        page.wait_for_function("!document.querySelector('[data-wtui-empty-drawer]')")
        assert drawer.evaluate("el => getComputedStyle(el).borderLeftColor") == "rgb(0, 0, 0)"

        # Verify popup.html loads cleanly without JS errors
        errors = []
        page2 = browser.new_page()
        page2.on("pageerror", lambda e: errors.append(str(e)))
        page2.goto((EXT_DIR / "popup.html").as_uri())
        assert page2.locator("input[type='checkbox']").count() == 4
        assert not errors, f"Popup JS hatasi: {errors}"

        narrow = browser.new_page(viewport={"width": 600, "height": 900})
        narrow.set_content(MOCK_HTML)
        narrow.add_style_tag(path=str(EXT_DIR / "styles.css"))
        narrow.add_script_tag(path=str(EXT_DIR / "content.js"))
        assert narrow.locator(".native-nav").is_visible()
        assert narrow.locator("#wtui-folder-rail").is_hidden()
        narrow.set_viewport_size({"width": 800, "height": 900})
        narrow.wait_for_selector("#wtui-folder-rail")
        assert narrow.locator(".native-nav").is_hidden()
        narrow.close()
        run_layout_matrix(browser)
        browser.close()
    print("ALL_EXTENSION_TESTS_PASSED")


if __name__ == "__main__":
    run_tests()
