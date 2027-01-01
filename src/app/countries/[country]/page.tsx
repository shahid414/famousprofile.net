import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { getAllCountries, getProfilesByCountry } from "@/lib/data";
import { getCountryContent } from "@/lib/countryContent";
import { Profile } from "@/types";
import Breadcrumbs from "@/components/Breadcrumbs";
import RankedList from "@/components/RankedList";
import { zodiacSign } from "@/lib/profileSections";
import SearchBar from "@/components/SearchBar";
import { ThumbsUp } from "lucide-react";
import { demonymFor } from "@/lib/searchIntent";

interface Props {
  params: { country: string };
}

const SITE = "https://famousprofile-net.vercel.app";

function parseDate(d?: string): Date | null {
  const m = (d || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
}

function ageOn(birth: Date, end: Date): number {
  let age = end.getUTCFullYear() - birth.getUTCFullYear();
  if (
    end.getUTCMonth() < birth.getUTCMonth() ||
    (end.getUTCMonth() === birth.getUTCMonth() && end.getUTCDate() < birth.getUTCDate())
  )
    age--;
  return age;
}

function fmtDate(d: Date): string {
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function categoryLabel(slug: string): string {
  return slug
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export async function generateStaticParams() {
  return getAllCountries().map((c) => ({ country: c.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const current = getAllCountries().find((c) => c.slug === params.country);
  if (!current) return {};
  const profiles = getProfilesByCountry(params.country);
  const isHongKong = params.country === "hong-kong";
  const titleText = isHongKong
    ? "Celebrities Born In Hong Kong, China"
    : `Famous People from ${current.country} – Ages, Birthdays & Biographies`;
  const professions = Array.from(new Set(profiles.map((p) => categoryLabel(p.category)))).slice(0, 4);
  const descriptionText = isHongKong
    ? "Discover famous celebrities, actors, martial artists, and iconic figures born in Hong Kong, China. Explore detailed biographies, career achievements, and quick facts."
    : `${profiles.length} famous people from ${current.country} with ages, birthdays, birthplaces and biographies${professions.length ? ` — including ${professions.join(", ").toLowerCase()}` : ""}.`;
  const canonicalUrl = `${SITE}/countries/${params.country}`;
  const ogImage = profiles.find((p) => p.image)?.image;
  return {
    title: { absolute: titleText },
    description: descriptionText,
    openGraph: {
      title: titleText,
      description: descriptionText,
      url: canonicalUrl,
      ...(ogImage ? { images: [{ url: ogImage }] } : {}),
    },
    twitter: { title: titleText, description: descriptionText },
    alternates: { canonical: canonicalUrl },
  };
}

export default function CountryDetailPage({ params }: Props) {
  const current = getAllCountries().find((c) => c.slug === params.country);
  if (!current) notFound();

  const profiles = getProfilesByCountry(params.country);
  const content = getCountryContent(params.country);
  const isHongKong = params.country === "hong-kong";
  const now = new Date();
  const demonym = demonymFor(current.country);
  const hasDemonym =
    !isHongKong && !current.country.includes(",") && current.country !== "Ancient Greece";
  const heading = isHongKong
    ? "Celebrities Born In Hong Kong, China"
    : hasDemonym
      ? `Famous ${demonym} People`
      : `Famous People from ${current.country}`;
  const voteBanner = hasDemonym
    ? `Vote For Your Favourite ${demonym} Personality`
    : `Vote For Your Favourite Personality from ${current.country}`;

  const featured: Profile[] = (content?.featuredSlugs || [])
    .map((s) => profiles.find((p) => p.slug === s))
    .filter((p): p is Profile => Boolean(p));
  const featuredSlugs = new Set(featured.map((p) => p.slug));
  const ordered = [...featured, ...profiles.filter((p) => !featuredSlugs.has(p.slug))];

  const groups = new Map<string, Profile[]>();
  for (const p of ordered) {
    if (!groups.has(p.category)) groups.set(p.category, []);
    groups.get(p.category)!.push(p);
  }
  const groupList = Array.from(groups.entries()).sort((a, b) => b[1].length - a[1].length);

  const living = profiles.filter((p) => !p.deathDate && parseDate(p.birthDate));
  const byBirth = [...living].sort(
    (a, b) => parseDate(a.birthDate)!.getTime() - parseDate(b.birthDate)!.getTime()
  );
  const oldestLiving = byBirth[0];
  const youngestLiving = byBirth[byBirth.length - 1];
  const allByBirth = profiles
    .filter((p) => parseDate(p.birthDate))
    .sort((a, b) => parseDate(a.birthDate)!.getTime() - parseDate(b.birthDate)!.getTime());
  const oldestOverall = allByBirth[0];

  const faqs: { q: string; a: string }[] = [...(content?.faqs || [])];
  if (featured.length && faqs.length < 6) {
    faqs.push({
      q: `Who are the most famous people from ${current.country}?`,
      a: `Well-known personalities from ${current.country} documented on ProfileBook include ${featured.map((p) => p.name).join(", ")}. This is an editorial selection, not a popularity ranking.`,
    });
  }
  faqs.push({
    q: `How many famous people from ${current.country} are listed on ProfileBook?`,
    a: `ProfileBook currently lists ${profiles.length} personalities from ${current.country}, grouped by profession below. New verified profiles are added gradually.`,
  });
  if (groupList.length && faqs.length < 6) {
    faqs.push({
      q: `Which professions are represented among famous people from ${current.country}?`,
      a: `The profiles cover ${groupList.map(([c, list]) => `${categoryLabel(c).toLowerCase()} (${list.length})`).join(", ")}.`,
    });
  }
  if (youngestLiving && oldestLiving && youngestLiving.slug !== oldestLiving.slug) {
    faqs.push({
      q: `Who is the youngest and oldest living famous person from ${current.country} listed here?`,
      a: `The youngest living personality listed is ${youngestLiving.name}, born ${fmtDate(parseDate(youngestLiving.birthDate)!)}, age ${ageOn(parseDate(youngestLiving.birthDate)!, now)}. The oldest living is ${oldestLiving.name}, born ${fmtDate(parseDate(oldestLiving.birthDate)!)}, age ${ageOn(parseDate(oldestLiving.birthDate)!, now)}.`,
    });
  }

  const canonicalUrl = `${SITE}/countries/${params.country}`;
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": canonicalUrl,
        url: canonicalUrl,
        name: `Famous People from ${current.country}`,
        description: `${profiles.length} famous people from ${current.country} with ages, birthdays and biographies.`,
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: ordered.length,
          itemListElement: ordered.map((p, i) => ({
            "@type": "ListItem",
            position: i + 1,
            url: `${SITE}/people/${p.slug}`,
            name: p.name,
          })),
        },
      },
      ...(faqs.length
        ? [
            {
              "@type": "FAQPage",
              mainEntity: faqs.map((f) => ({
                "@type": "Question",
                name: f.q,
                acceptedAnswer: { "@type": "Answer", text: f.a },
              })),
            },
          ]
        : []),
    ],
  };

  return (
    <div className="space-y-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
      />

      {/* Search first: full-width bar + Advanced Search */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex-1 min-w-0">
          <SearchBar
            placeholder={`Search ${current.country} figures or any personality worldwide (e.g. Marie Curie, Messi)...`}
            size="large"
          />
        </div>
        <Link
          href="/search"
          className="shrink-0 text-base font-bold text-slate-900 dark:text-white border-b-[3px] border-[#bd0a20] pb-0.5 hover:text-[#bd0a20] transition-colors self-start sm:self-center"
        >
          Advanced Search
        </Link>
      </div>

      {/* Main keyword heading */}
      <h1 className="text-center font-serif text-4xl sm:text-5xl font-bold text-slate-900 dark:text-white pt-4 pb-2">
        {heading}
      </h1>

      {/* Top quick answer (only where curated for this country) */}
      {content?.topQuickAnswer && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 md:p-8 shadow-sm space-y-2">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">Quick Answer</h2>
          <p className="font-semibold text-slate-900 dark:text-white">
            {content.topQuickAnswer.q}
          </p>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
            {content.topQuickAnswer.a}
          </p>
        </section>
      )}

      {/* Vote banner */}
      <div className="bg-slate-100 dark:bg-slate-800/70 py-4 px-4 text-center">
        <p className="text-lg sm:text-xl font-bold text-slate-800 dark:text-slate-100">
          {voteBanner}
        </p>
      </div>

      {/* Honest ranking note */}
      <div className="bg-[#333333] dark:bg-slate-900 text-white px-4 py-3 flex items-start sm:items-center gap-2.5">
        <ThumbsUp className="w-5 h-5 shrink-0 text-[#e63946]" aria-hidden="true" />
        <p className="text-sm sm:text-base leading-snug">
          This is an editorial list of the {profiles.length} personalities from {current.country}{" "}
          documented on ProfileBook. Your votes are saved on your device only and do not change
          the order for other visitors.
        </p>
      </div>

      {/* Ranking methodology (only where curated for this country) */}
      {content?.rankingNote && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 md:p-8 shadow-sm space-y-2">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            How This List Is Ranked
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
            {content.rankingNote}
          </p>
        </section>
      )}

      {/* List heading: keeps H1 -> H2 -> H3 hierarchy */}
      <h2 className="text-2xl font-bold text-slate-900 dark:text-white pt-2">
        Top {profiles.length} {heading}
      </h2>

      {/* Profession navigation: chips jump to first entry of each profession */}
      {groupList.length > 1 && (
        <nav aria-label="Professions" className="flex gap-2 overflow-x-auto pb-1">
          {groupList.map(([cat, list]) => (
            <a
              key={cat}
              href={`#profession-${cat}`}
              className="shrink-0 px-3.5 py-1.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-400"
            >
              {categoryLabel(cat)} ({list.length})
            </a>
          ))}
        </nav>
      )}

      <RankedList
        showHeading={false}
        country={current.country}
        items={ordered.map((profile) => {
          const birth = parseDate(profile.birthDate);
          const death = parseDate(profile.deathDate);
          return {
            slug: profile.slug, name: profile.name, profession: profile.profession,
            category: profile.category, categoryLabel: categoryLabel(profile.category),
            birthdate: profile.birthDateDisplay || (birth ? fmtDate(birth) : ""),
            sunSign: zodiacSign(profile) || "",
            birthPlace: profile.birthPlace || "",
            died: profile.deathDateDisplay || (death ? fmtDate(death) : ""),
            bio: profile.bio || "",
            image: profile.image,
          };
        })}
      />


      {/* SEO content kept below the ranked list */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 md:p-8 shadow-sm space-y-3">
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
          About Famous People from {current.country}
        </h2>
        {content?.aboutSubheading && (
          <h3 className="font-semibold text-slate-900 dark:text-white">
            {content.aboutSubheading}
          </h3>
        )}
        {content ? (
          content.intro.map((para, i) => (
            <p key={i} className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
              {para}
            </p>
          ))
        ) : (
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
            {isHongKong
              ? "Explore curated profiles of iconic celebrities, actors, martial artists, and cultural icons born in Hong Kong, China."
              : `Explore curated profiles of prominent figures, leaders, athletes, and artists originating from or representing ${current.country}.`}
          </p>
        )}
        <p className="text-xs text-slate-500 dark:text-slate-400">
          <strong className="text-slate-900 dark:text-white">{profiles.length}</strong> profiles documented
        </p>
      </section>

      {/* Field-wise thematic headings with linked names (only where curated) */}
      {content?.fieldSections && content.fieldSections.length > 0 && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 md:p-8 shadow-sm space-y-5">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Famous {demonym} People by Field
          </h2>
          {content.fieldSections.map((section) => {
            const people = section.slugs
              .map((s) => profiles.find((p) => p.slug === s))
              .filter((p): p is Profile => Boolean(p));
            if (!people.length) return null;
            return (
              <div key={section.field} className="space-y-1">
                <h3 className="font-semibold text-slate-900 dark:text-white">
                  {section.field}:{" "}
                  {people.map((p, i) => (
                    <span key={p.slug}>
                      {i > 0 ? (i === people.length - 1 ? " and " : ", ") : ""}
                      <Link
                        href={`/people/${p.slug}`}
                        className="text-indigo-600 dark:text-indigo-400 hover:underline"
                      >
                        {p.name}
                      </Link>
                    </span>
                  ))}
                </h3>
                <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
                  {section.text}
                </p>
              </div>
            );
          })}
        </section>
      )}

      {/* External resources (only where curated for this country) */}
      {content?.externalLinks && content.externalLinks.length > 0 && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 md:p-8 shadow-sm space-y-3">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            External Resources
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
            Authoritative outside sources for learning more about {current.country} and its
            people. These links open in a new tab.
          </p>
          <ul className="text-sm sm:text-base space-y-2 list-disc pl-5">
            {content.externalLinks.map((link) => (
              <li key={link.href} className="text-slate-600 dark:text-slate-300">
                <a
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline"
                >
                  {link.label}
                </a>{" "}
                — {link.description}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Direct answers */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 md:p-8 shadow-sm space-y-3">
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
          Famous People from {current.country}: Quick Answers
        </h2>
        <ul className="text-sm sm:text-base text-slate-600 dark:text-slate-300 space-y-2 list-disc pl-5">
          <li>
            ProfileBook lists <strong>{profiles.length}</strong> famous people from {current.country}
            {groupList.length
              ? ` across ${groupList.length} profession ${groupList.length === 1 ? "group" : "groups"}: ${groupList.map(([c]) => categoryLabel(c)).join(", ")}.`
              : "."}
          </li>
          {featured.length > 0 && (
            <li>
              Featured personalities include{" "}
              {featured.map((p, i) => (
                <span key={p.slug}>
                  {i > 0 ? ", " : ""}
                  <Link href={`/people/${p.slug}`} className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline">
                    {p.name}
                  </Link>
                </span>
              ))}{" "}
              (editorial selection).
            </li>
          )}
          {youngestLiving && (
            <li>
              Youngest living listed:{" "}
              <Link href={`/people/${youngestLiving.slug}`} className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline">
                {youngestLiving.name}
              </Link>
              , born {fmtDate(parseDate(youngestLiving.birthDate)!)}, age {ageOn(parseDate(youngestLiving.birthDate)!, now)}.
            </li>
          )}
          {oldestLiving && oldestLiving.slug !== youngestLiving?.slug && (
            <li>
              Oldest living listed:{" "}
              <Link href={`/people/${oldestLiving.slug}`} className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline">
                {oldestLiving.name}
              </Link>
              , born {fmtDate(parseDate(oldestLiving.birthDate)!)}, age {ageOn(parseDate(oldestLiving.birthDate)!, now)}.
            </li>
          )}
          {oldestOverall && oldestOverall.deathDate && (
            <li>
              Earliest-born personality listed:{" "}
              <Link href={`/people/${oldestOverall.slug}`} className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline">
                {oldestOverall.name}
              </Link>
              , born {fmtDate(parseDate(oldestOverall.birthDate)!)}.
            </li>
          )}
          {content?.quickAnswers?.map((answer) => (
            <li key={answer}>{answer}</li>
          ))}
        </ul>
      </section>

      {faqs.length > 0 && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 md:p-8 shadow-sm space-y-4">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Frequently Asked Questions
          </h2>
          {faqs.map((f) => (
            <div key={f.q} className="space-y-1">
              <h3 className="font-semibold text-slate-900 dark:text-white">{f.q}</h3>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">{f.a}</p>
            </div>
          ))}
        </section>
      )}

      <Breadcrumbs
        items={[{ label: "Countries", href: "/countries" }, { label: current.country }]}
      />
    </div>
  );
}
