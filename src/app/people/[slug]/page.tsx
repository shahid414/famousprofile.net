import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import {
  getAllProfiles,
  getProfileBySlug,
  getCategoryBySlug,
  getRelatedProfiles,
  getFeaturedProfiles,
  countryToSlug,
} from "@/lib/data";
import { isFamousPersonality } from "@/lib/wikiFilter";
import {
  inferWikiCategoryCountry,
  selectCategoryRail,
  selectSameCountryRow,
} from "@/lib/relatedRow";
import Breadcrumbs from "@/components/Breadcrumbs";
import ProfileTabs from "@/components/ProfileTabs";
import {
  buildLocalFacts,
  buildLocalFaq,
  buildQuickAnswer,
  buildWikiFaq,
  formatProfileDate,
  keyWorksHeading,
  type ProfileFact,
  type ProfileWork,
} from "@/lib/profileSections";
import {
  fetchWikiBioSupplement,
  fetchWikidataEnrichment,
  wikiTitleFromSources,
} from "@/lib/profileEnrichment";
import SearchBar from "@/components/SearchBar";
import { Profile } from "@/types";

interface Props {
  params: {
    slug: string;
  };
}

interface WikiProfileData {
  title: string;
  description: string;
  extract: string;
  paragraphs: string[];
  image: string | null;
  imageCredit: string;
  sourceUrl: string;
  birthYear?: string;
  deathYear?: string;
  country?: string;
  profession?: string;
}

function titleCaseWord(w: string): string {
  return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
}

function stripDiacritics(s: string): string {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

// Normalize slug into candidate Wikipedia search titles.
// Words inside parentheses follow Wikipedia's disambiguator convention:
// only the first word is capitalized ("Ronaldo (Brazilian footballer)"),
// so the direct summary lookup succeeds instead of relying on search fallback.
function slugToTitle(slug: string): string {
  const clean = decodeURIComponent(slug).replace(/[-_]+/g, " ").trim();
  const openIdx = clean.indexOf("(");
  if (openIdx === -1) {
    return clean
      .split(" ")
      .map(titleCaseWord)
      .join(" ");
  }
  const before = clean.slice(0, openIdx).trim();
  const inside = clean.slice(openIdx + 1).replace(/\)/g, "").trim();
  const insideWords = inside.split(/\s+/).filter(Boolean);
  const insideTitled =
    insideWords.length > 0
      ? [
          titleCaseWord(insideWords[0]),
          ...insideWords.slice(1).map((w) => w.toLowerCase()),
        ].join(" ")
      : "";
  const beforeTitled = before
    .split(" ")
    .map(titleCaseWord)
    .join(" ");
  return `${beforeTitled} (${insideTitled})`;
}

// Same as slugToTitle, but with the parenthetical fully lowercased
// ("Fey (singer)", "Madonna (singer)"): some disambiguators are lowercase.
function slugToTitleLowerParen(slug: string): string {
  const clean = decodeURIComponent(slug).replace(/[-_]+/g, " ").trim();
  const openIdx = clean.indexOf("(");
  if (openIdx === -1) return slugToTitle(slug);
  const before = clean.slice(0, openIdx).trim();
  const inside = clean
    .slice(openIdx + 1)
    .replace(/\)/g, "")
    .trim()
    .toLowerCase();
  const beforeTitled = before
    .split(" ")
    .map(titleCaseWord)
    .join(" ");
  return `${beforeTitled} (${inside})`;
}

// Server-side Wikipedia fetcher with 24-hour cache (ISR) and search fallback
async function fetchWikiProfile(slug: string): Promise<WikiProfileData | null> {
  const candidate = slugToTitle(slug);
  const userAgent = "ProfileBookApp/1.0 (https://profilebook.org; contact@profilebook.org)";

  // Fetch one REST summary; returns null on non-OK status.
  async function fetchSummary(title: string): Promise<any | null> {
    try {
      const res = await fetch(
        `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`,
        {
          headers: { "User-Agent": userAgent, Accept: "application/json" },
          next: { revalidate: 86400 }, // 24-hour ISR cache
        }
      );
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  }

  try {
    // 1. Fetch REST summary with resilient search fallback.
    // Try both parenthetical casings: "Ronaldo (Brazilian footballer)"
    // and "Fey (singer)".
    let summary: any = await fetchSummary(candidate);
    if (!summary && candidate !== slugToTitleLowerParen(slug)) {
      summary = await fetchSummary(slugToTitleLowerParen(slug));
    }

    if (!summary) {
      // Fallback: search Wikipedia REST API and accept ONLY a result that
      // actually matches this slug (exact key, or diacritic-insensitive
      // title match). Never render the top hit blindly — it may be a
      // different person with a similar name.
      const searchRes = await fetch(
        `https://en.wikipedia.org/w/rest.php/v1/search/page?q=${encodeURIComponent(candidate)}&limit=5`,
        {
          headers: { "User-Agent": userAgent, Accept: "application/json" },
          next: { revalidate: 86400 },
        }
      );
      if (searchRes.ok) {
        const searchJson = await searchRes.json();
        const pages: any[] = searchJson.pages || [];
        const normSlug = slug.toLowerCase();
        const normCandidate = stripDiacritics(candidate.toLowerCase());
        const match = pages.find((p) => {
          const keySlug = (p.key || "").toLowerCase().replace(/_/g, "-");
          if (keySlug === normSlug) return true;
          const titleNorm = stripDiacritics(
            (p.title || "").toLowerCase().replace(/_/g, " ")
          );
          return titleNorm === normCandidate;
        });
        if (match?.key) {
          summary = await fetchSummary(match.key);
        }
      }
    }

    if (!summary) return null;

    // Filter disambiguation or empty articles. The length guard lives on
    // the FULL lead extract below, not on the summary: a stub article can
    // have a 33-character summary ("Pablo Santos (9 January 1987 – 15
    // September 2006) was a Mexican actor.") yet still be a real person
    // with a renderable page. Rejecting on summary length produced 404s
    // for links our own search had just emitted.
    if (summary.type === "disambiguation" || !summary.extract) {
      return null;
    }

    const title = summary.title || candidate;
    const description = summary.description || "Notable Public Figure";
    const image = summary.originalimage?.source || summary.thumbnail?.source || null;
    const sourceUrl =
      summary.content_urls?.desktop?.page ||
      `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/\s+/g, "_"))}`;

    // 2. Fetch full lead section extract from MediaWiki Action API
    let fullExtract = summary.extract;
    try {
      const actionRes = await fetch(
        `https://en.wikipedia.org/w/api.php?action=query&prop=extracts&exintro=1&explaintext=1&titles=${encodeURIComponent(
          title
        )}&format=json`,
        {
          headers: { "User-Agent": userAgent, Accept: "application/json" },
          next: { revalidate: 86400 },
        }
      );

      if (actionRes.ok) {
        const actionData = await actionRes.json();
        const pages = actionData.query?.pages;
        if (pages) {
          const firstPage = Object.values(pages)[0] as any;
          if (firstPage?.extract && firstPage.extract.length > fullExtract.length) {
            fullExtract = firstPage.extract;
          }
        }
      }
    } catch (e) {
      // Fallback gracefully to summary.extract
    }

    // Thin-article guard on the full lead text (not the summary): reject
    // only near-empty articles. A one-sentence stub still renders a real
    // page (hero, quick facts, FAQs, related profiles).
    if (!fullExtract || fullExtract.length < 40) {
      return null;
    }

    // Person check on the FULL lead, not only the REST summary: some
    // real profiles (e.g. Angela Merkel, description "Chancellor of
    // Germany from 2005 to 2021") have no profession keyword or birth
    // date in the summary extract, so filtering there 404'd pages our
    // own search had just emitted. The full lead carries the birth
    // date / bio signals the filter needs.
    if (
      !isFamousPersonality({
        title,
        description: summary.description,
        excerpt: fullExtract,
      })
    ) {
      return null;
    }

    // Split into clean paragraphs
    const paragraphs = fullExtract
      .split(/\n\s*\n/)
      .map((p: string) => p.trim())
      .filter((p: string) => p.length > 40);

    // Parse born / died from description or extract (e.g. "born 1985", "(1879–1955)")
    let birthYear: string | undefined;
    let deathYear: string | undefined;
    const datesMatch = fullExtract.match(/\((?:born\s+)?(\d{1,2}\s+\w+\s+)?(\d{4})(?:\s*[–-]\s*(\d{1,2}\s+\w+\s+)?(\d{4}))?\)/i);
    if (datesMatch) {
      birthYear = datesMatch[2];
      deathYear = datesMatch[4];
    }

    return {
      title,
      description,
      extract: fullExtract,
      paragraphs: paragraphs.length > 0 ? paragraphs : [summary.extract],
      image,
      imageCredit: "Wikimedia Commons / ProfileBook Knowledge Archive",
      sourceUrl,
      birthYear,
      deathYear,
    };
  } catch (error) {
    console.error(`Failed to fetch Wikipedia profile for ${slug}:`, error);
    return null;
  }
}


/* ---------- Profile detail presentation helpers (existing data only) ---------- */

function profileInitials(fullName: string): string {
  const parts = fullName.replace(/\(.*?\)/g, "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function hasUsableImage(image?: string | null): image is string {
  return Boolean(
    image && image.trim() !== "" && !image.endsWith("placeholder.svg")
  );
}

function PortraitImage({
  name,
  image,
  priority = false,
  sizes,
}: {
  name: string;
  image?: string | null;
  priority?: boolean;
  sizes: string;
}) {
  if (!hasUsableImage(image)) {
    return (
      <div className="pb-profile-initials" aria-label={name} role="img">
        {profileInitials(name)}
      </div>
    );
  }
  return <Image src={image} alt={name} fill sizes={sizes} priority={priority} />;
}

function FactsPanel({ facts }: { facts: ProfileFact[] }) {
  const visible = facts.filter((f) => f.value && f.value.trim() !== "");
  if (visible.length === 0) return null;
  return (
    <div className="pb-profile-facts" id="facts">
      <h2 className="pb-profile-facts-heading">Facts</h2>
      <dl>
        {visible.map((fact) => (
          <div key={fact.label}>
            <dt>{fact.label}</dt>
            <dd>{fact.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function yearsMeta(profile: Profile): string {
  const yr = (d?: string) => { const m = (d || "").match(/^(-?\d{1,4})/); if (!m) return ""; const y = parseInt(m[1], 10); return y < 0 ? `${Math.abs(y)} BCE` : String(y); };
  const birthYear = yr(profile.birthDate);
  if (profile.deathDate) {
    const deathYear = yr(profile.deathDate);
    return birthYear ? `${birthYear} \u2013 ${deathYear}` : deathYear;
  }
  return birthYear ? `b. ${birthYear}` : "";
}

function FeatureCard({ profile }: { profile: Profile }) {
  const meta = [profile.profession, yearsMeta(profile)].filter(Boolean).join(" \u00b7 ");
  return (
    <Link href={`/people/${profile.slug}`} className="pb-profile-feature">
      <span className="pb-profile-feature-img" style={{ display: "block" }}>
        <PortraitImage name={profile.name} image={profile.image} sizes="300px" />
      </span>
      <span className="pb-profile-feature-caption" style={{ display: "block" }}>
        <span className="pb-profile-feature-title">{profile.name}</span>
        {meta && <span className="pb-profile-feature-meta">{meta}</span>}
      </span>
    </Link>
  );
}

function RelatedStrip({ profiles }: { profiles: Profile[] }) {
  if (profiles.length === 0) return null;
  return (
    <section className="pb-profile-strip" id="related">
      <h2>Related Profiles</h2>
      <div className="pb-profile-strip-row">
        {profiles.map((rel) => {
          const meta = [rel.profession, rel.country, yearsMeta(rel)]
            .filter(Boolean)
            .join(" \u00b7 ");
          return (
            <Link key={rel.slug} href={`/people/${rel.slug}`} className="pb-profile-strip-card">
              <span className="pb-profile-strip-img" style={{ display: "block" }}>
                <PortraitImage name={rel.name} image={rel.image} sizes="145px" />
              </span>
              <span className="pb-profile-strip-name">{rel.name}</span>
              {meta && <span className="pb-profile-strip-meta">{meta}</span>}
            </Link>
          );
        })}
      </div>
    </section>
  );
}

/* Bottom related-profiles row + right rail: same-country only.
   Selection logic lives in @/lib/relatedRow — explicit related (same
   country only) -> same category + same country -> same country other
   categories -> stop. Other-country profiles are never used to fill
   the line, so thin countries show a shorter same-country row. */

function FaqPanel({ faq }: { faq: { q: string; a: string }[] }) {
  if (!faq || faq.length === 0) return null;
  return (
    <section className="pb-profile-panel pb-profile-faq" id="faq">
      <h2>Frequently Asked Questions</h2>
      {faq.map((item, idx) => (
        <details key={idx} open={idx === 0}>
          <summary>{item.q}</summary>
          <p>{item.a}</p>
        </details>
      ))}
    </section>
  );
}

function WorksPanel({
  heading,
  works,
  name,
}: {
  heading: string;
  works: ProfileWork[];
  name: string;
}) {
  return (
    <section className="pb-profile-panel" id="works">
      <h2>{heading}</h2>
      {works.length > 0 ? (
        works.map((work, idx) => (
          <div className="pb-profile-work-row" key={idx}>
            <span className="pb-profile-year">{work.year ?? ""}</span>
            <span className="pb-profile-work-title">{work.title}</span>
          </div>
        ))
      ) : (
        <p className="pb-profile-empty-note">
          No verified key works listed yet for {name}.
        </p>
      )}
    </section>
  );
}

function AwardsPanel({ awards, name }: { awards: string[]; name: string }) {
  return (
    <section className="pb-profile-panel" id="awards">
      <h2>Major Awards &amp; Honors</h2>
      {awards.length > 0 ? (
        <ul className="pb-profile-awards">
          {awards.map((award, idx) => (
            <li key={idx}>{award}</li>
          ))}
        </ul>
      ) : (
        <p className="pb-profile-empty-note">
          No verified awards listed yet for {name}.
        </p>
      )}
    </section>
  );
}

// Static generation params for all pre-curated profiles
export async function generateStaticParams() {
  const profiles = getAllProfiles();
  return profiles.map((p) => ({
    slug: p.slug,
  }));
}

// Dynamic SEO Metadata Generator
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const localProfile = getProfileBySlug(params.slug);

  if (localProfile) {
    const description = buildQuickAnswer(localProfile).slice(0, 158);

    return {
      title: `${localProfile.name} – Age, Birthday, Biography & Facts`,
      description,
      alternates: {
        canonical: `https://famousprofile-net.vercel.app/people/${localProfile.slug}`,
      },
      openGraph: {
        title: `${localProfile.name} | ProfileBook`,
        description,
        type: "profile",
        url: `https://famousprofile-net.vercel.app/people/${localProfile.slug}`,
        images: localProfile.image ? [{ url: localProfile.image, alt: `${localProfile.name}, ${localProfile.profession} from ${localProfile.country}` }] : [],
      },
      twitter: {
        card: "summary_large_image",
        title: `${localProfile.name} | ProfileBook`,
        description,
      },
      robots: {
        index: true,
        follow: true,
      },
    };
  }

  // Check Wikipedia live for dynamic personality URL
  const wiki = await fetchWikiProfile(params.slug);
  if (!wiki) {
    return {
      title: "Profile Not Found | ProfileBook",
      robots: { index: false, follow: false },
    };
  }

  const title = `${wiki.title} - Biography, Career & Facts`;
  const description = `${wiki.title} (${wiki.description}). Comprehensive biographical timeline, career highlights, achievements, and facts on ProfileBook.`.slice(0, 158);

  return {
    title: `${wiki.title} - Biography, Career & Facts`,
    description,
    alternates: {
      canonical: `https://famousprofile-net.vercel.app/people/${params.slug}`,
    },
    openGraph: {
      title: `${wiki.title} | ProfileBook`,
      description,
      type: "profile",
      url: `https://famousprofile-net.vercel.app/people/${params.slug}`,
      images: wiki.image ? [{ url: wiki.image, alt: wiki.title }] : [],
    },
    twitter: {
      card: "summary_large_image",
      title: `${wiki.title} | ProfileBook`,
      description,
    },
    robots: {
      index: true,
      follow: true,
    },
  };
}

export default async function UniversalPersonPage({ params }: Props) {
  const localProfile = getProfileBySlug(params.slug);

  // SCENARIO 1: Published Local Directory Profile (Curated with complete assets)
  if (localProfile) {
    const category = getCategoryBySlug(localProfile.category);
    const explicitRelated = getRelatedProfiles(localProfile.related);
    const relatedSlugs = new Set(explicitRelated.map((p) => p.slug));
    // Right rail: same category AND same country only.
    const categoryPeers = selectCategoryRail({
      category: localProfile.category,
      country: localProfile.country,
      pool: getAllProfiles(),
      hardExclude: new Set([localProfile.slug, ...Array.from(relatedSlugs)]),
    });
    // Bottom row: same-country personalities only (target 8, shorter
    // for thin countries), skipping right-rail duplicates unless
    // needed to reach the target.
    const relatedProfiles = selectSameCountryRow({
      explicit: explicitRelated,
      category: localProfile.category,
      country: localProfile.country,
      pool: getAllProfiles(),
      featured: getFeaturedProfiles(8),
      hardExclude: new Set([localProfile.slug]),
      softExclude: new Set(categoryPeers.map((p) => p.slug)),
    });
    const isDeceased = Boolean(localProfile.deathDate);

    // Section enrichment, only where local data is missing/thin:
    // thin bios (<400 chars) get a short Wikipedia summary supplement
    // for the exact article in the profile's own sources; profiles
    // with no local awards check Wikidata P166. Cached 24h, and any
    // failure falls back to local data alone.
    const wikiTitle = wikiTitleFromSources(localProfile.sources);
    const bioSupplement =
      wikiTitle && localProfile.bio.length < 400
        ? await fetchWikiBioSupplement(wikiTitle)
        : null;
    let awards = localProfile.awards || [];
    if (awards.length === 0 && wikiTitle) {
      const enrichment = await fetchWikidataEnrichment(wikiTitle);
      if (enrichment && enrichment.awards.length > 0) {
        awards = enrichment.awards;
      }
    }
    const profileFaq = buildLocalFaq(localProfile, awards);

    // Schema.org Person JSON-LD
    const personJsonLd = {
      "@context": "https://schema.org",
      "@type": "Person",
      name: localProfile.name,
      alternateName: localProfile.nickname,
      jobTitle: localProfile.profession,
      description: localProfile.bio,
      ...(localProfile.image ? { image: localProfile.image } : {}),
      birthDate: localProfile.birthDate,
      ...(localProfile.deathDate ? { deathDate: localProfile.deathDate } : {}),
      birthPlace: {
        "@type": "Place",
        name: localProfile.birthPlace,
      },
      nationality: {
        "@type": "Country",
        name: localProfile.country,
      },
      knowsLanguage: localProfile.languages,
      sameAs: localProfile.sources,
      mainEntityOfPage: `https://famousprofile-net.vercel.app/people/${localProfile.slug}`,
    };

    // BreadcrumbList JSON-LD
    const breadcrumbsJsonLd = {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "Home",
          item: "https://famousprofile-net.vercel.app",
        },
        {
          "@type": "ListItem",
          position: 2,
          name: "Famous Personalities",
          item: "https://famousprofile-net.vercel.app/people",
        },
        ...(category
          ? [
              {
                "@type": "ListItem",
                position: 3,
                name: category.title,
                item: `https://famousprofile-net.vercel.app/category/${category.slug}`,
              },
              {
                "@type": "ListItem",
                position: 4,
                name: localProfile.name,
                item: `https://famousprofile-net.vercel.app/people/${localProfile.slug}`,
              },
            ]
          : [
              {
                "@type": "ListItem",
                position: 3,
                name: localProfile.name,
                item: `https://famousprofile-net.vercel.app/people/${localProfile.slug}`,
              },
            ]),
      ],
    };

    // FAQPage JSON-LD
    const faqJsonLd =
      profileFaq.length > 0
        ? {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: profileFaq.map((item) => ({
              "@type": "Question",
              name: item.q,
              acceptedAnswer: {
                "@type": "Answer",
                text: item.a,
              },
            })),
          }
        : null;

    return (
      <article className="pb-profile">
        {/* Structured Data Schemas */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd) }}
        />
        {faqJsonLd && (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
          />
        )}

        <Breadcrumbs
          items={[
            { label: "People", href: "/people" },
            ...(category
              ? [{ label: category.title, href: `/category/${category.slug}` }]
              : []),
            { label: localProfile.name },
          ]}
        />

        <header className="pb-profile-head">
          <h1>
            {localProfile.name}{" "}
            <span className="pb-profile-section-word">Biography</span>
          </h1>
          <p className="pb-profile-subtitle">
            {localProfile.profession}
            {localProfile.country && (
              <>
                <span className="pb-profile-dot" aria-hidden="true">•</span>
                {localProfile.country}
              </>
            )}
            {localProfile.nickname && (
              <>
                <span className="pb-profile-dot" aria-hidden="true">•</span>
                &ldquo;{localProfile.nickname}&rdquo;
              </>
            )}
          </p>
          <p className="pb-profile-quick-answer"><strong>{buildQuickAnswer(localProfile)}</strong></p>
        </header>

        <ProfileTabs
          items={[
            { label: "Biography", href: "#biography" },
            { label: "Facts", href: "#facts" },
            { label: "Key Works", href: "#works" },
            { label: "Awards", href: "#awards" },
            { label: "FAQ", href: "#faq" },
            ...(relatedProfiles.length > 0
              ? [{ label: "Related Profiles", href: "#related" }]
              : []),
          ]}
        />

        <div className="pb-profile-search">
          <span className="pb-profile-search-label">Explore another personality</span>
          <SearchBar
            placeholder="Search any personality worldwide (e.g. Messi, Marie Curie, Einstein)..."
            size="compact"
          />
        </div>

        <div className="pb-profile-grid">
          <aside className="pb-profile-left">
            <div className="pb-profile-split">
              <div className="pb-profile-portrait">
                <PortraitImage
                  name={`${localProfile.name}, ${localProfile.profession} from ${localProfile.country}`}
                  image={localProfile.image}
                  priority
                  sizes="135px"
                />
              </div>
              <FactsPanel
                facts={buildLocalFacts(localProfile, category?.title)}
              />
            </div>
            {localProfile.imageCredit && (
              <p className="pb-profile-credit">Image: {localProfile.imageCredit}</p>
            )}

          </aside>

          <div className="pb-profile-center">
            <section className="pb-profile-panel" id="biography">
              <h2>Who is {localProfile.name}?</h2>
              <p>{localProfile.bio}</p>
              {localProfile.earlyLife && (<><h3>Early Life and Education</h3><p>{localProfile.earlyLife}</p></>)}
              {localProfile.career && (<><h3>Career and Achievements</h3><p>{localProfile.career}</p></>)}
              {bioSupplement && (
                <>
                  <p>{bioSupplement.text}</p>
                  <p className="pb-profile-attribution">
                    Additional biographical summary from{" "}
                    <a
                      href={bioSupplement.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Wikipedia
                    </a>{" "}
                    (CC BY-SA 4.0).
                  </p>
                </>
              )}
            </section>

            <WorksPanel
              heading={keyWorksHeading(localProfile.category)}
              works={localProfile.famousWorks || []}
              name={localProfile.name}
            />

            <AwardsPanel awards={awards} name={localProfile.name} />

            <FaqPanel faq={profileFaq} />

            {localProfile.sources && localProfile.sources.length > 0 && (
              <section className="pb-profile-panel">
                <h2>Verified Public Citations &amp; Sourcing</h2>
                <ul className="pb-profile-sources">
                  {localProfile.sources.map((src, idx) => (
                    <li key={idx}>
                      <a href={src} target="_blank" rel="noopener noreferrer">
                        {src}
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>

          <aside className="pb-profile-rail">
            {categoryPeers.length > 0 && (
              <>
                <h2>
                  More in <span>{category ? category.title : localProfile.category}</span>
                </h2>
                {categoryPeers.map((peer) => (
                  <FeatureCard key={peer.slug} profile={peer} />
                ))}
              </>
            )}
            <div className="pb-profile-rail-links">
              <h2>
                Explore <span>ProfileBook</span>
              </h2>
              {category && (
                <Link href={`/category/${category.slug}`}>{category.title}</Link>
              )}
              {localProfile.country && (
                <Link href={`/countries/${countryToSlug(localProfile.country)}`}>
                  Famous people from {localProfile.country}
                </Link>
              )}
              <Link href="/people">All Famous Personalities</Link>
              <Link href="/countries">Browse by Country</Link>
            </div>
          </aside>
        </div>

        <RelatedStrip profiles={relatedProfiles} />

        <section className="pb-profile-bottom-search">
          <h2>Looking for Another Figure or Personality?</h2>
          <p>
            Instant live search across our directory and millions of English
            Wikipedia articles.
          </p>
          <div className="pb-profile-search-wrap">
            <SearchBar
              placeholder="Type any name (e.g. Cristiano Ronaldo, Steve Jobs, Newton)..."
              size="large"
            />
          </div>
        </section>
      </article>
    );
  }

  // SCENARIO 2: Dynamic Server-Rendered Wikipedia Personality Profile
  const wiki = await fetchWikiProfile(params.slug);

  if (!wiki) {
    notFound();
  }

  // Bottom row: same-country local personalities only, using the
  // category/country inferred from the Wikipedia description. If the
  // country cannot be verified from the description/first sentence,
  // inferred.country is undefined and no row is shown (never a
  // guessed other-country row).
  const inferred = inferWikiCategoryCountry(wiki);
  const wikiNameKey = stripDiacritics(wiki.title.toLowerCase()).trim();
  const relatedPersonalities = selectSameCountryRow({
    category: inferred.category,
    country: inferred.country,
    pool: getAllProfiles(),
    featured: getFeaturedProfiles(8),
    hardExclude: new Set([
      params.slug,
      ...getAllProfiles()
        .filter(
          (p) => stripDiacritics(p.name.toLowerCase()).trim() === wikiNameKey
        )
        .map((p) => p.slug),
    ]),
  });

  // Wikidata enrichment (works P800/P1686, awards P166, facts) for
  // the exact Wikipedia article; cached 24h, graceful fallback to
  // description-only facts when unavailable.
  const enrichment = await fetchWikidataEnrichment(wiki.title);
  const wikiWorks = enrichment?.works || [];
  const wikiAwards = enrichment?.awards || [];
  const wikiBorn = enrichment?.born || wiki.birthYear;
  const wikiDied = enrichment?.died || wiki.deathYear;
  const wikiCountry =
    enrichment && enrichment.countries.length > 0
      ? enrichment.countries.join(", ")
      : inferred.country;

  // FAQs generated only from verified facts shown on this page; the
  // same array drives the visible FAQ and the FAQPage schema.
  const wikiFaqs = buildWikiFaq({
    name: wiki.title,
    description: wiki.description,
    born: wikiBorn,
    died: wikiDied,
    birthplace: enrichment?.birthplace,
    country:
      enrichment && enrichment.countries.length > 0
        ? enrichment.countries[enrichment.countries.length - 1]
        : inferred.country,
    works: wikiWorks,
    awards: wikiAwards,
  });

  // Schema.org Person JSON-LD for Wikipedia personalities
  const wikiPersonJsonLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: wiki.title,
    jobTitle: wiki.description,
    description: wiki.extract.slice(0, 300),
    ...(wiki.image ? { image: wiki.image } : {}),
    ...(wiki.birthYear ? { birthDate: wiki.birthYear } : {}),
    ...(wiki.deathYear ? { deathDate: wiki.deathYear } : {}),
    sameAs: [wiki.sourceUrl],
    mainEntityOfPage: `https://famousprofile-net.vercel.app/people/${params.slug}`,
  };

  // BreadcrumbList JSON-LD
  const wikiBreadcrumbsJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: "https://famousprofile-net.vercel.app",
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Famous Personalities",
        item: "https://famousprofile-net.vercel.app/people",
      },
      {
        "@type": "ListItem",
        position: 3,
        name: wiki.title,
        item: `https://famousprofile-net.vercel.app/people/${params.slug}`,
      },
    ],
  };

  // FAQPage JSON-LD
  const wikiFaqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: wikiFaqs.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.a,
      },
    })),
  };

  return (
    <article className="pb-profile">
      {/* Structured Data Schemas */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(wikiPersonJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(wikiBreadcrumbsJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(wikiFaqJsonLd) }}
      />

      <Breadcrumbs items={[{ label: "People", href: "/people" }, { label: wiki.title }]} />

      <header className="pb-profile-head">
        <h1>
          {wiki.title} <span className="pb-profile-section-word">Biography</span>
        </h1>
        <p className="pb-profile-subtitle">{wiki.description}</p>
      </header>

      <ProfileTabs
        items={[
          { label: "Biography", href: "#biography" },
          { label: "Facts", href: "#facts" },
          { label: "Key Works", href: "#works" },
          { label: "Awards", href: "#awards" },
          { label: "FAQ", href: "#faq" },
          ...(relatedPersonalities.length > 0
            ? [{ label: "Related Profiles", href: "#related" }]
            : []),
        ]}
      />

      <div className="pb-profile-search">
        <span className="pb-profile-search-label">Explore another personality</span>
        <SearchBar
          placeholder="Search any personality worldwide (e.g. Cristiano Ronaldo, Messi, Marie Curie)..."
          size="compact"
        />
      </div>

      <div className="pb-profile-grid">
        <aside className="pb-profile-left">
          <div className="pb-profile-split">
            <div className="pb-profile-portrait">
              <PortraitImage name={wiki.title} image={wiki.image} priority sizes="135px" />
            </div>
            <FactsPanel
              facts={[
                { label: "Name", value: wiki.title },
                { label: "Profession", value: wiki.description },
                ...(enrichment && enrichment.occupations.length > 0
                  ? [
                      {
                        label: "Occupation",
                        value: enrichment.occupations
                          .map((o) => o.charAt(0).toUpperCase() + o.slice(1))
                          .join(", "),
                      },
                    ]
                  : []),
                ...(wikiBorn
                  ? [{ label: wikiDied ? "Born" : "Birth Date", value: wikiBorn }]
                  : []),
                ...(wikiDied ? [{ label: "Died", value: wikiDied }] : []),
                ...(enrichment?.birthplace
                  ? [{ label: "Birthplace", value: enrichment.birthplace }]
                  : []),
                ...(wikiCountry ? [{ label: "Country", value: wikiCountry }] : []),
                ...(enrichment && enrichment.languages.length > 0
                  ? [
                      {
                        label: "Languages",
                        value: enrichment.languages
                          .map((l) => l.charAt(0).toUpperCase() + l.slice(1))
                          .join(", "),
                      },
                    ]
                  : []),
              ]}
            />
          </div>
          <p className="pb-profile-credit">Image: {wiki.imageCredit}</p>
        </aside>

        <div className="pb-profile-center">
          <section className="pb-profile-panel" id="biography">
            <h2>Biography &amp; Career Highlights</h2>
            {wiki.paragraphs.map((paragraph: string, idx: number) => (
              <p key={idx}>{paragraph}</p>
            ))}
          </section>

          <WorksPanel
            heading={keyWorksHeading(inferred.category)}
            works={wikiWorks}
            name={wiki.title}
          />

          <AwardsPanel awards={wikiAwards} name={wiki.title} />

          <FaqPanel faq={wikiFaqs} />

          <section className="pb-profile-panel">
            <h2>ProfileBook Knowledge Sources &amp; Licensing Compliance</h2>
            <p>
              Biographical facts, career achievements, and background for{" "}
              <strong>{wiki.title}</strong> are compiled from verified open
              knowledge repositories (English MediaWiki API) and rendered using
              ProfileBook UI. Text is distributed under the{" "}
              <a
                href="https://creativecommons.org/licenses/by-sa/4.0/"
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: "#e63946", textDecoration: "underline" }}
              >
                Creative Commons Attribution-ShareAlike 4.0 International License
                (CC BY-SA 4.0)
              </a>
              . All trademarks and media copyrights belong to their respective
              copyright holders.
            </p>
            <ul className="pb-profile-sources">
              <li>
                <a href={wiki.sourceUrl} target="_blank" rel="noopener noreferrer">
                  {wiki.sourceUrl}
                </a>
              </li>
              {enrichment && (
                <li>
                  <a
                    href={`https://www.wikidata.org/wiki/${enrichment.qid}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {`https://www.wikidata.org/wiki/${enrichment.qid}`}
                  </a>
                </li>
              )}
              <li>
                <Link href="/attribution-policy">Attribution Policy</Link>
              </li>
            </ul>
          </section>
        </div>

        <aside className="pb-profile-rail">
          <h2>
            Explore <span>ProfileBook</span>
          </h2>
          <div className="pb-profile-rail-links">
            <p className="pb-profile-rail-note">
              Browse curated profiles of famous people from every industry
              worldwide.
            </p>
            <Link href="/people">All Famous Personalities</Link>
            <Link href="/countries">Browse by Country</Link>
            <Link href="/attribution-policy">Attribution Policy</Link>
          </div>
        </aside>
      </div>

      <RelatedStrip profiles={relatedPersonalities} />

      <section className="pb-profile-bottom-search">
        <h2>Search Another Famous Personality</h2>
        <p>Instant dual lookup across our directory and open knowledge records.</p>
        <div className="pb-profile-search-wrap">
          <SearchBar
            placeholder="Search figures (e.g. Cristiano Ronaldo, Steve Jobs, Elon Musk, Marie Curie)..."
            size="large"
          />
        </div>
      </section>
    </article>
  );
}
