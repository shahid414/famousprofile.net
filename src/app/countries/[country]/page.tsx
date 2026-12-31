import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { getAllCountries, getProfilesByCountry } from "@/lib/data";
import { getCountryContent } from "@/lib/countryContent";
import { Profile } from "@/types";
import Breadcrumbs from "@/components/Breadcrumbs";
import ProfileCard from "@/components/ProfileCard";
import SearchBar from "@/components/SearchBar";
import { MapPin, Users, Sparkles } from "lucide-react";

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

  const faqs: { q: string; a: string }[] = [];
  if (featured.length) {
    faqs.push({
      q: `Who are the most famous people from ${current.country}?`,
      a: `Well-known personalities from ${current.country} documented on ProfileBook include ${featured.map((p) => p.name).join(", ")}. This is an editorial selection, not a popularity ranking.`,
    });
  }
  faqs.push({
    q: `How many famous people from ${current.country} are listed on ProfileBook?`,
    a: `ProfileBook currently lists ${profiles.length} personalities from ${current.country}, grouped by profession below. New verified profiles are added gradually.`,
  });
  if (groupList.length) {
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
    <div className="space-y-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
      />
      <Breadcrumbs
        items={[{ label: "Countries", href: "/countries" }, { label: current.country }]}
      />

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 md:p-10 shadow-sm relative">
        <div className="space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400 text-xs font-semibold">
            <MapPin className="w-3.5 h-3.5" />
            <span>Country Archive</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white">
            {isHongKong ? "Celebrities Born In Hong Kong, China" : `Famous People from ${current.country}`}
          </h1>
          {content ? (
            content.intro.map((para, i) => (
              <p key={i} className="text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-3xl">
                {para}
              </p>
            ))
          ) : (
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-2xl">
              {isHongKong
                ? "Explore curated profiles of iconic celebrities, actors, martial artists, and cultural icons born in Hong Kong, China."
                : `Explore curated profiles of prominent figures, leaders, athletes, and artists originating from or representing ${current.country}.`}
            </p>
          )}
          <div className="pt-2 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Users className="w-4 h-4 text-slate-400" />
            <span>
              <strong className="text-slate-900 dark:text-white">{profiles.length}</strong> profiles documented
            </span>
          </div>
        </div>
      </div>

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
        </ul>
      </section>

      {/* Profession navigation */}
      {groupList.length > 1 && (
        <nav aria-label="Professions" className="flex gap-2 overflow-x-auto pb-1">
          {groupList.map(([cat, list]) => (
            <a
              key={cat}
              href={`#${cat}`}
              className="shrink-0 px-3.5 py-1.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-400"
            >
              {categoryLabel(cat)} ({list.length})
            </a>
          ))}
        </nav>
      )}

      <div className="bg-gradient-to-r from-indigo-50/70 via-white to-purple-50/70 dark:from-indigo-950/30 dark:via-slate-900 dark:to-purple-950/30 border border-indigo-100 dark:border-indigo-900/40 rounded-2xl p-4 sm:p-5 shadow-sm space-y-2">
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
            Search Personalities from {current.country} or Live Wikipedia
          </span>
          <span className="text-[11px] text-indigo-600 dark:text-indigo-400 font-medium hidden sm:inline">
            Direct &amp; Live Wiki Dual Search
          </span>
        </div>
        <SearchBar
          placeholder={`Search ${current.country} figures or any personality worldwide (e.g. Marie Curie, Messi)...`}
          size="large"
        />
      </div>

      {featured.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
            Featured Personalities from {current.country}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {featured.map((profile) => (
              <ProfileCard key={profile.slug} profile={profile} showAge />
            ))}
          </div>
        </section>
      )}

      {groupList.map(([cat, list]) => (
        <section key={cat} id={cat} className="space-y-4 scroll-mt-24">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
              Famous {categoryLabel(cat)} from {current.country}
            </h2>
            <Link
              href={`/category/${cat}`}
              className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline shrink-0"
            >
              All {categoryLabel(cat)}
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {list.map((profile) => (
              <ProfileCard key={profile.slug} profile={profile} showAge />
            ))}
          </div>
        </section>
      ))}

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
    </div>
  );
}
