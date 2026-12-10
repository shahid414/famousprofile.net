import type { Profile } from "@/types";

/**
 * Bottom related-profiles row + right-rail selection.
 *
 * Rule (user instruction): the bottom line on a profile shows only
 * personalities from the SAME country as that profile. A profile from
 * one country must never have another country's profiles in its bottom
 * row, even to fill the line. Thin countries therefore show a shorter
 * row of same-country profiles instead of other-country fill.
 *
 * Selection order for the bottom row (target 8):
 *   1. explicit related profiles, but only if same country
 *   2. same category + same country (dataset order)
 *   3. same country, other categories (featured first, then dataset order)
 *   4. stop — never other-country fill
 * Self/duplicates are never shown. Right-rail profiles are skipped
 * unless needed to reach the target (or to show every same-country
 * profile a thin country has).
 */

export const RELATED_ROW_TARGET = 8;

/**
 * Country alias normalization. Only true aliases of the same country
 * are merged; distinct countries are never merged:
 *   - USA / United States of America / America -> United States
 *   - UK / Great Britain / "Scotland, United Kingdom" -> United Kingdom
 *     (the dataset's one Scottish profile is labelled with the United
 *     Kingdom, so its canonical country is the United Kingdom)
 *   - England stays England (the dataset labels English profiles
 *     "England", separately from "United Kingdom", so England profiles
 *     are not shown United Kingdom / Scotland / Wales profiles)
 *   - Ireland stays Ireland (not merged into the United Kingdom)
 *   - Hong Kong stays Hong Kong (not merged into China)
 *   - Ancient Greece != Greece, Austrian Empire != Austria
 */
const COUNTRY_ALIASES: Record<string, string> = {
  usa: "United States",
  "u.s.a.": "United States",
  "united states of america": "United States",
  america: "United States",
  uk: "United Kingdom",
  "u.k.": "United Kingdom",
  "great britain": "United Kingdom",
  "united kingdom of great britain and northern ireland": "United Kingdom",
  "scotland, united kingdom": "United Kingdom",
};

export function normalizeCountry(
  country?: string | null
): string | undefined {
  if (!country) return undefined;
  const trimmed = country.trim();
  if (!trimmed) return undefined;
  return COUNTRY_ALIASES[trimmed.toLowerCase()] || trimmed;
}

export function sameCountry(a?: string | null, b?: string | null): boolean {
  const na = normalizeCountry(a);
  const nb = normalizeCountry(b);
  return Boolean(na && nb && na === nb);
}

function dedupeBySlug(profiles: Profile[]): Profile[] {
  const seen = new Set<string>();
  const out: Profile[] = [];
  for (const profile of profiles) {
    if (seen.has(profile.slug)) continue;
    seen.add(profile.slug);
    out.push(profile);
  }
  return out;
}

export function selectSameCountryRow({
  explicit = [],
  category,
  country,
  pool,
  featured = [],
  hardExclude,
  softExclude,
  target = RELATED_ROW_TARGET,
}: {
  explicit?: Profile[];
  category?: string;
  country?: string;
  pool: Profile[];
  featured?: Profile[];
  hardExclude: Set<string>;
  softExclude?: Set<string>;
  target?: number;
}): Profile[] {
  const canonical = normalizeCountry(country);
  // No verified country -> no row. Never guess another country's row.
  if (!canonical) return [];

  const selected: Profile[] = [];
  const seen = new Set<string>();

  const add = (profile: Profile | undefined, allowSoftExcluded: boolean) => {
    if (!profile || selected.length >= target) return;
    if (seen.has(profile.slug) || hardExclude.has(profile.slug)) return;
    if (!allowSoftExcluded && softExclude?.has(profile.slug)) return;
    // Hard same-country gate for every tier, explicit related included.
    if (!sameCountry(profile.country, canonical)) return;
    seen.add(profile.slug);
    selected.push(profile);
  };

  const dedupedPool = dedupeBySlug(pool);
  const sameCountryPool = dedupedPool.filter((p) =>
    sameCountry(p.country, canonical)
  );

  const fill = (allowSoftExcluded: boolean) => {
    // 1. Explicit related, same country only.
    explicit.forEach((profile) => add(profile, allowSoftExcluded));
    // 2. Same category + same country, dataset order.
    if (category) {
      sameCountryPool
        .filter((p) => p.category === category)
        .forEach((profile) => add(profile, allowSoftExcluded));
    }
    // 3. Same country, other categories: featured first, then dataset.
    featured
      .filter((p) => p.category !== category)
      .forEach((profile) => add(profile, allowSoftExcluded));
    sameCountryPool
      .filter((p) => p.category !== category)
      .forEach((profile) => add(profile, allowSoftExcluded));
    // 4. Stop. No other-country fill, ever.
  };

  fill(false);
  if (selected.length < target) fill(true);
  return selected;
}

/**
 * Right rail ("More in <Category>"): same category AND same country
 * only, so the rail never contradicts the bottom-row rule. Thin
 * countries simply show fewer rail cards (or none).
 */
export function selectCategoryRail({
  category,
  country,
  pool,
  hardExclude,
  limit = 3,
}: {
  category: string;
  country?: string;
  pool: Profile[];
  hardExclude: Set<string>;
  limit?: number;
}): Profile[] {
  const canonical = normalizeCountry(country);
  if (!canonical) return [];
  return dedupeBySlug(pool)
    .filter(
      (p) =>
        p.category === category &&
        sameCountry(p.country, canonical) &&
        !hardExclude.has(p.slug)
    )
    .slice(0, limit);
}

/* Wikipedia-backed profiles have no local category/country fields, so
   infer them (for related-row selection only; nothing is displayed)
   from the Wikipedia description, falling back to the first sentence
   of the extract. Country inference is deliberately strict: exactly
   one distinct country demonym must be present. Dual/ambiguous
   demonyms ("British-American actor") or no demonym at all mean the
   country is unverified and the bottom row is omitted rather than
   guessed. Demonym mapping follows the dataset's country labels:
   English -> England (a dataset country), while Scottish / Welsh /
   Northern Irish -> United Kingdom (no Scotland/Wales/Northern
   Ireland country label exists in the dataset) and Irish -> Ireland. */
const WIKI_CATEGORY_KEYWORDS: [RegExp, string][] = [
  [/\b(actor|actress)\b/i, "actors"],
  [/\b(singer|rapper|musician|songwriter|vocalist)\b/i, "singers"],
  [/\bcricketer\b/i, "cricketers"],
  [/\b(footballer|soccer player)\b/i, "footballers"],
  [/\bboxer\b/i, "boxers"],
  [/\bwrestler\b/i, "wrestlers"],
  [
    /\b(tennis player|basketball player|sprinter|swimmer|athlete|gymnast|golfer|mixed martial artist)\b/i,
    "athletes",
  ],
  [/\bfilm director\b/i, "directors"],
  [/\b(physician|surgeon|doctor)\b/i, "doctors"],
  [
    /\b(physicist|chemist|biologist|astronomer|scientist|mathematician)\b/i,
    "scientists",
  ],
  [/\b(inventor|engineer)\b/i, "inventors"],
  [/\b(author|novelist|poet|writer|playwright)\b/i, "writers"],
  [
    /\b(politician|president|prime minister|chancellor|statesman|stateswoman|activist|monarch|king|queen)\b/i,
    "politicians",
  ],
  [
    /\b(businessman|businesswoman|entrepreneur|investor|ceo|founder)\b/i,
    "business-leaders",
  ],
  [/\bmodel\b/i, "models"],
  [/\bcomedian\b/i, "comedians"],
  [/\b(journalist|broadcaster|news anchor)\b/i, "journalists"],
  [/\b(lawyer|attorney)\b/i, "lawyers"],
  [/\barchitect\b/i, "architects"],
  [/\beconomist\b/i, "economists"],
  [/\byoutuber\b/i, "youtubers"],
  [/\b(television host|tv host|talk show host|presenter)\b/i, "tv-hosts"],
];

const WIKI_COUNTRY_ADJECTIVES: [RegExp, string][] = [
  // "Latin American" / "South American" are regions, not the USA.
  [/(?<!latin )(?<!south )\bamerican\b/i, "United States"],
  [/\bbritish\b/i, "United Kingdom"],
  [/\bnorthern irish\b/i, "United Kingdom"],
  [/\bscottish\b/i, "United Kingdom"],
  [/\bwelsh\b/i, "United Kingdom"],
  [/\benglish\b/i, "England"],
  [/\birish\b/i, "Ireland"],
  [/\bindian\b/i, "India"],
  [/\bpakistani\b/i, "Pakistan"],
  [/\baustralian\b/i, "Australia"],
  [/\bitalian\b/i, "Italy"],
  [/\bgerman\b/i, "Germany"],
  [/\bspanish\b/i, "Spain"],
  [/\bcanadian\b/i, "Canada"],
  [/\bsouth african\b/i, "South Africa"],
  [/\buruguayan\b/i, "Uruguay"],
  [/\bfrench\b/i, "France"],
  [/\bbrazilian\b/i, "Brazil"],
  [/\b(argentine|argentinian)\b/i, "Argentina"],
  [/\bhong kong\b/i, "Hong Kong"],
  [/\bdanish\b/i, "Denmark"],
  [/\bmexican\b/i, "Mexico"],
  [/\baustrian\b/i, "Austria"],
  [/\bgreek\b/i, "Greece"],
  [/\bhungarian\b/i, "Hungary"],
  [/\bswedish\b/i, "Sweden"],
  [/\biranian\b/i, "Iran"],
  [/\bportuguese\b/i, "Portugal"],
  [/\bmalaysian\b/i, "Malaysia"],
  [/\begyptian\b/i, "Egypt"],
  [/\bcroatian\b/i, "Croatia"],
  [/\bdutch\b/i, "Netherlands"],
  [/\bnorth korean\b/i, "North Korea"],
  [/\bsouth korean\b/i, "South Korea"],
  [/\bjamaican\b/i, "Jamaica"],
  [/\bsri lankan\b/i, "Sri Lanka"],
  [/\bnew zealand(er)?\b/i, "New Zealand"],
  [/\bpolish\b/i, "Poland"],
  [/\bchilean\b/i, "Chile"],
  [/\bchinese\b/i, "China"],
  [/\bnorwegian\b/i, "Norway"],
  [/\bbelgian\b/i, "Belgium"],
  [/\brussian\b/i, "Russia"],
  [/\bbarbadian\b/i, "Barbados"],
  [/\bcolombian\b/i, "Colombia"],
  [/\bantiguan\b/i, "Antigua and Barbuda"],
  [/\btrinidadian\b/i, "Trinidad and Tobago"],
];

function earliestKeywordMatch(
  text: string,
  keywords: [RegExp, string][]
): string | undefined {
  let best: { index: number; value: string } | undefined;
  for (const [pattern, value] of keywords) {
    const match = pattern.exec(text);
    if (match && (!best || match.index < best.index)) {
      best = { index: match.index, value };
    }
  }
  return best?.value;
}

/** Exactly one distinct demonym country in the text, else undefined.
    A match contained inside a longer match ("Irish" inside "Northern
    Irish") does not count as a second country. */
function singleCountryInText(text: string): string | undefined {
  const matches: { start: number; end: number; country: string }[] = [];
  for (const [pattern, country] of WIKI_COUNTRY_ADJECTIVES) {
    const global = new RegExp(pattern.source, "gi");
    let match: RegExpExecArray | null;
    while ((match = global.exec(text)) !== null) {
      matches.push({
        start: match.index,
        end: match.index + match[0].length,
        country,
      });
    }
  }
  const found = new Set(
    matches
      .filter(
        (m) =>
          !matches.some(
            (other) =>
              other !== m &&
              other.start <= m.start &&
              other.end >= m.end &&
              other.end - other.start > m.end - m.start
          )
      )
      .map((m) => m.country)
  );
  return found.size === 1 ? Array.from(found)[0] : undefined;
}

function hasAnyCountryInText(text: string): boolean {
  return WIKI_COUNTRY_ADJECTIVES.some(([pattern]) => pattern.test(text));
}

/** Remove demonyms that do not state the person's own nationality:
 * ancestry ("American actor of Indian descent" -> American) and
 * birthplace compounds ("German-born American actor" -> American;
 * a lone "German-born actor" leaves no verified nationality). */
function stripNonNationalityDemonyms(text: string): string {
  return text
    .replace(/\bof\s+(?:[A-Za-z]+\s+)?(?:descent|origin|ancestry|heritage)\b/gi, " ")
    .replace(/\b[A-Za-z]+-born\b/gi, " ");
}

const WIKI_OFFICE_COUNTRIES = [
  "United States",
  "United Kingdom",
  "Germany",
  "France",
  "Pakistan",
  "India",
  "Spain",
  "Italy",
  "Canada",
  "Australia",
  "Brazil",
  "Argentina",
  "Mexico",
  "Austria",
  "Denmark",
  "Greece",
  "Hungary",
  "Iran",
  "Ireland",
  "Portugal",
  "Sweden",
  "Croatia",
  "Egypt",
  "Malaysia",
  "Netherlands",
  "Jamaica",
  "New Zealand",
  "Poland",
  "South Korea",
  "Sri Lanka",
  "Belgium",
  "Chile",
  "China",
  "Colombia",
  "Norway",
  "Russia",
  "South Africa",
  "Uruguay",
];

/** Office descriptions carry the country name, not a demonym
 * ("Chancellor of Germany from 2005 to 2021", "President of France
 * since 2017"). Only an office-of-country phrase counts. */
function officeCountryInText(text: string): string | undefined {
  const match = text.match(
    /\b(?:chancellor|president|prime minister|king|queen|monarch|emperor|sultan|leader) of\s+([A-Z][A-Za-z ]+?)(?:\s+from\b|\s+since\b|\s*\(|,|$)/i
  );
  if (!match) return undefined;
  const candidate = match[1].trim();
  return WIKI_OFFICE_COUNTRIES.find(
    (country) => country.toLowerCase() === candidate.toLowerCase()
  );
}

export function inferWikiCategoryCountry(wiki: {
  description?: string;
  extract?: string;
}): { category?: string; country?: string } {
  const description = wiki.description || "";
  const lead = (wiki.extract || "").slice(0, 300);
  // First sentence only for the extract fallback: later sentences
  // mention other countries (films, tours, birthplaces) too easily.
  const firstSentence = lead.split(/\.\s/)[0] || "";

  const cleanDescription = stripNonNationalityDemonyms(description);
  const cleanFirstSentence = stripNonNationalityDemonyms(firstSentence);
  let country: string | undefined;
  if (hasAnyCountryInText(cleanDescription)) {
    // A demonym is present but ambiguous (dual nationality) -> the
    // country is unverified; do not fall through to a guess.
    country = singleCountryInText(cleanDescription);
  } else if (hasAnyCountryInText(cleanFirstSentence)) {
    country = singleCountryInText(cleanFirstSentence);
  } else {
    country =
      officeCountryInText(description) ||
      officeCountryInText(firstSentence);
  }

  return {
    category:
      earliestKeywordMatch(description, WIKI_CATEGORY_KEYWORDS) ||
      earliestKeywordMatch(lead, WIKI_CATEGORY_KEYWORDS),
    country,
  };
}
