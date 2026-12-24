import { renderMain, titleOf, toDemos } from "./page.js";

const DETAILS_PER_FILE = 1000;
const TYPING_PAUSE_MS = 80;
const main = document.querySelector("main");
const searchBox = document.querySelector('input[type="search"]');
const demosLoaded = loadJson("data/demos.json").then(toDemos);
let searchLoaded;
let typingTimer;

if (location.search) openAddress();

addEventListener("popstate", openAddress);

document.addEventListener("click", (event) => {
  const anchor = event.target.closest('a[href^="?"], a[href="./"]');
  const isPlainClick = event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey;
  if (!anchor || !isPlainClick) return;
  event.preventDefault();
  go(anchor.href);
});

searchBox.form.addEventListener("submit", (event) => {
  event.preventDefault();
  go(searchAddress());
});

searchBox.addEventListener("focus", loadSearch, { once: true });

searchBox.addEventListener("input", () => {
  clearTimeout(typingTimer);
  typingTimer = setTimeout(() => {
    const wasSearching = new URLSearchParams(location.search).has("searchtext");
    history[wasSearching ? "replaceState" : "pushState"](null, "", searchAddress());
    show();
  }, TYPING_PAUSE_MS);
});

function searchAddress() {
  const text = searchBox.value.trim();
  return text ? `?${new URLSearchParams({ mode: "demos", searchtext: text })}` : "./";
}

async function go(address) {
  clearTimeout(typingTimer);
  history.pushState(null, "", address);
  await openAddress();
  scrollTo(0, 0);
}

function openAddress() {
  searchBox.value = new URLSearchParams(location.search).get("searchtext") ?? "";
  return show();
}

async function show() {
  const address = location.href;
  const params = new URLSearchParams(location.search);
  try {
    const demos = await demosLoaded;
    const searchText = params.get("searchtext") ?? "";
    const found = searchText ? (await loadSearch())(searchText) : demos;
    const detail = params.get("mode") === "demodetail" ? await loadDetail(Number(params.get("demo"))) : undefined;
    if (address !== location.href) return;
    main.innerHTML = renderMain(params, found, detail);
    document.title = titleOf(params, demos);
  } catch {
    main.innerHTML = '<section class="box"><h2>Challenge-TV</h2><p>The demo data could not be loaded. Reload the page to try again.</p></section>';
  }
  document.documentElement.classList.remove("is-loading");
}

function loadSearch() {
  searchLoaded ??= Promise.all([demosLoaded, import("./search.js")]).then(([demos, { createSearch }]) => createSearch(demos));
  return searchLoaded;
}

async function loadDetail(id) {
  const details = await loadJson(`data/details/${Math.floor(id / DETAILS_PER_FILE)}.json`).catch(() => ({}));
  return details[id] ?? { files: [], comments: [] };
}

async function loadJson(address) {
  const response = await fetch(address, { cache: "no-cache" });
  if (!response.ok) throw new Error(`${address}: ${response.status}`);
  return response.json();
}
