import { create, insertMultiple, search } from "./orama.js";
import { mapCounts } from "./page.js";

const tokenizer = { language: "english", normalizationCache: new Map(), tokenize: toWords };

export function createSearch(demos) {
  const demosById = new Map(demos.map((demo) => [String(demo.id), demo]));
  const index = create({ schema: { players: "string", everything: "string" }, components: { tokenizer } });
  const documents = demos.map((demo) => {
    const players = `${demo.team1} ${demo.team2}`;
    return { id: String(demo.id), players, everything: [players, demo.pov, ...mapCounts(demo).keys(), demo.event, demo.type, demo.description].join(" ") };
  });
  insertMultiple(index, documents, documents.length);

  const findWord = (word) => {
    const find = (tolerance) => search(index, { term: word, tolerance, limit: demos.length, boost: { players: 3 } }).hits;
    const exact = find(0);
    const hits = exact.length > 0 ? exact : find(1);
    return new Map(hits.map((hit) => [hit.id, hit.score]));
  };

  // Orama's own "all words" mode misses demos and returns others, so each word is searched alone
  return (text) => {
    const [first, ...others] = toWords(text).map(findWord);
    if (!first) return [];
    const ids = [...first.keys()].filter((id) => others.every((scores) => scores.has(id)));
    const scoreOf = (id) => [first, ...others].reduce((total, scores) => total + scores.get(id), 0);
    const scored = ids.map((id) => [demosById.get(id), scoreOf(id)]);
    return scored.sort((a, b) => b[1] - a[1]).map(([demo]) => demo);
  };
}

function toWords(text) {
  const words = String(text).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().split(/[^\p{L}\p{N}]+/u);
  return [...new Set(words.filter(Boolean))];
}
