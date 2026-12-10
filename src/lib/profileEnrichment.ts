import type { ProfileWork } from "@/lib/profileSections";

/**
 * Server-side Wikipedia/Wikidata enrichment for profile sections.
 *
 * Used ONLY where local data is missing/thin (curated profiles) or
 * absent (Wikipedia-backed profiles). Every fetch is cached for 24h
 * (Next ISR revalidate), time-boxed, and failure-tolerant: any
 * network/parse problem returns null/empty so the page falls back to
 * local data and never breaks.
 *
 * Sources (structured, verifiable):
 *  - Wikipedia REST summary extract (biography supplement)
 *  - Wikidata claims: P800 notable work, P166 award received
 *    (+ P585 point-in-time year, P1686 "for work"), P569/P570
 *    birth/death, P19 birthplace, P27 citizenship, P106 occupation,
 *    P1412 languages spoken/written/signed.
 */

const USER_AGENT =
  "ProfileBookApp/1.0 (https://famousprofile-net.vercel.app; contact@profilebook.org)";
const TIMEOUT_MS = 5000;
const REVALIDATE_SECONDS = 86400;

async function fetchJson(url: string): Promise<any | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
      next: { revalidate: REVALIDATE_SECONDS },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Wikipedia article title from a sources[] URL, if present. */
export function wikiTitleFromSources(sources: string[] = []): string | null {
  for (const src of sources) {
    const match = src.match(/^https?:\/\/en\.wikipedia\.org\/wiki\/(.+)$/);
    if (match) {
      try {
        return decodeURIComponent(match[1]).replace(/_/g, " ");
      } catch {
        return match[1].replace(/_/g, " ");
      }
    }
  }
  return null;
}

/**
 * Short biography supplement from the Wikipedia summary extract for an
 * exact article title (taken from the profile's own sources, so it is
 * the same person). Capped at a sentence boundary; returns null when
 * unavailable so the local bio stands alone.
 */
export async function fetchWikiBioSupplement(
  title: string
): Promise<{ text: string; sourceUrl: string } | null> {
  const summary = await fetchJson(
    `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`
  );
  const extract: string | undefined = summary?.extract;
  if (!extract || summary.type === "disambiguation") return null;

  let text = extract.trim();
  if (text.length > 650) {
    const cut = text.slice(0, 650);
    const lastSentence = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf(".\n"));
    text = lastSentence > 200 ? cut.slice(0, lastSentence + 1) : cut.trim();
  }
  if (text.length < 80) return null;

  const sourceUrl =
    summary.content_urls?.desktop?.page ||
    `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/\s+/g, "_"))}`;
  return { text, sourceUrl };
}

export interface WikidataEnrichment {
  qid: string;
  works: ProfileWork[];
  awards: string[];
  born?: string;
  died?: string;
  birthplace?: string;
  countries: string[];
  occupations: string[];
  languages: string[];
}

function claimItemIds(claims: any, prop: string): string[] {
  const list = claims?.[prop] || [];
  const ids: string[] = [];
  for (const claim of list) {
    const value = claim?.mainsnak?.datavalue?.value;
    if (value?.id && !ids.includes(value.id)) ids.push(value.id);
  }
  return ids;
}

function claimYear(claim: any, qualifierProp: string): string | undefined {
  const quals = claim?.qualifiers?.[qualifierProp] || [];
  for (const qual of quals) {
    const time = qual?.datavalue?.value?.time;
    const match = typeof time === "string" && time.match(/^[+-](\d{4})-/);
    if (match) return match[1].replace(/^0+(?=\d)/, "");
  }
  return undefined;
}

/** Best (most precise) date claim formatted for display, e.g. "July 17, 1954". */
function claimDate(claims: any, prop: string): string | undefined {
  const list = claims?.[prop] || [];
  let best: { precision: number; time: string } | null = null;
  for (const claim of list) {
    const value = claim?.mainsnak?.datavalue?.value;
    if (!value?.time) continue;
    const precision = value.precision ?? 0;
    if (!best || precision > best.precision) best = { precision, time: value.time };
  }
  if (!best) return undefined;
  const match = best.time.match(/^[+-](\d{4})-(\d{2})-(\d{2})/);
  if (!match) return undefined;
  const [, y, m, d] = match;
  const year = String(parseInt(y, 10));
  if (best.precision >= 11 && m !== "00" && d !== "00") {
    const date = new Date(Date.UTC(parseInt(y), parseInt(m) - 1, parseInt(d)));
    if (!isNaN(date.getTime())) {
      return date.toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
        timeZone: "UTC",
      });
    }
  }
  if (best.precision === 10 && m !== "00") {
    const date = new Date(Date.UTC(parseInt(y), parseInt(m) - 1, 1));
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      timeZone: "UTC",
    });
  }
  return year;
}

/**
 * Wikidata enrichment for an exact English Wikipedia article title.
 * Resolves the QID via pageprops (exact article, no name guessing),
 * then reads structured claims and batch-resolves labels (and work
 * inception years, P577) in one extra request.
 */
export async function fetchWikidataEnrichment(
  title: string
): Promise<WikidataEnrichment | null> {
  const pageProps = await fetchJson(
    `https://en.wikipedia.org/w/api.php?action=query&prop=pageprops&titles=${encodeURIComponent(
      title
    )}&format=json`
  );
  const pages = pageProps?.query?.pages;
  const firstPage = pages ? (Object.values(pages)[0] as any) : null;
  const qid: string | undefined = firstPage?.pageprops?.wikibase_item;
  if (!qid) return null;

  const entityData = await fetchJson(
    `https://www.wikidata.org/wiki/Special:EntityData/${qid}.json`
  );
  const claims = entityData?.entities?.[qid]?.claims;
  if (!claims) return null;

  // Works: P800 notable work first, then P1686 "for work" titles from
  // award claims (verified structured data; covers e.g. actors whose
  // P800 is empty). Capped, de-duplicated by QID.
  const workIds = claimItemIds(claims, "P800").slice(0, 8);
  for (const awardClaim of claims.P166 || []) {
    if (workIds.length >= 8) break;
    for (const qual of awardClaim?.qualifiers?.P1686 || []) {
      const id = qual?.datavalue?.value?.id;
      if (id && !workIds.includes(id) && workIds.length < 8) workIds.push(id);
    }
  }

  // Awards: P166 with P585 year when available, capped at 8.
  const awardClaims: { id: string; year?: string }[] = [];
  for (const claim of claims.P166 || []) {
    const id = claim?.mainsnak?.datavalue?.value?.id;
    if (!id || awardClaims.some((a) => a.id === id)) continue;
    awardClaims.push({ id, year: claimYear(claim, "P585") });
    if (awardClaims.length >= 8) break;
  }

  const birthplaceIds = claimItemIds(claims, "P19").slice(0, 3);
  const countryIds = claimItemIds(claims, "P27").slice(0, 3);
  const occupationIds = claimItemIds(claims, "P106").slice(0, 4);
  const languageIds = claimItemIds(claims, "P1412").slice(0, 5);

  const labelIds = Array.from(
    new Set([
      ...workIds,
      ...awardClaims.map((a) => a.id),
      ...birthplaceIds,
      ...countryIds,
      ...occupationIds,
      ...languageIds,
    ])
  );

  const labels = new Map<string, string>();
  const workYears = new Map<string, string>();
  if (labelIds.length > 0) {
    const batch = await fetchJson(
      `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${labelIds.join(
        "|"
      )}&props=labels|claims&languages=en&format=json`
    );
    const entities = batch?.entities || {};
    for (const id of labelIds) {
      const label = entities[id]?.labels?.en?.value;
      if (label) labels.set(id, label);
      const inception = claimDate(entities[id]?.claims, "P577");
      const yearMatch = inception?.match(/(\d{3,4})$/);
      if (yearMatch) workYears.set(id, yearMatch[1]);
    }
  }

  const works: ProfileWork[] = workIds
    .filter((id) => labels.has(id))
    .map((id) => ({
      title: (labels.get(id) as string).replace(/^./, (c) => c.toUpperCase()),
      ...(workYears.has(id) ? { year: workYears.get(id) } : {}),
    }));

  const awards = awardClaims
    .filter((a) => labels.has(a.id))
    .map((a) => (a.year ? `${labels.get(a.id)} (${a.year})` : (labels.get(a.id) as string)));

  const pick = (ids: string[]) =>
    ids.map((id) => labels.get(id)).filter((v): v is string => Boolean(v));

  return {
    qid,
    works,
    awards,
    born: claimDate(claims, "P569"),
    died: claimDate(claims, "P570"),
    birthplace:
      pick(birthplaceIds).find(
        (label) => !/hospital|clinic/i.test(label)
      ) || pick(birthplaceIds)[0],
    countries: pick(countryIds),
    occupations: pick(occupationIds),
    languages: pick(languageIds),
  };
}
