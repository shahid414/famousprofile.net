"use client";
import { useEffect, useState } from "react";
import Link from "next/link";

export interface RankedItem {
  slug: string; name: string; profession: string; category: string; categoryLabel: string;
  birthdate: string; sunSign: string; birthPlace: string; died: string; bio: string; image?: string;
}

export default function RankedList({ items, country, showHeading = true }: { items: RankedItem[]; country: string; showHeading?: boolean }) {
  const [votes, setVotes] = useState<Record<string, number>>({});
  const key = `pb-votes-${country}`;
  useEffect(() => {
    try { setVotes(JSON.parse(localStorage.getItem(key) || "{}")); } catch {}
  }, [key]);
  function vote(slug: string, dir: 1 | -1) {
    setVotes((prev) => {
      const cur = prev[slug] || 0;
      const next = { ...prev, [slug]: cur === dir ? 0 : dir };
      try { localStorage.setItem(key, JSON.stringify(next)); } catch {}
      return next;
    });
  }
  return (
    <section className="space-y-6">
      {showHeading && (
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
            Top {items.length} Famous People from {country}
          </h2>
          <p className="text-xs text-slate-500 mt-1">Vote up or down for your favourite. Votes are saved on your device only.</p>
        </div>
      )}
      <ol className="space-y-8">
        {items.map((p, i) => {
          const v = votes[p.slug] || 0;
          const isFirstOfCategory = items.findIndex((x) => x.category === p.category) === i;
          return (
            <li key={p.slug} id={isFirstOfCategory ? `profession-${p.category}` : undefined} className="border-b border-slate-200 dark:border-slate-800 pb-8 scroll-mt-24">
              <h3 className="flex items-center gap-2 text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                <span className="inline-flex items-center justify-center min-w-8 h-8 px-1.5 bg-black text-white text-base font-extrabold">{i + 1}</span>
                <Link href={`/people/${p.slug}`} className="hover:underline">{p.name}</Link>
              </h3>
              <p className="text-xs text-slate-500 mt-1 ml-10">({p.profession})</p>
              <div className="mt-4 flex flex-col sm:flex-row gap-5">
                <div className="shrink-0">
                  {p.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.image} alt={`${p.name}, ${p.profession} from ${country}`} loading="lazy" className="w-40 h-44 sm:w-44 sm:h-48 object-cover" />
                  ) : (
                    <span className="w-40 h-44 sm:w-44 sm:h-48 bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-4xl font-bold text-slate-500">{p.name.split(" ").map(w=>w[0]).slice(0,2).join("")}</span>
                  )}
                  <div className="flex items-center justify-center gap-2 mt-2 w-40 sm:w-44">
                    <button onClick={() => vote(p.slug, 1)} aria-pressed={v === 1} aria-label={`Vote up for ${p.name}`}
                      className={`w-9 h-9 rounded-full text-white font-bold ${v === 1 ? "bg-blue-700 ring-2 ring-blue-300" : "bg-blue-500 hover:bg-blue-600"}`}>▲</button>
                    <span className="text-sm font-bold text-slate-700 dark:text-slate-200 min-w-8 text-center">{v}</span>
                    <button onClick={() => vote(p.slug, -1)} aria-pressed={v === -1} aria-label={`Vote down for ${p.name}`}
                      className={`w-9 h-9 rounded-full text-white font-bold ${v === -1 ? "bg-red-800 ring-2 ring-red-300" : "bg-red-600 hover:bg-red-700"}`}>▼</button>
                  </div>
                </div>
                <div className="min-w-0 flex-1 text-sm text-slate-700 dark:text-slate-300 space-y-1">
                  <p><span className="font-bold text-slate-900 dark:text-white">Listed in:</span>{" "}
                    <Link href={`/category/${p.category}`} className="text-blue-600 hover:underline">{p.categoryLabel}</Link></p>
                  {p.birthdate && <p><span className="font-bold text-slate-900 dark:text-white">Birthdate:</span> {p.birthdate}</p>}
                  {p.sunSign && <p><span className="font-bold text-slate-900 dark:text-white">Sun Sign:</span> {p.sunSign}</p>}
                  {p.birthPlace && <p><span className="font-bold text-slate-900 dark:text-white">Birthplace:</span> {p.birthPlace}</p>}
                  {p.died && <p><span className="font-bold text-slate-900 dark:text-white">Died:</span> {p.died}</p>}
                  {p.bio && <p className="pt-2 leading-relaxed">{p.bio}</p>}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
