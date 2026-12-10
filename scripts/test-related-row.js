/**
 * Same-country bottom related-row tests (local, offline).
 *
 * Run: node scripts/test-related-row.js
 *
 * Transpiles src/lib/relatedRow.ts in-memory (typescript is already a
 * devDependency), loads the real dataset in getAllProfiles() order
 * (data/profiles/*.json in readdir order), and simulates the exact
 * page logic for every local profile: right rail (same category +
 * same country) and bottom row (explicit same-country -> same
 * category+country -> same country other categories -> stop).
 * Asserts every bottom-row/rail card is same-country, with no
 * self/duplicates, and prints the row-size distribution + samples.
 */
const fs = require("fs");
const path = require("path");
const ts = require("typescript");

const root = path.join(__dirname, "..");

function loadTsModule(file) {
  const source = fs.readFileSync(path.join(root, file), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  });
  const mod = { exports: {} };
  new Function("module", "exports", "require", outputText)(mod, mod.exports, () => {
    throw new Error(`Unexpected import in ${file}`);
  });
  return mod.exports;
}

const {
  normalizeCountry,
  sameCountry,
  selectSameCountryRow,
  selectCategoryRail,
  inferWikiCategoryCountry,
} = loadTsModule("src/lib/relatedRow.ts");

let pass = 0;
let fail = 0;
function check(name, ok) {
  if (ok) pass++;
  else {
    fail++;
    console.error("FAIL:", name);
  }
}

// Dataset in getAllProfiles() order.
const profilesDir = path.join(root, "data", "profiles");
const pool = [];
for (const file of fs.readdirSync(profilesDir).filter((f) => f.endsWith(".json"))) {
  pool.push(...JSON.parse(fs.readFileSync(path.join(profilesDir, file), "utf8")));
}
const bySlug = new Map();
for (const p of pool) if (!bySlug.has(p.slug)) bySlug.set(p.slug, p);
const unique = [...bySlug.values()];

// Featured slugs exactly as getFeaturedProfiles() defines them.
const dataTs = fs.readFileSync(path.join(root, "src/lib/data.ts"), "utf8");
const featuredBlock = dataTs.match(/const featuredSlugs = \[([\s\S]*?)\];/)[1];
const featured = [...featuredBlock.matchAll(/"([^"]+)"/g)]
  .map((m) => bySlug.get(m[1]))
  .filter(Boolean)
  .slice(0, 8);

function rowFor(profile) {
  const explicit = (profile.related || [])
    .map((slug) => bySlug.get(slug))
    .filter(Boolean);
  const rail = selectCategoryRail({
    category: profile.category,
    country: profile.country,
    pool,
    hardExclude: new Set([profile.slug, ...explicit.map((p) => p.slug)]),
  });
  const row = selectSameCountryRow({
    explicit,
    category: profile.category,
    country: profile.country,
    pool,
    featured,
    hardExclude: new Set([profile.slug]),
    softExclude: new Set(rail.map((p) => p.slug)),
  });
  return { explicit, rail, row };
}

// Country-count audit (canonical countries, unique profiles).
const countryCounts = new Map();
for (const p of unique) {
  const c = normalizeCountry(p.country);
  countryCounts.set(c, (countryCounts.get(c) || 0) + 1);
}
console.log(
  `dataset: ${pool.length} entries, ${unique.length} unique slugs, ${countryCounts.size} canonical countries`
);
console.log(
  "country counts:",
  [...countryCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([c, n]) => `${c}=${n}`)
    .join(", ")
);

// Simulate every local profile.
const dist = new Map();
let canFill8 = 0;
for (const profile of unique) {
  const { rail, row } = rowFor(profile);
  dist.set(row.length, (dist.get(row.length) || 0) + 1);
  if (row.length === 8) canFill8++;
  check(
    `${profile.slug}: bottom row all same country (${profile.country})`,
    row.every((p) => sameCountry(p.country, profile.country))
  );
  check(
    `${profile.slug}: bottom row no self/dup`,
    !row.some((p) => p.slug === profile.slug) &&
      new Set(row.map((p) => p.slug)).size === row.length
  );
  const available = (countryCounts.get(normalizeCountry(profile.country)) || 0) - 1;
  check(
    `${profile.slug}: bottom row size = min(8, same-country available ${available})`,
    row.length === Math.min(8, available)
  );
  check(
    `${profile.slug}: rail same category+country, no self`,
    rail.every(
      (p) =>
        p.category === profile.category &&
        sameCountry(p.country, profile.country) &&
        p.slug !== profile.slug
    ) && rail.length <= 3
  );
}
console.log(
  "bottom-row size distribution:",
  [...dist.entries()].sort((a, b) => a[0] - b[0]).map(([n, c]) => `${n} cards: ${c} profiles`).join(", ")
);
console.log(`profiles filling full 8: ${canFill8}/${unique.length}`);

// Alias / distinct-country mapping.
check("USA alias", normalizeCountry("USA") === "United States");
check("America alias", normalizeCountry("America") === "United States");
check("UK alias", normalizeCountry("UK") === "United Kingdom");
check("Scotland, United Kingdom -> United Kingdom", normalizeCountry("Scotland, United Kingdom") === "United Kingdom");
check("England != United Kingdom", !sameCountry("England", "United Kingdom"));
check("Ireland != United Kingdom", !sameCountry("Ireland", "United Kingdom"));
check("Hong Kong != China", !sameCountry("Hong Kong", "China"));
check("Ancient Greece != Greece", !sameCountry("Ancient Greece", "Greece"));
check("Austrian Empire != Austria", !sameCountry("Austrian Empire", "Austria"));
check("no country -> no row", selectSameCountryRow({ pool, hardExclude: new Set() }).length === 0);

// Samples.
function sample(slug) {
  const profile = bySlug.get(slug);
  const { rail, row } = rowFor(profile);
  console.log(
    `\n${profile.name} (${profile.country}, ${profile.category}) rail=[${rail.map((p) => p.name).join(", ")}]`
  );
  console.log(
    `  bottom (${row.length}): ${row.map((p) => `${p.name} [${p.country}]`).join(", ") || "(none)"}`
  );
  return row;
}
check("Shah Rukh Khan bottom = 8 India", sample("shah-rukh-khan").length === 8);
check("Leonardo DiCaprio bottom = 8 United States", sample("leonardo-dicaprio").length === 8);
check("Imran Khan bottom = 8 Pakistan", sample("imran-khan").length === 8);
check("Jackie Chan bottom = 3 Hong Kong (thin)", sample("jackie-chan").length === 3);
check("David Beckham bottom = 5 England (thin, no UK fill)", sample("david-beckham").length === 5);
check("James Clerk Maxwell bottom = 8 United Kingdom", sample("james-clerk-maxwell").length === 8);
const singleton = unique.find((p) => countryCounts.get(normalizeCountry(p.country)) === 1);
check(`singleton ${singleton.slug} bottom = 0`, sample(singleton.slug).length === 0);

// Wikipedia-backed inference + row.
const willSmith = inferWikiCategoryCountry({
  description: "American actor and rapper",
  extract: "Will Smith is an American actor and rapper. He has received various accolades.",
});
check("Will Smith inferred United States/actors", willSmith.country === "United States" && willSmith.category === "actors");
const willRow = selectSameCountryRow({
  category: willSmith.category,
  country: willSmith.country,
  pool,
  featured,
  hardExclude: new Set(["will-smith"]),
});
console.log(`\nWill Smith (wiki, ${willSmith.country}) bottom (${willRow.length}): ${willRow.map((p) => `${p.name} [${p.country}]`).join(", ")}`);
check("Will Smith bottom = 8 United States", willRow.length === 8 && willRow.every((p) => p.country === "United States"));

check(
  "dual demonym ambiguous -> unverified",
  inferWikiCategoryCountry({ description: "British-American actor", extract: "" }).country === undefined
);
check(
  "no demonym -> unverified (no guessed row)",
  inferWikiCategoryCountry({ description: "Actor and film producer", extract: "He is an actor known for many films." }).country === undefined
);
check(
  "English -> England",
  inferWikiCategoryCountry({ description: "English footballer", extract: "" }).country === "England"
);
check(
  "Scottish -> United Kingdom",
  inferWikiCategoryCountry({ description: "Scottish actor", extract: "" }).country === "United Kingdom"
);
check(
  "Welsh -> United Kingdom",
  inferWikiCategoryCountry({ description: "Welsh singer", extract: "" }).country === "United Kingdom"
);
check(
  "Northern Irish -> United Kingdom (not Ireland)",
  inferWikiCategoryCountry({ description: "Northern Irish actor", extract: "" }).country === "United Kingdom"
);
check(
  "Irish -> Ireland",
  inferWikiCategoryCountry({ description: "Irish actor", extract: "" }).country === "Ireland"
);
check(
  "Hong Kong distinct from Chinese",
  inferWikiCategoryCountry({ description: "Hong Kong actor", extract: "" }).country === "Hong Kong" &&
    inferWikiCategoryCountry({ description: "Chinese actor", extract: "" }).country === "China"
);
check(
  "Latin American is not United States",
  inferWikiCategoryCountry({ description: "Latin American singer", extract: "" }).country === undefined
);
check(
  "extract first-sentence fallback",
  inferWikiCategoryCountry({
    description: "Actor",
    extract: "Jane Doe is a Pakistani actress. She later worked in American films.",
  }).country === "Pakistan"
);

// Representative Wikipedia-backed profiles (real Wikipedia
// description/lead shapes): country inference + same-country row.
function wikiSample(name, description, extract, expectedCountry, expectedCount) {
  const inferred = inferWikiCategoryCountry({ description, extract });
  const row = selectSameCountryRow({
    category: inferred.category,
    country: inferred.country,
    pool,
    featured,
    hardExclude: new Set([name.toLowerCase().replace(/\s+/g, "-")]),
  });
  console.log(
    `\n${name} (wiki, inferred ${inferred.country}/${inferred.category}) bottom (${row.length}): ${row.map((p) => `${p.name} [${p.country}]`).join(", ") || "(none)"}`
  );
  check(
    `${name} wiki country=${expectedCountry}, row=${expectedCount} all same country`,
    inferred.country === expectedCountry &&
      row.length === expectedCount &&
      row.every((p) => sameCountry(p.country, expectedCountry))
  );
}
wikiSample("Mahatma Gandhi", "Indian independence activist (1869\u20131948)", "Mohandas Karamchand Gandhi was an Indian lawyer and anti-colonial nationalist.", "India", 8);
wikiSample("Angela Merkel", "Chancellor of Germany from 2005 to 2021", "Angela Dorothea Merkel is a German stateswoman and retired politician who served as Chancellor of Germany from 2005 to 2021.", "Germany", 8);
wikiSample("Michael Jordan", "American basketball player and businessman (born 1963)", "Michael Jeffrey Jordan is an American businessman and former professional basketball player.", "United States", 8);
wikiSample("Serena Williams", "American tennis player (born 1981)", "Serena Jameka Williams is an American former professional tennis player.", "United States", 8);
wikiSample("Benazir Bhutto", "Prime Minister of Pakistan (1988\u20131990; 1993\u20131996)", "Benazir Bhutto was a Pakistani stateswoman who twice served as prime minister of Pakistan.", "Pakistan", 8);
wikiSample("Emmanuel Macron", "President of France since 2017", "Emmanuel Jean-Michel Frederic Macron is a French politician who has been serving as the president of France since 2017.", "France", 6);
wikiSample("Winston Churchill", "British statesman and writer (1874\u20131965)", "Sir Winston Leonard Spencer Churchill was a British statesman and writer.", "United Kingdom", 8);
check(
  "office-of-country fallback without demonym",
  inferWikiCategoryCountry({ description: "Chancellor of Germany from 2005 to 2021", extract: "She served as Chancellor of Germany from 2005 to 2021." }).country === "Germany"
);
check(
  "descent demonym does not create dual nationality",
  inferWikiCategoryCountry({ description: "American actor of Indian descent", extract: "" }).country === "United States"
);
check(
  "born-place demonym does not create dual nationality",
  inferWikiCategoryCountry({ description: "German-born American actor", extract: "" }).country === "United States"
);
check(
  "lone born-place demonym is unverified",
  inferWikiCategoryCountry({ description: "German-born actor", extract: "" }).country === undefined
);

console.log(`\nrelated-row checks: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
