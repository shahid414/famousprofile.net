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
topIs("Gandi", "Antoni Gaudí"); // one-letter typo of Gaudí, added 16 Dec 2026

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

// ---- German broad search (2026-12-10) ----
// German phrases used to parse as a person name and send the raw
// German text to English Wikipedia. A German query must now derive
// the SAME intent, Wikipedia queries and local ranking as its
// English equivalent.
function intentEq(german, english) {
  const g = parseSearchIntent(german, { countries, categories });
  const e = parseSearchIntent(english, { countries, categories });
  const sameIntent =
    g.kind === e.kind && g.country === e.country &&
    g.profession === e.profession && g.era === e.era &&
    g.personQuery === e.personQuery &&
    JSON.stringify(g.wikiQueries) === JSON.stringify(e.wikiQueries);
  check(`de intent "${german}" = "${english}"`, sameIntent,
    `got kind=${g.kind} country=${g.country} profession=${g.profession} era=${g.era} pq=${g.personQuery} wiki=${JSON.stringify(g.wikiQueries)}`);
  const gTop = localTop(german, 100).map((t) => `${t.name}(${t.score})`).join(",");
  const eTop = localTop(english, 100).map((t) => `${t.name}(${t.score})`).join(",");
  check(`de local "${german}" = "${english}"`, gTop === eTop,
    `got ${gTop || "NONE"} want ${eTop || "NONE"}`);
}
// The 10 reported failing queries.
intentEq("berühmte Menschen aus Deutschland", "Famous people from Germany");
intentEq("beruhmte menschen aus deutschland", "Famous people from Germany");
intentEq("berühmte deutsche Schauspieler", "Famous German actors");
intentEq("bekannte Persönlichkeiten aus Berlin", "Famous people from Germany");
intentEq("berühmte Fußballer aus Deutschland", "Famous footballers from Germany");
intentEq("deutsche Sänger", "German singers");
intentEq("wer ist der berühmteste Mensch aus Deutschland", "Famous people from Germany");
intentEq("berühmte Menshen aus Deutschand", "Famous people from Germany");
intentEq("berühmte Menschen aus Österreich", "Famous people from Austria");
intentEq("berühmte Schauspieler aus Mexiko", "Famous actors from Mexico");
// No-umlaut / ASCII-expanded (ae/oe/ue) spellings.
intentEq("beruehmte Menschen aus Deutschland", "Famous people from Germany");
intentEq("berühmte Menschen aus Oesterreich", "Famous people from Austria");
intentEq("beruhmte Menschen aus Osterreich", "Famous people from Austria");
intentEq("österreichische Schauspieler", "Austrian actors");
intentEq("oesterreichische Schauspielerinnen", "Austrian actors");
intentEq("deutsche Saenger", "German singers");
intentEq("deutsche Sanger", "German singers");
intentEq("mexikanische Schauspieler", "Mexican actors");
// Other German country names / demonyms already supported in English.
intentEq("berühmte Menschen aus Frankreich", "Famous people from France");
intentEq("französische Schauspieler", "French actors");
intentEq("spanische Sänger", "Spanish singers");
intentEq("italienische Fußballer", "Italian footballers");
intentEq("britische Schauspieler", "British actors");
intentEq("amerikanische Schauspieler", "American actors");
intentEq("berühmte Menschen aus Amerika", "Famous people from United States");
intentEq("pakistanische Cricketspieler", "Pakistani cricketers");
intentEq("indische Schauspieler", "Indian actors");
intentEq("berühmte Menschen aus Wien", "Famous people from Austria");
intentEq("berühmte Menschen aus München", "Famous people from Germany");
// German professions: feminine, plural, every existing category.
intentEq("deutsche Schauspielerin", "German actors");
intentEq("deutsche Sängerin", "German singers");
intentEq("deutsche Fußballerin", "German footballers");
intentEq("deutsche Wissenschaftlerin", "German scientists");
intentEq("deutsche Politiker", "German politicians");
intentEq("deutsche Schriftsteller", "German writers");
intentEq("deutsche Regisseure", "German directors");
intentEq("deutsche Komiker", "German comedians");
// ("German business leaders" itself mis-parses as politicians via
// "leaders" — pre-existing English quirk, out of scope here.)
intentEq("deutsche Unternehmer", "German businessman");
intentEq("deutsche Moderatoren", "German tv hosts");
intentEq("deutsche Boxer", "German boxers");
intentEq("deutsche Ringer", "German wrestlers");
intentEq("deutsche Sportler", "German athletes");
intentEq("deutsche Ärzte", "German doctors");
intentEq("deutsche Anwälte", "German lawyers");
intentEq("deutsche Journalisten", "German journalists");
intentEq("deutsche Erfinder", "German inventors");
intentEq("deutsche Architekten", "German architects");
intentEq("deutsche Ökonomen", "German economists");
intentEq("deutsche Gründer", "German founders");
intentEq("deutsche YouTuber", "German youtubers");
intentEq("deutsche Influencer", "German influencers");
intentEq("deutsche Models", "German models");
// German typo variants (broad context present).
intentEq("berühmte Schauspiler aus Deutschland", "Famous German actors");
intentEq("berühmte Fussbaler aus Deutschland", "Famous footballers from Germany");
intentEq("berühmte Menschen aus Deustchland", "Famous people from Germany");
intentEq("bekannte Personlichketen aus Berlin", "Famous people from Germany");
// German era words.
intentEq("historische berühmte Menschen aus Deutschland", "Historical famous people from Germany");
intentEq("neue berühmte Menschen aus Deutschland", "New famous people from Germany");
// Deterministic local counts/tops for the headline German queries.
check("de local count Germany = 13", localTop("berühmte Menschen aus Deutschland", 100).length === 13,
  `got ${localTop("berühmte Menschen aus Deutschland", 100).length}`);
topIs("berühmte Menschen aus Deutschland", "Albert Einstein");
topIs("berühmte Menschen aus Österreich", "Arnold Schwarzenegger");
topIs("berühmte Schauspieler aus Mexiko", "Gael García Bernal");
topIs("berühmte Fußballer aus Deutschland", "Franz Beckenbauer");
// ß normalizes to ss instead of splitting the word.
check("personNameCandidate Fußballer -> fussballer",
  personNameCandidate("Fußballer") === "fussballer",
  `got "${personNameCandidate("Fußballer")}"`);
// Regressions: bare names (incl. German ones) stay person searches.
topIs("Albert Einstein", "Albert Einstein");
topIs("Einsten", "Albert Einstein");
intentIs("Angela Merkel", { kind: "person", country: null, profession: null, personQuery: "angela merkel" });
intentIs("Merkl", { kind: "person", country: null, profession: null, personQuery: "merkl" });
intentIs("Thomas Mann", { kind: "person", country: null, profession: null, personQuery: "thomas mann" });
intentIs("Alexander von Humboldt", { kind: "person", country: null, profession: null });
intentIs("Famous People from Mexico", { kind: "country", country: "Mexico", personQuery: null });
intentIs("famous acters from Mexico", { kind: "country+profession", country: "Mexico", profession: "actors", personQuery: null });
noLocal("zxqwkj");
intentIs("zxqwkj", { kind: "person", country: null, profession: null });

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
