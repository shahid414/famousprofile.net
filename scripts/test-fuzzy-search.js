/**
 * Typo-tolerant person-name search tests (local, offline).
 *
 * Run: node scripts/test-fuzzy-search.js
 *
 * Transpiles src/lib/searchIntent.ts + src/lib/searchRank.ts in-memory
 * (typescript is already a devDependency), loads the real dataset, and
 * asserts the local-search leg exactly as smartSearch runs it
 * (parse intent -> scoreLocalProfile -> sort -> dedup). The Wikipedia
 * leg needs network and is not exercised here; its title gate is
 * covered by the scoreNameMatch cases at the bottom.
 */
const fs = require("fs");
const path = require("path");
const ts = require("typescript");

const root = path.join(__dirname, "..");

function loadTsModule(file, mocks = {}) {
  const source = fs.readFileSync(path.join(root, file), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  });
  const mod = { exports: {} };
  const localRequire = (id) => {
    if (mocks[id]) return mocks[id];
    throw new Error(`Unexpected import ${id} in ${file}`);
  };
  new Function("module", "exports", "require", outputText)(mod, mod.exports, localRequire);
  return mod.exports;
}

const searchIntent = loadTsModule("src/lib/searchIntent.ts");
const searchRank = loadTsModule("src/lib/searchRank.ts", {
  "./searchIntent": searchIntent,
  "@/types": {},
});
const { parseSearchIntent, personNameCandidate } = searchIntent;
const { scoreLocalProfile, scoreNameMatch } = searchRank;
const { isFamousPersonality } = loadTsModule("src/lib/wikiFilter.ts");

let profiles = [];
for (const f of fs.readdirSync(path.join(root, "data/profiles"))) {
  profiles.push(...JSON.parse(fs.readFileSync(path.join(root, "data/profiles", f), "utf8")));
}
const countries = [...new Set(profiles.map((p) => p.country))];
const categories = JSON.parse(
  fs.readFileSync(path.join(root, "data/categories.json"), "utf8")
).map((c) => c.slug);

function localTop(query, n = 3) {
  const intent = parseSearchIntent(query, { countries, categories });
  const seen = new Set();
  return profiles
    .map((p) => ({ name: p.name, slug: p.slug, score: scoreLocalProfile(p, intent) }))
    .filter((s) => s.score >= 0)
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
    .filter((s) => !seen.has(s.slug) && seen.add(s.slug))
    .slice(0, n);
}

let pass = 0;
let fail = 0;
function check(label, ok, detail = "") {
  if (ok) pass++;
  else {
    fail++;
    console.log(`FAIL ${label} ${detail}`);
  }
}
function topIs(query, expected) {
  const top = localTop(query);
  check(
    `"${query}" -> ${expected}`,
    top.length > 0 && top[0].name === expected,
    `got ${top.map((t) => `${t.name}(${t.score})`).join(", ") || "NONE"}`
  );
}
function noLocal(query) {
  const top = localTop(query);
  check(`"${query}" -> no local match`, top.length === 0,
    `got ${top.map((t) => `${t.name}(${t.score})`).join(", ")}`);
}
function intentIs(query, expected) {
  const intent = parseSearchIntent(query, { countries, categories });
  const ok = Object.entries(expected).every(([k, v]) => intent[k] === v);
  check(`intent "${query}"`, ok,
    `got kind=${intent.kind} country=${intent.country} profession=${intent.profession} era=${intent.era} pq=${intent.personQuery}`);
}

// Exact names rank first.
topIs("Cristiano Ronaldo", "Cristiano Ronaldo");
topIs("Lionel Messi", "Lionel Messi");
topIs("Shah Rukh Khan", "Shah Rukh Khan");
topIs("Taylor Swift", "Taylor Swift");
topIs("Albert Einstein", "Albert Einstein");

// One word misspelled / partial / surname or first name only.
topIs("Ronaldoo", "Cristiano Ronaldo");
topIs("Ronalod", "Cristiano Ronaldo");
topIs("Messsi", "Lionel Messi");
topIs("Mesi", "Lionel Messi");
topIs("Einsten", "Albert Einstein");
topIs("Shakespere", "William Shakespeare");
topIs("Obma", "Barack Obama");
topIs("Sharukh", "Shah Rukh Khan");
topIs("Shahruk", "Shah Rukh Khan");
topIs("Messi", "Lionel Messi");
topIs("Einstein", "Albert Einstein");
topIs("Swift", "Taylor Swift");
topIs("Cristiano", "Cristiano Ronaldo");

// Two words: one wrong, both wrong, reversed, joined, split, initial.
topIs("Cristano Ronaldo", "Cristiano Ronaldo");
topIs("Cristiano Ronalod", "Cristiano Ronaldo");
topIs("Cristano Ronalod", "Cristiano Ronaldo");
topIs("Leonal Messi", "Lionel Messi");
topIs("Lionel Mesi", "Lionel Messi");
topIs("Taylor Swfit", "Taylor Swift");
topIs("Tayler Swift", "Taylor Swift");
topIs("Barack Obma", "Barack Obama");
topIs("Shahruk Khan", "Shah Rukh Khan");
topIs("Sharukh Khan", "Shah Rukh Khan");
topIs("Shahrukh Khan", "Shah Rukh Khan");
topIs("Micheal Jackson", "Michael Jackson");
topIs("Mohamed Ali", "Muhammad Ali");
topIs("Ronaldo Cristiano", "Cristiano Ronaldo");
topIs("Messi Lionel", "Lionel Messi");
topIs("cristianoronaldo", "Cristiano Ronaldo");
topIs("shahrukhkhan", "Shah Rukh Khan");
topIs("Di Caprio", "Leonardo DiCaprio");
topIs("C Ronaldo", "Cristiano Ronaldo");
topIs("Shah Khan", "Shah Rukh Khan"); // middle word missing
topIs("King Khan", "Shah Rukh Khan"); // nickname

// Case, diacritics, possessive, punctuation.
topIs("CRISTANO RONALDO", "Cristiano Ronaldo");
topIs("Ronaldo Nazário", "Ronaldo Nazário");
topIs("Ronaldo Nazario", "Ronaldo Nazário");
topIs("Canelo Alvarez", "Canelo Álvarez");
topIs("Ronaldo's", "Ronaldo Nazário");
topIs("Charli D'Amelio", "Charli D'Amelio");
topIs("Damelo", "Charli D'Amelio");

// Gibberish / strangers: no confident local match.
noLocal("zxqwkj");
noLocal("asdfgh");
noLocal("xyzabc qwerty");
noLocal("Serena Williams"); // not in dataset; surname-only must not match
noLocal("SRK"); // must not fuzzy-match Sergio Ramos's "SR4" nickname
noLocal("Mahatma Gandi"); // not in dataset (Wikipedia leg resolves it)
noLocal("Gandi");

// Country / profession / era intent still works, incl. typo'd intent words.
intentIs("Famous People from Mexico", { kind: "country", country: "Mexico", personQuery: null });
intentIs("Famous Actors from Mexico", { kind: "country+profession", country: "Mexico", profession: "actors" });
intentIs("Mexican actor", { kind: "country+profession", country: "Mexico", profession: "actors" });
intentIs("famous actors", { kind: "profession", profession: "actors", personQuery: null });
intentIs("Historical Famous People", { kind: "era", era: "historical", personQuery: null });
intentIs("New Famous People from Mexico", { kind: "country", country: "Mexico", era: "new" });
intentIs("new generation actors", { kind: "profession", profession: "actors", era: "new", personQuery: null });
intentIs("famous acters from Mexico", { kind: "country+profession", country: "Mexico", profession: "actors", personQuery: null });
intentIs("famous people from Mexco", { kind: "country", country: "Mexico", personQuery: null });
intentIs("actors from Mexio", { kind: "country+profession", country: "Mexico", profession: "actors", personQuery: null });
intentIs("histrical famous people", { kind: "era", era: "historical", personQuery: null });
// A bare name typing is never reinterpreted as fuzzy intent.
intentIs("Cristano Ronaldo", { kind: "person", country: null, profession: null, personQuery: "cristano ronaldo" });
intentIs("Taylor Swfit", { kind: "person", country: null, profession: null });

// Name-candidate helper (smartSearch name rescue input).
check("personNameCandidate keeps intent words in names",
  personNameCandidate("famous Michael Jordan") === "michael jordan",
  `got "${personNameCandidate("famous Michael Jordan")}"`);

// Wikipedia title gate (scoreNameMatch >= 60 admits a wiki candidate):
// intended person passes even when absent from the local dataset,
// strangers stay below the gate.
check("wiki gate: Mahatma Gandi ~ Mahatma Gandhi", scoreNameMatch("mahatma gandi", "Mahatma Gandhi") >= 60,
  `got ${scoreNameMatch("mahatma gandi", "Mahatma Gandhi")}`);
check("wiki gate: Gandi ~ Mahatma Gandhi", scoreNameMatch("gandi", "Mahatma Gandhi") >= 60,
  `got ${scoreNameMatch("gandi", "Mahatma Gandhi")}`);
check("wiki gate: Jackie Chn ~ Jackie Chan", scoreNameMatch("jackie chn", "Jackie Chan") >= 60);
check("wiki gate: Serena Williams !~ Robin Williams", scoreNameMatch("serena williams", "Robin Williams") < 60,
  `got ${scoreNameMatch("serena williams", "Robin Williams")}`);
check("wiki gate: gibberish !~ Cristiano Ronaldo", scoreNameMatch("zxqwkj asdfgh", "Cristiano Ronaldo") < 60);
check("exact outranks fuzzy", scoreNameMatch("cristiano ronaldo", "Cristiano Ronaldo") >
  scoreNameMatch("cristano ronaldo", "Cristiano Ronaldo"));

// Wikipedia leg (2026-12-10): joined wiki-only names clear the title
// gate once Wikipedia's did-you-mean suggestion fetches the article;
// exact title outranks a longer name containing the same tokens
// ("Angus Young" over "Angus Scott-Young" — ranking is title-score
// dominant in smartSearch); both-words-wrong wiki-only names pass.
check("wiki gate: michaeljordan ~ Michael Jordan", scoreNameMatch("michaeljordan", "Michael Jordan") >= 60,
  `got ${scoreNameMatch("michaeljordan", "Michael Jordan")}`);
check("wiki gate: mahatmagandhi ~ Mahatma Gandhi", scoreNameMatch("mahatmagandhi", "Mahatma Gandhi") >= 60);
check("wiki gate: Micheal Jordon ~ Michael Jordan", scoreNameMatch("micheal jordon", "Michael Jordan") >= 60);
check("wiki gate: Mahatna Gandi ~ Mahatma Gandhi", scoreNameMatch("mahatna gandi", "Mahatma Gandhi") >= 60);
check("wiki gate: Angus Yong ~ Angus Young", scoreNameMatch("angus yong", "Angus Young") >= 60);
check("exact title outranks token-subset title",
  scoreNameMatch("angus young", "Angus Young") >
    scoreNameMatch("angus young", "Angus Scott-Young"));
// Excerpt-only gate threshold (>= 75, token > 3 letters): a close
// stage-name typo passes, a near-surname of a relative does not.
check("excerpt fuzzy: tesfay ~ tesfaye >= 75", scoreNameMatch("tesfay", "tesfaye") >= 75,
  `got ${scoreNameMatch("tesfay", "tesfaye")}`);
check("excerpt fuzzy: gandi ~ gandhi < 75", scoreNameMatch("gandi", "gandhi") < 75,
  `got ${scoreNameMatch("gandi", "gandhi")}`);
// Topic/event articles about a person are not personalities.
check("filter rejects XYZ Affair", !isFamousPersonality({
  title: "XYZ Affair", description: "Diplomatic incident", excerpt: "The XYZ Affair (1797–1798) was..." }));
check("filter rejects Public image of Taylor Swift", !isFamousPersonality({
  title: "Public image of Taylor Swift", description: "American singer", excerpt: "Taylor Swift is..." }));
check("filter rejects Messi statue", !isFamousPersonality({
  title: "Cutral Có Messi Statue", description: "Statue in Argentina", excerpt: "born 1987" }));
check("filter accepts Mahatma Gandhi", isFamousPersonality({
  title: "Mahatma Gandhi", description: "Indian independence activist (1869–1948)", excerpt: "" }));
check("filter accepts Michael Jordan", isFamousPersonality({
  title: "Michael Jordan", description: "American basketball player (born 1963)", excerpt: "" }));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
