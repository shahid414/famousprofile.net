import type { FAQItem, Profile } from "@/types";

/**
 * Pure section builders for the profile detail page.
 *
 * Everything here is derived ONLY from already-verified profile fields
 * (local dataset) or from values the caller fetched from
 * Wikipedia/Wikidata. Nothing is invented: a field that is missing
 * simply produces no fact / no FAQ entry, and empty works/awards are
 * rendered by the page as an honest "no verified … listed yet" note.
 */

export interface ProfileFact {
  label: string;
  value: string;
}

export interface ProfileWork {
  year?: number | string;
  title: string;
}

export function formatProfileDate(dateStr?: string): string | null {
  if (!dateStr) return null;
  const parts = dateStr.split("-");
  if (parts.length === 3) {
    const date = new Date(
      parseInt(parts[0]),
      parseInt(parts[1]) - 1,
      parseInt(parts[2])
    );
    if (!isNaN(date.getTime())) {
      return date.toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      });
    }
  }
  return dateStr;
}

function article(word: string): string {
  return /^[aeiou]/i.test(word.trim()) ? "an" : "a";
}

function joinList(items: string[]): string {
  if (items.length <= 1) return items.join("");
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}


/** Age only for full ISO dates; null for partial/circa/ancient. */
export function profileAge(profile: Profile, now = new Date()): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(profile.birthDate || "");
  if (!m || profile.birthDateDisplay) return null;
  const birth = new Date(+m[1], +m[2] - 1, +m[3]);
  let end = now;
  if (profile.deathDate) {
    const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(profile.deathDate);
    if (!d) return null;
    end = new Date(+d[1], +d[2] - 1, +d[3]);
  }
  let age = end.getFullYear() - birth.getFullYear();
  const md = end.getMonth() - birth.getMonth();
  if (md < 0 || (md === 0 && end.getDate() < birth.getDate())) age--;
  return age >= 0 && age < 130 ? age : null;
}

export function zodiacSign(profile: Profile): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(profile.birthDate || "");
  if (!m || profile.birthDateDisplay) return null;
  const md = +m[2] * 100 + +m[3];
  const signs: [number, string][] = [[120,"Capricorn"],[219,"Aquarius"],[321,"Pisces"],[420,"Aries"],[521,"Taurus"],[621,"Gemini"],[723,"Cancer"],[823,"Leo"],[923,"Virgo"],[1023,"Libra"],[1122,"Scorpio"],[1222,"Sagittarius"],[1232,"Capricorn"]];
  for (const [limit, sign] of signs) if (md < limit) return sign;
  return "Capricorn";
}

/** Direct-answer opening line from verified fields only. */
export function buildQuickAnswer(profile: Profile): string {
  const age = profileAge(profile);
  const born = profile.birthDateDisplay || formatProfileDate(profile.birthDate);
  const died = profile.deathDateDisplay || formatProfileDate(profile.deathDate);
  const parts: string[] = [];
  if (profile.deathDate) {
    parts.push(`${profile.name} was ${article(profile.profession || "personality")} ${profile.profession || ""}`.trim());
    if (born) parts.push(`born ${profile.birthDateDisplay ? born : "on " + born}${profile.birthPlace ? " in " + profile.birthPlace : ""}`);
    if (died) parts.push(`who died ${profile.deathDateDisplay ? died : "on " + died}${age !== null ? ` at the age of ${age}` : ""}`);
  } else {
    parts.push(age !== null ? `${profile.name} is ${age} years old` : profile.name);
    if (born) parts.push(`born ${profile.birthDateDisplay ? born : "on " + born}${profile.birthPlace ? " in " + profile.birthPlace : ""}`);
    if (profile.profession) parts.push(`${article(profile.profession)} ${profile.profession}${profile.country ? " from " + profile.country : ""}`);
  }
  let s = parts.join(", ") + ".";
  const work = profile.famousWorks?.[0];
  if (work) s += ` Known for ${work.title}${work.year ? ` (${work.year})` : ""}.`;
  return s;
}

/** Facts panel rows for a curated local profile (verified fields only). */
export function buildLocalFacts(
  profile: Profile,
  categoryTitle?: string
): ProfileFact[] {
  const isDeceased = Boolean(profile.deathDate);
  const facts: ProfileFact[] = [
    { label: "Name", value: profile.name || "" },
    { label: "Profession", value: profile.profession || "" },
    { label: "Category", value: categoryTitle || "" },
    { label: "Industry", value: profile.industry || "" },
    {
      label: isDeceased ? "Born" : "Birth Date",
      value: profile.birthDateDisplay || formatProfileDate(profile.birthDate) || "",
    },
    ...(isDeceased
      ? [{ label: "Died", value: profile.deathDateDisplay || formatProfileDate(profile.deathDate) || "" }]
      : []),
    { label: "Birthplace", value: profile.birthPlace || "" },
    { label: isDeceased ? "Age at Death" : "Age", value: profileAge(profile) !== null ? `${profileAge(profile)} years` : "" },
    { label: "Birthday", value: (() => { const d = formatProfileDate(profile.birthDate); return !profile.birthDateDisplay && d ? d.replace(/, \d{4}$/, "") : ""; })() },
    { label: "Zodiac Sign", value: zodiacSign(profile) || "" },
    { label: "Nationality / Country", value: profile.country || "" },
    { label: "Known For", value: profile.famousWorks?.[0] ? `${profile.famousWorks[0].title}${profile.famousWorks[0].year ? ` (${profile.famousWorks[0].year})` : ""}` : "" },
    {
      label: "Languages",
      value:
        profile.languages && profile.languages.length > 0
          ? profile.languages.join(", ")
          : "",
    },
    { label: "Nickname", value: profile.nickname || "" },
  ];
  return facts.filter((f) => f.value && f.value.trim() !== "");
}

/**
 * Section heading for the works list, suited to the profession so
 * athletes/politicians/scientists never get a fake "filmography".
 * The tab itself always reads "Key Works".
 */
export function keyWorksHeading(category?: string): string {
  switch ((category || "").toLowerCase()) {
    case "athletes":
    case "boxers":
    case "cricketers":
    case "footballers":
    case "wrestlers":
    case "gamers":
      return "Key Career Highlights";
    case "politicians":
    case "lawyers":
    case "journalists":
    case "business-leaders":
    case "startup-founders":
      return "Key Achievements";
    case "scientists":
    case "doctors":
    case "inventors":
    case "economists":
      return "Key Works & Contributions";
    default:
      return "Key Works";
  }
}

function normalizeQuestion(q: string): string {
  return q.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

/**
 * FAQ for a curated local profile: generated questions answered only
 * from verified fields, followed by the profile's existing curated
 * FAQs (de-duplicated by question text). The page renders this exact
 * array and emits FAQPage schema from the same array, so visible FAQ
 * and schema always match.
 */
export function buildLocalFaq(profile: Profile, awards: string[]): FAQItem[] {
  const generated: FAQItem[] = [];
  const name = profile.name;

  if (profile.profession) {
    let a = `${name} is ${article(profile.profession)} ${profile.profession}`;
    if (profile.country) a += ` from ${profile.country}`;
    a += ".";
    if (profile.nickname) a += ` ${name} is also known as "${profile.nickname}".`;
    generated.push({ q: `Who is ${name}?`, a });
  }

  const born = profile.birthDateDisplay || formatProfileDate(profile.birthDate);
  if (born) {
    let a = profile.birthDateDisplay
      ? `${name} was born ${born}`
      : `${name} was born on ${born}`;
    if (profile.birthPlace) a += ` in ${profile.birthPlace}`;
    a += ".";
    const died = profile.deathDateDisplay || formatProfileDate(profile.deathDate);
    if (died)
      a += profile.deathDateDisplay
        ? ` ${name} died ${died}.`
        : ` ${name} died on ${died}.`;
    generated.push({
      q: `When and where was ${name} born?`,
      a,
    });
  }

  const age = profileAge(profile);
  if (age !== null && !profile.deathDate) {
    generated.push({ q: `How old is ${name}?`, a: `${name} is ${age} years old. The birthday falls on ${(formatProfileDate(profile.birthDate) || "").replace(/, \d{4}$/, "")} each year.` });
  } else if (age !== null && profile.deathDate) {
    generated.push({ q: `How old was ${name} when ${name.split(" ")[0]} died?`, a: `${name} died at the age of ${age}.` });
  }

  if (profile.famousWorks && profile.famousWorks.length > 0) {
    const works = profile.famousWorks
      .slice(0, 4)
      .map((w) => (w.year ? `${w.title} (${w.year})` : w.title));
    generated.push({
      q: `What is ${name} known for?`,
      a: `${name} is known for ${joinList(works)}.`,
    });
  }

  if (awards.length > 0) {
    generated.push({
      q: `What awards has ${name} received?`,
      a: `${name} has received ${joinList(awards.slice(0, 4))}.`,
    });
  }

  const seen = new Set(generated.map((f) => normalizeQuestion(f.q)));
  const curated = (profile.faq || []).filter((f) => {
    const key = normalizeQuestion(f.q);
    if (seen.has(key)) return false;
    seen.add(key);
    return Boolean(f.q && f.a);
  });

  return [...generated, ...curated];
}

export interface WikiFaqInput {
  name: string;
  description: string;
  born?: string;
  died?: string;
  birthplace?: string;
  country?: string;
  works: ProfileWork[];
  awards: string[];
}

/**
 * FAQ for a Wikipedia-backed profile, generated only from the
 * verified description / Wikidata facts / works / awards actually
 * shown on the page. Same array drives visible FAQ + FAQPage schema.
 */
export function buildWikiFaq(input: WikiFaqInput): FAQItem[] {
  const { name } = input;
  const description = (input.description || "")
    .replace(/\s*\([^)]*\)\s*$/, "")
    .trim();
  const faq: FAQItem[] = [];

  if (description) {
    faq.push({
      q: `Who is ${name}?`,
      a: `${name} is ${article(description)} ${description}${
        input.country ? ` from ${input.country}` : ""
      }.`,
    });
  }

  if (input.born) {
    let a = `${name} was born on ${input.born}`;
    if (input.birthplace) a += ` in ${input.birthplace}`;
    a += ".";
    if (input.died) a += ` ${name} died on ${input.died}.`;
    faq.push({ q: `When and where was ${name} born?`, a });
  }

  if (input.works.length > 0) {
    const works = input.works
      .slice(0, 4)
      .map((w) => (w.year ? `${w.title} (${w.year})` : w.title));
    faq.push({
      q: `What is ${name} known for?`,
      a: `${name} is known for ${joinList(works)}.`,
    });
  } else if (description) {
    faq.push({
      q: `What is ${name} known for?`,
      a: `${name} is known as ${article(description)} ${description}.`,
    });
  }

  if (input.awards.length > 0) {
    faq.push({
      q: `What awards has ${name} received?`,
      a: `${name} has received ${joinList(input.awards.slice(0, 4))}.`,
    });
  }

  return faq;
}
