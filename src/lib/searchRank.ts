/**
 * Intent-aware relevance scoring + diversity selection for ProfileBook search.
 *
 * Rules (all grounded in verified data only):
 * - Birth/death years come ONLY from the profile's own birthDate/deathDate
 *   (or from the Wikipedia description/excerpt text for wiki items).
 *   Never invented, never guessed.
 * - No popularity scores, no "Trending" labels: recognizability is NOT
 *   scored because we have no reliable popularity source.
 * - Era is a ranking bias, not a hard filter (except where the intent
 *   explicitly asks for historical/modern — even then a strong name or
 *   country+profession match is not discarded, it is only down-ranked).
 */

import type { Profile } from "@/types";
import type { SearchIntent } from "./searchIntent";
import {
  NEW_GENERATION_MIN_BIRTH_YEAR,
  MODERN_MIN_BIRTH_YEAR,
  HISTORICAL_MAX_BIRTH_YEAR,
} from "./searchIntent";

/** Extract the birth year from a "YYYY-MM-DD" (or BCE "-YYYY-MM-DD") date. */
export function birthYearOf(profile: Profile): number | null {
  const raw = (profile.birthDate || "").trim();
  const m = raw.match(/^(-?\d{1,4})(?:-\d{2}(?:-\d{2})?)?$/);
  if (!m) return null;
  const year = parseInt(m[1], 10);
  return Number.isFinite(year) ? year : null;
}

export function deathYearOf(profile: Profile): number | null {
  const raw = (profile.deathDate || "").trim();
  if (!raw) return null;
  const m = raw.match(/^(-?\d{1,4})(?:-\d{2}(?:-\d{2})?)?$/);
  if (!m) return null;
  const year = parseInt(m[1], 10);
  return Number.isFinite(year) ? year : null;
}

export type EraBucket = "new" | "modern" | "established" | "historical";

/**
 * Era bucket from verified dates only. The four buckets are mutually
 * exclusive and use the shared thresholds from searchIntent.ts:
 * new = born >= 2000 and living; modern = born >= 1990 and living;
 * historical = deceased or born < 1950; everything else = established.
 */
export function eraBucketOf(profile: Profile): EraBucket {
  const birth = birthYearOf(profile);
  const died = deathYearOf(profile);
  if (birth !== null && birth >= NEW_GENERATION_MIN_BIRTH_YEAR && !died) return "new";
  if (birth !== null && birth >= MODERN_MIN_BIRTH_YEAR && !died) return "modern";
  if (died !== null || (birth !== null && birth < HISTORICAL_MAX_BIRTH_YEAR)) return "historical";
  return "established";
}

export const ERA_GROUP_TITLES: Record<EraBucket, string> = {
  new: "New Generation",
  modern: "Modern Personalities",
  established: "Established Figures",
  historical: "Historical Figures",
};

export const ERA_GROUP_NOTES: Record<EraBucket, string> = {
  new: "Born 2000 or later",
  modern: "Born 1990 – 1999",
  established: "Born 1950 – 1989",
  historical: "Born before 1950 or deceased",
};

/**
 * Hard era compatibility, from verified dates only. Used as a FILTER
 * (not just a ranking bias) for era intents: a profile that fails this
 * must never appear in that era's result set. Unknown birth year =
 * not compatible (its era cannot be verified — never guessed).
 */
export function eraCompatible(
  profile: Profile,
  era: "new" | "modern" | "historical" | null
): boolean {
  if (!era) return true;
  const birth = birthYearOf(profile);
  const died = deathYearOf(profile) !== null;
  if (era === "new") return birth !== null && birth >= NEW_GENERATION_MIN_BIRTH_YEAR && !died;
  if (era === "modern") return birth !== null && birth >= MODERN_MIN_BIRTH_YEAR && !died;
  return died || (birth !== null && birth < HISTORICAL_MAX_BIRTH_YEAR);
}

/** Same rule for Wikipedia items, from years parsed out of their text. */
export function wikiEraCompatible(
  birthYear: number | null,
  died: boolean,
  era: "new" | "modern" | "historical" | null
): boolean {
  if (!era) return true;
  if (era === "new") return birthYear !== null && birthYear >= NEW_GENERATION_MIN_BIRTH_YEAR && !died;
  if (era === "modern") return birthYear !== null && birthYear >= MODERN_MIN_BIRTH_YEAR && !died;
  return died || (birthYear !== null && birthYear < HISTORICAL_MAX_BIRTH_YEAR);
}

/** Decade bucket for diversity round-robin (e.g. 1990, 1980, ...). */
export function decadeOf(profile: Profile): number | null {
  const birth = birthYearOf(profile);
  if (birth === null) return null;
  return Math.floor(birth / 10) * 10;
}

/**
 * Era bias applied on top of a match score. Uses only verified dates and
 * the shared thresholds. "new" is the strictest tier: only post-2000
 * births score up; 1990s births get a small bonus, anything older is
 * pushed down hard.
 */
export function eraBonus(
  birthYear: number | null,
  died: boolean,
  era: "new" | "modern" | "historical" | null
): number {
  if (!era) return 0;
  if (era === "new") {
    let bonus = 0;
    if (birthYear !== null && birthYear >= NEW_GENERATION_MIN_BIRTH_YEAR) bonus += 40;
    else if (birthYear !== null && birthYear >= MODERN_MIN_BIRTH_YEAR) bonus += 12;
    if (!died) bonus += 8;
    if (died) bonus -= 30;
    if (birthYear !== null && birthYear < 1980) bonus -= 25;
    return bonus;
  }
  if (era === "modern") {
    let bonus = 0;
    if (birthYear !== null && birthYear >= MODERN_MIN_BIRTH_YEAR) bonus += 30;
    else if (birthYear !== null && birthYear >= 1980) bonus += 10;
    if (!died) bonus += 8;
    if (died) bonus -= 25;
    if (birthYear !== null && birthYear < 1960) bonus -= 15;
    return bonus;
  }
  // historical
  let bonus = 0;
  if (died) bonus += 25;
  if (birthYear !== null && birthYear < HISTORICAL_MAX_BIRTH_YEAR) bonus += 25;
  if (birthYear !== null && birthYear < 1900) bonus += 10;
  if (!died && birthYear !== null && birthYear >= 1980) bonus -= 25;
  if (!died && birthYear !== null && birthYear >= 1960) bonus -= 10;
  return bonus;
}

export interface ScoredProfile {
  profile: Profile;
  score: number;
}

const norm = (s: string | undefined | null): string => (s || "").toLowerCase();

/**
 * Normalize a name for matching: lowercase, strip diacritics, drop
 * possessives/apostrophes (joining the parts), punctuation to spaces,
 * collapse whitespace. "Shah Rukh Khan" -> "shah rukh khan",
 * "Charli D'Amelio" -> "charli damelio", "Ronaldo Nazário" -> "ronaldo
 * nazario", "Ronaldo's" -> "ronaldo". Letters NFD cannot decompose
 * (ß æ œ ø ł đ þ) are transliterated so a plain-ASCII typing still
 * matches the accented spelling.
 */
const TRANSLITERATE: Record<string, string> = {
  ß: "ss", æ: "ae", œ: "oe", ø: "o", ł: "l", đ: "d", þ: "th", ð: "d",
};
export function normalizeForMatch(s: string | undefined | null): string {
  return (s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[ßæœøłđþð]/g, (ch) => TRANSLITERATE[ch] || ch)
    .replace(/['’]s\b/g, "")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function nameTokens(s: string | undefined | null): string[] {
  return normalizeForMatch(s).split(" ").filter(Boolean);
}

/**
 * Damerau-Levenshtein edit distance (adjacent transposition counts as 1),
 * so "ronlado" vs "ronaldo" = 1 and "msk" vs "musk" = 1. Used only for
 * short name tokens, where a bounded distance is a safe typo signal.
 */
export function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  const al = a.length;
  const bl = b.length;
  if (!al) return bl;
  if (!bl) return al;
  const dp: number[][] = Array.from({ length: al + 1 }, (_, i) => [
    i,
    ...Array(bl).fill(0),
  ]);
  for (let j = 1; j <= bl; j++) dp[0][j] = j;
  for (let i = 1; i <= al; i++) {
    for (let j = 1; j <= bl; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + 1);
      }
    }
  }
  return dp[al][bl];
}

/**
 * Typo budget for one token pair, scaled by the longer token: a 3-4
 * letter token tolerates 1 edit, 5-8 letters 2 edits ("leonal" ~
 * "lionel"), 9+ letters 3 edits. A similarity floor (below) stops the
 * budget from accepting unrelated short tokens.
 */
function tokenBudget(a: string, b: string): number {
  const len = Math.max(a.length, b.length);
  if (len <= 4) return 1;
  if (len <= 8) return 2;
  return 3;
}

type TokenMatchKind = "exact" | "prefix" | "substring" | "fuzzy" | "initial" | "none";

interface TokenQuality {
  kind: TokenMatchKind;
  /** 0..1 — 1 is an exact token. */
  quality: number;
}

const NO_MATCH: TokenQuality = { kind: "none", quality: 0 };

/**
 * Quality of one query token against one candidate token.
 *
 * `anchorAssisted` is true when another query token already matched a
 * different candidate token exactly. With that anchor the remaining
 * token may be a heavier spelling variant ("Mohamed Ali" ~ "Muhammad
 * Ali": similarity 0.625, same first letter) — without an anchor the
 * same looseness would turn gibberish into confident matches, so a
 * lone token must clear the stricter budget + similarity floor.
 */
function tokenQuality(
  q: string,
  c: string,
  anchorAssisted: boolean
): TokenQuality {
  if (q === c) return { kind: "exact", quality: 1 };
  // Initial: "C Ronaldo" / "Cristiano R". Only ever counts inside a
  // multi-token query (enforced by the caller), never on its own.
  if (q.length === 1 && c.startsWith(q)) return { kind: "initial", quality: 0.68 };
  if (q.length >= 3 && c.startsWith(q)) {
    return { kind: "prefix", quality: 0.9 + 0.08 * (q.length / c.length) };
  }
  if (q.length >= 4 && c.includes(q)) return { kind: "substring", quality: 0.78 };
  // Fuzzy: both sides need at least 3 letters, so "srk" can never
  // fuzzy-match a 2-letter nickname fragment, and short tokens must
  // keep their first letter ("kahn" ~ "khan" yes, "bob" ~ "rob" no).
  if (q.length < 3 || c.length < 3) return NO_MATCH;
  const dist = editDistance(q, c);
  const sim = 1 - dist / Math.max(q.length, c.length);
  // A different first letter needs a much closer match: a first-letter
  // typo ("bonaldo" ~ "ronaldo", sim 0.86) is plausible, but
  // "ronaldoo" ~ "donaldson" (sim 0.67) is a different person.
  if (q[0] !== c[0] && sim < 0.8) return NO_MATCH;
  if (dist <= tokenBudget(q, c) && sim >= 0.62) {
    return { kind: "fuzzy", quality: 0.35 + 0.6 * sim };
  }
  if (
    anchorAssisted &&
    q.length >= 5 &&
    c.length >= 5 &&
    q[0] === c[0] &&
    sim >= 0.6
  ) {
    return { kind: "fuzzy", quality: 0.45 + 0.35 * sim };
  }
  return NO_MATCH;
}

interface AssignedMatch {
  qIndex: number;
  /** Candidate token indexes consumed (2 for a joined-token match). */
  cSpan: number[];
  kind: TokenMatchKind;
  quality: number;
}

/**
 * Assign query tokens to DISTINCT candidate tokens (greedy, best
 * quality first), so one candidate token cannot satisfy two query
 * tokens and token order does not matter ("Ronaldo Cristiano").
 * Adjacent candidate tokens may also be joined as one target, so a
 * joined typing matches a split name ("shahruk" ~ "shah rukh",
 * "dicaprio" ~ "di caprio") and vice versa via the caller's
 * query-merge variants.
 */
function assignTokens(
  qTokens: string[],
  nTokens: string[],
  anchorAssisted: boolean
): AssignedMatch[] {
  const targets: { text: string; span: number[] }[] = nTokens.map((t, i) => ({
    text: t,
    span: [i],
  }));
  for (let i = 0; i + 1 < nTokens.length; i++) {
    targets.push({ text: nTokens[i] + nTokens[i + 1], span: [i, i + 1] });
  }
  const pairs: AssignedMatch[] = [];
  qTokens.forEach((q, qIndex) => {
    for (const target of targets) {
      // A joined target only makes sense for a joined typing: require
      // the query token to be long enough to plausibly hold two words.
      if (target.span.length === 2 && q.length < 5) continue;
      const { kind, quality } = tokenQuality(q, target.text, anchorAssisted);
      // A joined target needs a closer fuzzy match (similarity >= 0.8)
      // than a real token: "muhammadali" must not fuzzy-match the
      // joined "mohammadrafi" of a different person.
      if (target.span.length === 2 && kind === "fuzzy" && quality < 0.83) continue;
      if (quality > 0) {
        pairs.push({
          qIndex,
          cSpan: target.span,
          kind,
          // Slight penalty: a joined match is a touch less certain
          // than the same match against a single real token.
          quality: target.span.length === 2 && kind !== "exact" ? quality * 0.97 : quality,
        });
      }
    }
  });
  pairs.sort((a, b) => b.quality - a.quality);
  const usedQ = new Set<number>();
  const usedC = new Set<number>();
  const assigned: AssignedMatch[] = [];
  for (const pair of pairs) {
    if (usedQ.has(pair.qIndex)) continue;
    if (pair.cSpan.some((i) => usedC.has(i))) continue;
    // An initial only counts when another token anchors the match.
    if (pair.kind === "initial" && qTokens.length < 2) continue;
    usedQ.add(pair.qIndex);
    pair.cSpan.forEach((i) => usedC.add(i));
    assigned.push(pair);
  }
  return assigned;
}

/** Token-assignment score for one tokenization of the query. */
function tokenScore(qTokens: string[], nTokens: string[]): number {
  // First pass without anchor assistance finds the exact anchors; if
  // some token is left unmatched but another matched exactly, retry
  // with the looser variant budget for the remaining token(s).
  let assigned = assignTokens(qTokens, nTokens, false);
  if (
    assigned.length < qTokens.length &&
    assigned.some((m) => m.kind === "exact")
  ) {
    const assisted = assignTokens(qTokens, nTokens, true);
    if (assisted.length > assigned.length) assigned = assisted;
  }
  const matchedCount = assigned.length;
  const exactCount = assigned.filter((m) => m.kind === "exact").length;
  const fuzzyCount = assigned.filter(
    (m) => m.kind === "fuzzy" || m.kind === "initial"
  ).length;
  const avgQuality =
    matchedCount > 0
      ? assigned.reduce((sum, m) => sum + m.quality, 0) / matchedCount
      : 0;

  if (matchedCount === qTokens.length && matchedCount > 0) {
    if (exactCount === qTokens.length) return 80;
    if (fuzzyCount === 0) {
      // Exact/prefix/substring only ("Hank" ~ "Hanks", "Shah Ruk Khan").
      return Math.round(60 + 14 * avgQuality);
    }
    // Fuzzy involved: graded by quality and typo count, so an exact
    // anchor + one typo ("Cristano Ronaldo" ~72) outranks two typos
    // ("Cristano Ronalod" ~67), which outranks a lone fuzzy token.
    return Math.round(46 + 30 * avgQuality - 3 * fuzzyCount);
  }
  // Partial token match: only for 3+ token queries (e.g. "Barack Hussein
  // Obama" -> "Barack Obama"). A 2-token query matching just the surname
  // ("Serena Williams" -> "Robin Williams") is NOT the requested person
  // and must not produce a local hit that buries the correct Wikipedia
  // result (2026-11-26 audit).
  if (
    qTokens.length >= 3 &&
    matchedCount >= Math.ceil(qTokens.length / 2) &&
    exactCount >= 1
  ) {
    const partial = 30 + Math.round(25 * (matchedCount / qTokens.length));
    // Two exact tokens of a longer typing ("Cristiano Ronaldo Jr") is a
    // strong local signal, but stays below the Wikipedia title gate.
    return exactCount >= 2 ? Math.max(partial, 52) : partial;
  }
  return 0;
}

/**
 * Score how well a query name matches a candidate name. Returns 0 when
 * there is no trustworthy match (the confidence guard: every query
 * token must match exactly, by prefix/substring, or within the typo
 * budget — or, for 3+ token queries, at least half of them with one
 * exact match — so random queries never match).
 *
 * Ladder (exact always outranks fuzzy; fuzzy is graded so the intended
 * person ranks above near-miss strangers):
 *   100 exact normalized equality
 *    95 space-insensitive equality ("shahrukh khan" ~ "shah rukh khan")
 *    85 candidate starts with the query
 * 84-90 joined-name fuzzy ("shahruk khan" ~ "shah rukh khan", 1 edit
 *       across the whole space-free name, similarity >= 0.85)
 *    80 every query token present in the candidate (any order)
 * 71-74 exact/prefix/substring tokens only
 * 60-77 every token matched with typos (exact anchor + 1 typo highest,
 *       lone fuzzy token lowest; >= 60 is the Wikipedia title gate)
 * 30-55 partial token match (3+ tokens, >= half, >= 1 exact)
 */
export function scoreNameMatch(query: string, candidate: string): number {
  const q = normalizeForMatch(query);
  const n = normalizeForMatch(candidate);
  if (!q || !n) return 0;
  if (n === q) return 100;
  const qJoined = q.replace(/\s/g, "");
  const nJoined = n.replace(/\s/g, "");
  if (nJoined === qJoined) return 95;
  if (n.startsWith(q)) return 85;

  const qTokens = q.split(" ").filter(Boolean);
  const nTokens = n.split(" ").filter(Boolean);
  let best = tokenScore(qTokens, nTokens);

  // Split typing of a joined name word: also try merging each adjacent
  // query pair ("di caprio" -> "dicaprio", "shah rukh" -> "shahrukh").
  for (let i = 0; i + 1 < qTokens.length; i++) {
    const merged = [
      ...qTokens.slice(0, i),
      qTokens[i] + qTokens[i + 1],
      ...qTokens.slice(i + 2),
    ];
    // Merged variants only count for exact/prefix-grade matches;
    // a loose fuzzy merged match is how "Muhammad Ali" would
    // otherwise match "Mohammad Rafi" as one joined token.
    const mergedScore = tokenScore(merged, nTokens);
    if (mergedScore >= 70) best = Math.max(best, mergedScore);
  }

  // Whole-name fuzzy on the space-free forms: catches a typo combined
  // with a join/split difference in one comparison ("shahruk khan",
  // "cristano ronaldo") that per-token matching alone would miss.
  if (qJoined.length >= 6) {
    const dist = editDistance(qJoined, nJoined);
    const sim = 1 - dist / Math.max(qJoined.length, nJoined.length);
    const budget = qJoined.length >= 14 ? 3 : qJoined.length >= 8 ? 2 : 1;
    if (dist <= budget && sim >= 0.85) {
      best = Math.max(best, Math.round(84 + (sim - 0.85) * 40));
    }
  }

  if (best === 0 && q.length >= 4 && n.includes(q)) return 65;
  return best;
}

/**
 * Score one local profile against the parsed intent.
 * Returns -1 when the profile does not satisfy the intent's hard filters
 * (country / profession must match for country/profession intents).
 */
export function scoreLocalProfile(profile: Profile, intent: SearchIntent): number {
  const birth = birthYearOf(profile);
  const died = deathYearOf(profile) !== null;

  if (intent.kind === "person") {
    const q = (intent.personQuery || "").trim();
    if (!q) return -1;
    // Name matching (2026-11-26 audit): exact, space-insensitive
    // ("Shahrukh Khan" ~ "Shah Rukh Khan"), token-based ("Shah Khan"
    // finds "Shah Rukh Khan"), prefix, and typo-tolerant ("Cristiano
    // Ronlado", "Elon Msk") — with a confidence guard so unrelated
    // names never match. Nicknames/stage names score slightly lower
    // than the real name ("King Khan", "ScarJo").
    const nameScore = scoreNameMatch(q, profile.name);
    // Nicknames need a stronger raw match than real names: a loose
    // fuzzy hit on a descriptive nickname ("SRK" ~ the "SR4" in Sergio
    // Ramos's nickname, "Ronalod" ~ "Donald Chow") is a stranger, not
    // the requested person. Exact/prefix nickname matches ("King
    // Khan", "ScarJo", "CR7") still score, 15 below the real name.
    const rawNicknameScore = profile.nickname
      ? scoreNameMatch(q, profile.nickname)
      : 0;
    const nicknameScore =
      rawNicknameScore >= 70 ? rawNicknameScore - 15 : 0;
    let score = Math.max(nameScore, nicknameScore);
    if (score === 0) {
      const ql = q.toLowerCase();
      if (norm(profile.profession).includes(ql)) score = 35;
      else if (norm(profile.industry).includes(ql)) score = 25;
      else if (norm(profile.category).includes(ql)) score = 20;
      else if (norm(profile.country).includes(ql)) score = 15;
      else if (norm(profile.bio).includes(ql)) score = 5;
      else return -1;
    }
    // Country/profession context (e.g. "Mexican Einstein") boosts same-country hits.
    if (intent.country && norm(profile.country) === intent.country.toLowerCase()) score += 10;
    if (intent.profession && norm(profile.category) === intent.profession.toLowerCase()) score += 10;
    if (score < 10) return -1; // bio-only matches are too weak for person search
    return score;
  }

  // Broad intents: hard filters first. Profession is decided by the
  // profile's category slug only — a director whose bio mentions acting
  // must NOT appear in an actors search.
  if (intent.country && norm(profile.country) !== intent.country.toLowerCase()) return -1;
  if (intent.profession) {
    const cat = norm(profile.category);
    const want = intent.profession.toLowerCase();
    // "athletes" is an umbrella intent: sportspeople are filed under their
    // sport (footballers/cricketers/boxers/wrestlers), mirroring the
    // Wikipedia-side ATHLETE_SYNONYMS. Added 2026-12-03 ("famous athletes
    // from uruguay" returned no local profiles).
    const sportsCats = ["athletes", "footballers", "cricketers", "boxers", "wrestlers"];
    const ok = want === "athletes" ? sportsCats.includes(cat) : cat === want;
    if (!ok) return -1;
  }
  // Era intents are a HARD filter too: a profile that fails eraCompatible
  // must never appear in that era's result set (e.g. a 1966-born actor
  // must not appear in a "new generation" search, even if she is the
  // only local profile from that country). Person searches ignore era —
  // an exact name match always wins.
  if (intent.era && !eraCompatible(profile, intent.era)) return -1;

  let score = 40; // base: satisfied the hard filters
  if (intent.country) score += 20;
  if (intent.profession) score += 20;
  // A leftover person token (should not normally happen for broad kinds)
  // still boosts a name match.
  if (intent.personQuery && norm(profile.name).includes(intent.personQuery.toLowerCase())) {
    score += 30;
  }
  score += eraBonus(birth, died, intent.era);
  return score;
}

/**
 * Diversity-aware selection for broad queries.
 * Round-robin across birth decades (so one decade cannot dominate),
 * preferring a different profession inside each decade when possible.
 * Person queries keep pure score order.
 *
 * When an era is requested, era relevance beats decade diversity: take the
 * era-compatible items first (by score), and backfill with the rest only
 * if slots remain — a living 1991-born actor must not top a historical
 * search just because the 1990s bucket came up in the rotation.
 */
export function selectDiverse<T extends { profile: Profile }>(
  scored: T[],
  cap: number,
  intent: SearchIntent
): T[] {
  if (scored.length <= cap) return scored;
  if (intent.kind === "person") return scored.slice(0, cap);
  if (intent.era) {
    const compatible = scored.filter((s) => eraCompatible(s.profile, intent.era));
    const rest = scored.filter((s) => !eraCompatible(s.profile, intent.era));
    return [...compatible, ...rest].slice(0, cap);
  }

  // Group by decade, each group already in score order.
  const byDecade = new Map<number, T[]>();
  const unknown: T[] = [];
  for (const item of scored) {
    const d = decadeOf(item.profile);
    if (d === null) unknown.push(item);
    else {
      const list = byDecade.get(d) || [];
      list.push(item);
      byDecade.set(d, list);
    }
  }
  // Historical intent: oldest decades first; otherwise newest first.
  const decades = Array.from(byDecade.keys()).sort((a, b) =>
    intent.era === "historical" ? a - b : b - a
  );

  const picked: T[] = [];
  const usedCategories = new Set<string>();
  let round = 0;
  while (picked.length < cap) {
    let progressed = false;
    for (const d of decades) {
      if (picked.length >= cap) break;
      const bucket = byDecade.get(d)!;
      if (!bucket.length) continue;
      // Prefer a profile whose category hasn't been picked yet this round.
      let idx = bucket.findIndex(
        (it) => !usedCategories.has(norm(it.profile.category))
      );
      if (idx === -1) idx = 0;
      const [item] = bucket.splice(idx, 1);
      picked.push(item);
      usedCategories.add(norm(item.profile.category));
      progressed = true;
    }
    // Undated profiles go last.
    if (!progressed) {
      while (picked.length < cap && unknown.length) {
        picked.push(unknown.shift()!);
      }
      break;
    }
    round++;
    if (round > 30) break; // safety
    usedCategories.clear();
  }
  return picked;
}

/**
 * Parse a birth (and death) year from Wikipedia description/excerpt text.
 *
 * Person-context only: years are accepted ONLY from
 * "(born ...)" / "(Month D, YYYY – ...)" / "(YYYY–YYYY)" lead patterns or a
 * loose "born YYYY". Date prefixes accept both "14 May 1904" and
 * "May 14, 1904" spellings — the old pattern missed the US spelling
 * (e.g. Hans Albert Einstein "(May 14, 1904 – July 26, 1973)" parsed as
 * undated). A bare year range is never taken from a work title: the
 * lifespan pattern must appear within the first 120 characters (the lead
 * "Name (dates) was a ..."), so a TV show's run "(2002–2012)" buried
 * later in the text is never misread as a lifespan.
 */
export function parseWikiYears(item: {
  description?: string | null;
  excerpt?: string | null;
}): { birthYear: number | null; deathYear: number | null } {
  const text = `${item.description || ""} ${item.excerpt || ""}`;
  // Day-month OR month-day date prefix, e.g. "14 May 1904" / "May 14, 1904".
  const DATE_PREFIX = String.raw`(?:(?:\d{1,2}\s+[A-Za-z]+|[A-Za-z]+\s+\d{1,2},?)\s+)?`;
  // 1. "(born 1993)" / "(born 17 September 1993)" / "(born May 14, 1904)"
  //    — birth only. Must come FIRST: a bare year range later in the text
  //    may belong to something else entirely (e.g. a TV show's run).
  const bornParen = text.match(new RegExp(`\\(\\s*born\\s+${DATE_PREFIX}(\\d{4})\\s*\\)`, "i"));
  if (bornParen) {
    const birth = parseInt(bornParen[1], 10);
    if (birth >= 1500 && birth <= 2026) return { birthYear: birth, deathYear: null };
  }
  // 2. Lifespan range "(1915–1983)" / "(9 January 1987 – 15 September 2006)"
  //    / "(May 14, 1904 – July 26, 1973)". Only when it appears early in
  //    the text (the lead "Name (dates) was a ...").
  //    (2026-11-25 accuracy audit) A year range is NOT always a lifespan:
  //    for office-holders the description often holds a TERM, e.g.
  //    "Member of the National Assembly of Pakistan from Chitral
  //    (2024–2029)" — reading that as "born 2024" put five politicians
  //    with unknown birth years into New Generation results. Two guards:
  //    (a) a range ending in a FUTURE year can never be a lifespan
  //    (a dead person's death year is in the past; a living person's
  //    range is open-ended), so discard the whole range, not just the
  //    end year; (b) a range inside a description that names an office
  //    (member of / assembly / parliament / ...) is a term, not a life —
  //    fall through to the "born" checks instead.
  const lifespan = text.match(
    new RegExp(`\\(\\s*${DATE_PREFIX}(\\d{4})\\s*[–—-]\\s*${DATE_PREFIX}(\\d{4})?\\s*\\)`)
  );
  if (lifespan && lifespan.index !== undefined && lifespan.index < 120) {
    const birth = parseInt(lifespan[1], 10);
    const death = lifespan[2] ? parseInt(lifespan[2], 10) : null;
    const descLen = (item.description || "").length;
    const inDescription = lifespan.index < descLen;
    const isTermRange =
      inDescription &&
      /member of|assembly|parliament|senator|minister|mayor|governor|council|representative/i.test(
        item.description || ""
      );
    const futureEnd = death !== null && death > 2026;
    if (birth >= 1500 && birth <= 2026 && !isTermRange && !futureEnd) {
      return { birthYear: birth, deathYear: death && death >= 1500 && death <= 2026 ? death : null };
    }
  }
  // 3. Loose "born YYYY" anywhere.
  const bornLoose = text.match(new RegExp(`\\bborn\\s+${DATE_PREFIX}(\\d{4})\\b`, "i"));
  if (bornLoose) {
    const birth = parseInt(bornLoose[1], 10);
    if (birth >= 1500 && birth <= 2026) return { birthYear: birth, deathYear: null };
  }
  return { birthYear: null, deathYear: null };
}

/** Era bucket for a Wikipedia item, from parsed years only (null = unknown). */
export function wikiEraBucket(item: {
  description?: string | null;
  excerpt?: string | null;
}): EraBucket | null {
  const { birthYear, deathYear } = parseWikiYears(item);
  if (birthYear === null && deathYear === null) return null;
  if (birthYear !== null && birthYear >= NEW_GENERATION_MIN_BIRTH_YEAR && !deathYear) return "new";
  if (birthYear !== null && birthYear >= MODERN_MIN_BIRTH_YEAR && !deathYear) return "modern";
  if (deathYear !== null || (birthYear !== null && birthYear < HISTORICAL_MAX_BIRTH_YEAR)) return "historical";
  return "established";
}

/** Normalize a person name for dedup: lowercase, drop parentheticals/punctuation. */
export function normalizeName(name: string): string {
  return (name || "")
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Slug form of a Wikipedia key: "Ronaldo_(Brazilian_footballer)" -> "ronaldo-(brazilian-footballer)". */
export function wikiKeyToSlug(key: string): string {
  return key.toLowerCase().replace(/_/g, "-");
}
