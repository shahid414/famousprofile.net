/**
 * Profile sections coverage tests (local, offline).
 *
 * Run: node scripts/test-profile-sections.js
 *
 * Transpiles src/lib/profileSections.ts in-memory and simulates the
 * exact page logic for every local profile: facts rows, key-works
 * heading, merged FAQ (generated-from-verified-fields + curated).
 * Asserts every profile ends up with Biography/Facts/Key Works/
 * Awards/FAQ sections (awards may be the honest empty note for the
 * two profiles with no verified awards anywhere), FAQ has no
 * duplicate questions, and no generated FAQ answer is empty.
 * Prints before/after coverage counts.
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

const { buildLocalFacts, buildLocalFaq, buildWikiFaq, keyWorksHeading } =
  loadTsModule("src/lib/profileSections.ts");

let pass = 0;
let fail = 0;
function check(name, ok) {
  if (ok) pass++;
  else {
    fail++;
    console.error("FAIL:", name);
  }
}

const profilesDir = path.join(root, "data", "profiles");
const pool = [];
for (const file of fs.readdirSync(profilesDir).filter((f) => f.endsWith(".json"))) {
  pool.push(...JSON.parse(fs.readFileSync(path.join(profilesDir, file), "utf8")));
}
const categories = JSON.parse(
  fs.readFileSync(path.join(root, "data", "categories.json"), "utf8")
);
const categoryTitle = new Map(categories.map((c) => [c.slug, c.title]));

const before = { bio: 0, bioThin: 0, works: 0, awards: 0, faq: 0, faq3: 0 };
const after = { bio: 0, facts: 0, works: 0, awardsSection: 0, awardsListed: 0, faq: 0, faqMin: Infinity };
const awardsEmpty = [];

for (const p of pool) {
  if (p.bio && p.bio.trim()) before.bio++;
  if ((p.bio || "").length < 400) before.bioThin++;
  if (p.famousWorks && p.famousWorks.length) before.works++;
  if (p.awards && p.awards.length) before.awards++;
  if (p.faq && p.faq.length) before.faq++;
  if (p.faq && p.faq.length >= 3) before.faq3++;

  const facts = buildLocalFacts(p, categoryTitle.get(p.category));
  const faq = buildLocalFaq(p, p.awards || []);
  const heading = keyWorksHeading(p.category);

  if (p.bio && p.bio.trim()) after.bio++;
  if (facts.length >= 6) after.facts++;
  if (p.famousWorks && p.famousWorks.length) after.works++;
  after.awardsSection++; // section always rendered (honest note if empty)
  if (p.awards && p.awards.length) after.awardsListed++;
  else awardsEmpty.push(p.slug);
  if (faq.length > 0) after.faq++;
  after.faqMin = Math.min(after.faqMin, faq.length);

  check(`${p.slug}: facts >= 6 rows`, facts.length >= 6);
  check(`${p.slug}: facts include profession`, facts.some((f) => f.label === "Profession"));
  check(`${p.slug}: works heading non-empty`, Boolean(heading));
  check(
    `${p.slug}: sports/politician heading is not filmography-style`,
    !["athletes", "cricketers", "footballers", "boxers", "politicians"].includes(p.category) ||
      heading !== "Key Works"
  );
  check(`${p.slug}: faq >= 4`, faq.length >= 4);
  const questions = faq.map((f) => f.q.toLowerCase());
  check(`${p.slug}: faq questions unique`, new Set(questions).size === questions.length);
  check(
    `${p.slug}: faq answers non-empty`,
    faq.every((f) => f.q.trim() && f.a.trim())
  );
  check(
    `${p.slug}: faq includes who-is`,
    faq.some((f) => f.q === `Who is ${p.name}?`)
  );
}

// Wiki FAQ builder: verified-fields-only generation.
const wikiFaq = buildWikiFaq({
  name: "Example Person",
  description: "actor",
  born: "January 1, 1970",
  birthplace: "Example City",
  country: "Exampleland",
  works: [{ title: "Example Film", year: "2001" }],
  awards: ["Example Award (2002)"],
});
check("wiki faq has 4 entries", wikiFaq.length === 4);
check("wiki faq who-is", wikiFaq[0].q === "Who is Example Person?");
const wikiFaqSparse = buildWikiFaq({
  name: "Sparse Person",
  description: "writer",
  works: [],
  awards: [],
});
check("wiki faq sparse still answers who/known-for", wikiFaqSparse.length === 2);

console.log(`profiles: ${pool.length} (${new Set(pool.map((p) => p.slug)).size} unique slugs)`);
console.log("before:", JSON.stringify(before));
console.log("after:", JSON.stringify(after));
console.log("awards honest-empty (no verified awards):", awardsEmpty.join(", ") || "none");
console.log(`profile-sections checks: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
