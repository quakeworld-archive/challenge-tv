const PAGE_SIZE = 50;
const LIST_SIZE = 5;
const MENU_TYPES = ["1v1", "2v2", "3v3", "4v4", "CTF", "FFA", "CA", "MidAir", "Trick", "Demo Pack"];
const POPULAR_PLAYERS = ["dag", "def", "griffin", "Locktar", "ParadokS", "Pietro", "rat", "Reload", "reppie"];
const GAME_NAMES = { Quakeworld: "QuakeWorld", NQ: "NetQuake", QWTF: "Team Fortress", QWCTF: "Capture the Flag", QWCA: "Clan Arena" };
const COLUMNS = [
  ["added", "Added", "desc"],
  ["team1", "Team A", "asc"],
  ["team2", "Team B", "asc"],
  ["pov", "POV", "asc"],
  ["map", "Map", "asc"],
  ["game", "Game", "asc"],
  ["type", "Type", "asc"],
  ["comments", "Cs", "desc"],
  ["downloads", "DLs", "desc"],
];
const GROUPS = { events: ["event", "Events"], types: ["type", "Types"], maps: ["map", "Maps"], countries: ["country", "Countries"] };
const FILTERS = ["game", "type", "event", "map", "country", "player", "pov", "searchtext"];

export function toDemos({ fields, rows }) {
  return rows.map((row) => Object.fromEntries(fields.map((field, index) => [field, row[index]])));
}

export function mapCounts(demo) {
  const counts = new Map();
  for (const map of demo.maps) counts.set(map, (counts.get(map) ?? 0) + 1);
  return counts;
}

export function renderMenu(demos) {
  const latest = demos.slice(0, 10).map((demo) => `<li>${demoLink(demo)}</li>`);
  const players = POPULAR_PLAYERS.map((name) => `<li>${link({ mode: "demos", player: name }, name)}</li>`);
  const games = Object.entries(GAME_NAMES).map(([game, name]) => {
    const played = demos.filter((demo) => demo.game === game);
    const types = MENU_TYPES.map((type) => [type, played.filter((demo) => demo.type === type).length]).filter(([, count]) => count > 0);
    return menuBox(
      counted(link({ mode: "demos", game }, name), played.length),
      types.map(([type, count]) => `<li>${counted(link({ mode: "demos", game, type }, type), count)}</li>`),
    );
  });
  const lists = [
    link({ mode: "demos", sort: "comments", dir: "desc" }, "Most Commented"),
    link({ mode: "demos", sort: "downloads", dir: "desc" }, "Most Downloaded"),
    link({ mode: "demos", sort: "rating", dir: "desc" }, "Best Rating"),
  ].map((item) => `<li>${item}</li>`);
  return [menuBox("Last 10 Demos", latest), menuBox("Popular Players", players), menuBox("Lists", lists), ...games].join("");
}

export function renderMain(params, demos, detail) {
  const mode = params.get("mode");
  if (mode === "demodetail") return renderDemo(demos.find((demo) => demo.id === Number(params.get("demo"))), detail);
  if (mode in GROUPS) return renderGroup(mode, demos);
  if (mode === "demos") return renderList(params, demos);
  return renderFront(demos);
}

export function titleOf(params, demos) {
  const mode = params.get("mode");
  if (mode === "demodetail") {
    const demo = demos.find((candidate) => candidate.id === Number(params.get("demo")));
    return demo ? `Challenge-TV - ${versus(demo)}` : "Challenge-TV";
  }
  if (mode in GROUPS) return `Challenge-TV - ${GROUPS[mode][1]}`;
  if (mode === "demos") return `Challenge-TV - ${filterText(params) || "Demos"}`;
  return "Challenge-TV";
}

function renderFront(demos) {
  const sum = (field) => demos.reduce((total, demo) => total + demo[field], 0).toLocaleString("en-US");
  const top = (field) => [...demos].sort((a, b) => b[field] - a[field]).slice(0, LIST_SIZE);
  const ranking = (title, field) =>
    `<section class="box"><h2>${title}</h2><ul class="ranking">${top(field)
      .map((demo) => `<li>${counted(demoLink(demo), demo[field].toLocaleString("en-US"))}</li>`)
      .join("")}</ul></section>`;
  return `<section class="box about"><h2>About...</h2>
<p>Welcome to Challenge-TV! CHTV was started in 2000 by dethkultur, Hoony, DonKing and Agent, and was the #1 source for game recordings.</p>
<p>This is an archive of its Quake and QuakeWorld demos: ${demos.length.toLocaleString("en-US")} demos, ${sum("comments")} comments and ${sum("downloads")} downloads from 2000 to 2012.</p></section>
<div class="rankings">${ranking("Most Commented", "comments")}${ranking("Most Downloaded", "downloads")}</div>
${demoTable(demos.slice(0, PAGE_SIZE), new URLSearchParams("mode=demos"), demos.length)}
<p class="pages">${link({ mode: "demos", page: 2 }, "Next page")}</p>`;
}

function renderList(params, demos) {
  const found = sortDemos(demos.filter((demo) => isMatch(demo, params)), params);
  const pageCount = Math.max(1, Math.ceil(found.length / PAGE_SIZE));
  const page = Math.min(pageCount, Math.max(1, Number(params.get("page")) || 1));
  const heading = filterText(params);
  const shown = found.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  return `${heading ? `<h1>${escapeHtml(heading)}</h1>` : ""}${demoTable(shown, params, found.length)}${pager(params, page, pageCount)}`;
}

function renderDemo(demo, detail) {
  if (!demo) return `<section class="box"><h2>Demo Details</h2><p>This demo is not in the archive. Only Quake and QuakeWorld demos were kept.</p></section>`;
  const facts = [
    ["POV", link({ mode: "demos", pov: demo.pov }, demo.pov)],
    ["Game", link({ mode: "demos", game: demo.game }, GAME_NAMES[demo.game])],
    ["Type", link({ mode: "demos", type: demo.type }, demo.type)],
    ["Map", mapLinks(demo)],
    ["Event", demo.event && link({ mode: "demos", event: demo.event }, demo.event)],
    ["Downloads", demo.downloads > 0 && demo.downloads.toLocaleString("en-US")],
    ["Rating", demo.votes > 0 && `${demo.rating} / 5 (${demo.votes} ${demo.votes === 1 ? "vote" : "votes"})`],
    ["Date Added", demo.added],
    ["Submitted By", escapeHtml(demo.uploader)],
  ];
  const comments = detail.comments.map(
    ([number, flag, author, date, text]) =>
      `<article id="c${number}"><header>${number}. ${flagImage(flag)}<b>${escapeHtml(author || "Anonymous")}</b> on <b>${date}</b></header><p>${commentHtml(text)}</p></article>`,
  );
  return `<section class="box demo"><h2>Demo Details</h2>
<h1>${flagImage(demo.flag1)}${playerLink(demo.team1)} vs ${playerLink(demo.team2)}${flagImage(demo.flag2, "after")}</h1>
<dl>${facts
    .filter(([, value]) => value)
    .map(([name, value]) => `<div><dt>${name}:</dt> <dd>${value}</dd></div>`)
    .join("")}</dl>
${demo.description ? `<p class="description">${commentHtml(demo.description)}</p>` : ""}
<p class="download">${downloadLinks(demo, detail.files)}${demo.size ? `<small>Size (${demo.size})</small>` : ""}</p></section>
<section class="box comments"><h2>Demo Comments</h2>${comments.join("") || "<p>No comments.</p>"}</section>`;
}

function downloadLinks(demo, files) {
  if (files.length === 0) {
    const labels = demo.maps.length > 1 ? demo.maps.map(escapeHtml) : ["NOW"];
    return `<span class="files missing">${labels.map((label) => `<a href="#MISSING-DEMO-${demo.id}" title="Demo is missing">DOWNLOAD ${label}</a>`).join("")}</span>`;
  }
  const maps = files.map(([map]) => map);
  const links = files.map(([map, sha256], index) => {
    const isRepeated = maps.indexOf(map) !== maps.lastIndexOf(map);
    const number = maps.slice(0, index + 1).filter((name) => name === map).length;
    const label = files.length === 1 ? "DOWNLOAD NOW" : `DOWNLOAD ${escapeHtml(map.toLowerCase())}${isRepeated ? ` (${number})` : ""}`;
    return `<a href="https://demos.quake.world/${sha256.slice(0, 3)}/${sha256}">${label}</a>`;
  });
  return `<span class="files">${links.join("")}</span>`;
}

function renderGroup(mode, demos) {
  const [field, name] = GROUPS[mode];
  const counts = new Map();
  for (const demo of demos) {
    for (const value of groupValues(demo, field)) {
      const key = value.toLowerCase();
      const group = counts.get(key) ?? { name: value, count: 0 };
      group.count += 1;
      counts.set(key, group);
    }
  }
  const groups = [...counts.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  const label = (group) => (field === "country" ? `${flagImage(group.name)}${countryName(group.name)}` : escapeHtml(group.name));
  return `<section class="box"><h2>${name} [${groups.length}]</h2><ul class="groups">${groups
    .map((group) => `<li>${counted(`<a href="${query({ mode: "demos", [field]: group.name })}">${label(group)}</a>`, group.count)}</li>`)
    .join("")}</ul></section>`;
}

function demoTable(demos, params, foundCount) {
  const head = COLUMNS.map(([field, name, firstDir]) => {
    const isSorted = params.get("sort") === field;
    const dir = isSorted ? (params.get("dir") === "asc" ? "desc" : "asc") : firstDir;
    return `<th class="${field}"><a href="${query({ ...Object.fromEntries(params), mode: "demos", sort: field, dir, page: "" })}">${name}</a></th>`;
  });
  const rows = demos.map(
    (demo) => `<tr><td class="added"><a href="${demoAddress(demo)}">${demo.added}</a></td>
<td>${flagImage(demo.flag1)}<a href="${demoAddress(demo)}">${escapeHtml(demo.team1)}</a></td><td>${flagImage(demo.flag2)}<a href="${demoAddress(demo)}">${escapeHtml(demo.team2)}</a></td>
<td>${link({ mode: "demos", pov: demo.pov }, demo.pov)}</td><td class="map">${mapLinks(demo)}</td><td class="game">${link({ mode: "demos", game: demo.game }, demo.game === "Quakeworld" ? "QW" : demo.game)}</td>
<td class="type">${link({ mode: "demos", type: demo.type }, demo.type)}</td><td class="comments"><a href="${demoAddress(demo)}">${demo.comments}</a></td><td class="downloads">${demo.downloads || ""}</td></tr>`,
  );
  return `<section class="box list"><h2>Demos [${foundCount.toLocaleString("en-US")}]</h2><table><thead><tr>${head.join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></section>`;
}

function pager(params, page, pageCount) {
  if (pageCount === 1) return "";
  const to = (number, name) => `<a href="${query({ ...Object.fromEntries(params), page: number })}">${name}</a>`;
  return `<p class="pages">${page > 1 ? to(page - 1, "Previous page") : ""} <span>Page ${page} of ${pageCount}</span> ${page < pageCount ? to(page + 1, "Next page") : ""}</p>`;
}

function isMatch(demo, params) {
  const has = (field, isEqual) => !params.get(field) || isEqual(params.get(field).toLowerCase());
  return (
    has("game", (text) => demo.game.toLowerCase() === text) &&
    has("type", (text) => demo.type.toLowerCase() === text) &&
    has("event", (text) => demo.event.toLowerCase() === text) &&
    has("pov", (text) => demo.pov.toLowerCase() === text) &&
    has("map", (text) => groupValues(demo, "map").includes(text)) &&
    has("country", (text) => groupValues(demo, "country").includes(text)) &&
    has("player", (text) => `${demo.team1} ${demo.team2}`.toLowerCase().includes(text))
  );
}

function sortDemos(demos, params) {
  const field = params.get("sort");
  if (!demos.length || !(field in demos[0])) return demos;
  const direction = params.get("dir") === "asc" ? 1 : -1;
  const compare = (a, b) => (typeof a[field] === "number" ? a[field] - b[field] : a[field].localeCompare(b[field], "en", { sensitivity: "base" }));
  return [...demos].sort((a, b) => direction * compare(a, b) || b.votes - a.votes || b.id - a.id);
}

function groupValues(demo, field) {
  if (field === "map") return [...mapCounts(demo).keys()];
  if (field === "country") return [...new Set([demo.flag1, demo.flag2].filter(Boolean))];
  return demo[field] ? [demo[field]] : [];
}

function filterText(params) {
  return FILTERS.filter((field) => params.get(field))
    .map((field) => (field === "country" ? countryName(params.get(field)) : (GAME_NAMES[params.get(field)] ?? params.get(field))))
    .join(", ");
}

function countryName(code) {
  return new Intl.DisplayNames("en", { type: "region" }).of(code.toUpperCase());
}

function commentHtml(text) {
  const demoAddresses = /(?:https?:\/\/)?(?:www\.)?challenge-tv\.com(?::80)?\/(?:index\.php)?(?:\?mode=demodetail&demo=|demos\/view\/)(\d+)[^\s<]*/gi;
  return escapeHtml(text)
    .replaceAll("&amp;", "&")
    .replace(demoAddresses, (address, id) => `<a href="${query({ mode: "demodetail", demo: id })}">${address}</a>`)
    .replaceAll("\n", "<br>");
}

function mapLinks(demo) {
  return [...mapCounts(demo)].map(([map, count]) => `${link({ mode: "demos", map }, map)}${count > 1 ? ` x${count}` : ""}`).join(" ");
}

function playerLink(name) {
  return link({ mode: "demos", player: name }, name);
}

function demoLink(demo) {
  return `<a href="${demoAddress(demo)}">${escapeHtml(versus(demo))}</a>`;
}

function demoAddress(demo) {
  return query({ mode: "demodetail", demo: demo.id });
}

function versus(demo) {
  return `${demo.team1} vs ${demo.team2}`;
}

function flagImage(code, className = "") {
  return code ? `<img class="flag ${className}" src="flags/${code}.svg" alt="${code}" width="16" height="12">` : "";
}

function menuBox(title, items) {
  return `<section class="box"><h2>${title}</h2><ul>${items.join("")}</ul></section>`;
}

function counted(item, count) {
  return `<span>${item}</span><span class="count">[${count}]</span>`;
}

function link(params, name) {
  return `<a href="${query(params)}">${escapeHtml(name)}</a>`;
}

function query(params) {
  const filled = Object.entries(params).filter(([, value]) => value !== "" && value !== null);
  return escapeHtml(`?${new URLSearchParams(filled)}`);
}

function escapeHtml(text) {
  return String(text).replace(/[&<>"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[character]);
}
