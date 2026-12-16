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
    { label: "Country", value: profile.country || "" },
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
