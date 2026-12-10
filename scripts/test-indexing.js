const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const SITE = "https://famousprofile-net.vercel.app";
let pass = 0;
let fail = 0;
function check(name, ok) {
  if (ok) pass++;
  else {
    fail++;
    console.error("FAIL:", name);
  }
}
function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

// Canonical / OG / schema URLs must use the live serving domain.
const canonicalFiles = [
  "src/app/layout.tsx",
  "src/app/page.tsx",
  "src/app/about/page.tsx",
  "src/app/contact/page.tsx",
  "src/app/countries/page.tsx",
  "src/app/disclaimer/page.tsx",
  "src/app/privacy-policy/page.tsx",
  "src/app/attribution-policy/page.tsx",
  "src/app/editorial-policy/page.tsx",
  "src/app/category/[slug]/page.tsx",
  "src/app/countries/[country]/page.tsx",
  "src/app/people/page.tsx",
  "src/app/people/[slug]/page.tsx",
  "src/components/Breadcrumbs.tsx",
];
for (const f of canonicalFiles) {
  const s = read(f)
    .split("\n")
    .filter((line) => !line.includes("ProfileBookApp/1.0"))
    .join("\n");
  check(`${f}: no profilebook.org URL`, !s.includes("https://profilebook.org"));
  check(`${f}: live-domain URL present`, s.includes(SITE) || s.includes("SITE_URL"));
}
check("site.ts exports live SITE_URL", read("src/lib/site.ts").includes(SITE));

// Search-result pages stay noindex; indexable templates do not.
check("search page noindex", /index:\s*false/.test(read("src/app/search/page.tsx")));
check("wiki-search page noindex", /index:\s*false/.test(read("src/app/wiki-search/page.tsx")));
check(
  "profile template indexable",
  /index:\s*true/.test(read("src/app/people/[slug]/page.tsx"))
);
check("layout indexable", /index:\s*true/.test(read("src/app/layout.tsx")));

// Robots: crawlable content, blocked search/api, live sitemap.
const robots = read("src/app/robots.ts");
check("robots allows people", robots.includes('"/people/*"'));
check("robots disallows search", robots.includes('"/search"'));
check("robots disallows api", robots.includes('"/api/*"'));
check("robots uses SITE_URL", robots.includes("SITE_URL"));

// Sitemap route: no fake ever-changing lastmod, deduped profiles.
const sitemapTs = read("src/app/sitemap.ts");
check("sitemap.ts no lastModified", !sitemapTs.includes("lastModified"));
check("sitemap.ts not force-dynamic", !sitemapTs.includes("force-dynamic"));
check("sitemap.ts dedupes by slug", sitemapTs.includes("new Map"));

// Generated public sitemap: unique live-domain URLs, no lastmod.
const xml = read("public/sitemap.xml");
const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
check("sitemap has URLs", locs.length > 300);
check("sitemap URLs unique", new Set(locs).size === locs.length);
check("sitemap URLs live domain", locs.every((u) => u.startsWith(SITE)));
check("sitemap no lastmod", !xml.includes("<lastmod>"));
check("sitemap no search/api URLs", locs.every((u) => !u.includes("/search") && !u.includes("/api/")));
check("sitemap includes homepage", locs.includes(SITE));
check("sitemap includes people index", locs.includes(`${SITE}/people`));

console.log(`indexing checks: ${pass} passed, ${fail} failed (${locs.length} sitemap URLs)`);
process.exit(fail ? 1 : 0);
