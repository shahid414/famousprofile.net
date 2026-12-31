"use client";
import { useEffect, useState } from "react";
import Link from "next/link";

export interface RankedItem {
  slug: string; name: string; profession: string; category: string;
  birthLabel: string; birthPlace: string; ageLabel: string; image?: string;
}

export default function RankedList({ items, country }: { items: RankedItem[]; country: string }) {
  const [votes, setVotes] = useState<Record<string, number>>({});
  const key = `pb-votes-${country}`;
  useEffect(() => {
    try { setVotes(JSON.parse(localStorage.getItem(key) || "{}")); } catch {}
  }, [key]);
  function vote(slug: string) {
    setVotes((prev) => {
      const next = { ...prev, [slug]: prev[slug] ? 0 : 1 };
      try { localStorage.setItem(key, JSON.stringify(next)); } catch {}
      return next;
    });
  }
  return (
    <section className="space-y-3">
      <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
        Top {items.length} Famous People from {country}
      </h2>
      <p className="text-xs text-slate-500">Vote for your favourite. Votes are saved on your device only.</p>
      <ol className="divide-y divide-slate-200 dark:divide-slate-800 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden">
        {items.map((p, i) => (
          <li key={p.slug} className="flex items-center gap-3 sm:gap-4 p-3 sm:p-4">
            <span className="w-10 shrink-0 text-center text-xl sm:text-2xl font-extrabold text-indigo-600 dark:text-indigo-400">{i + 1}</span>
            {p.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.image} alt={p.name} loading="lazy" className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl object-cover shrink-0" />
            ) : (
              <span className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-indigo-100 dark:bg-indigo-950 flex items-center justify-center font-bold text-indigo-700 shrink-0">{p.name.split(" ").map(w=>w[0]).slice(0,2).join("")}</span>
            )}
            <div className="min-w-0 flex-1">
              <h3 className="font-bold text-slate-900 dark:text-white truncate">
                <Link href={`/people/${p.slug}`} className="hover:underline">{p.name}</Link>
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 truncate">{p.profession}</p>
              <p className="text-xs text-slate-500 truncate">
                {p.birthLabel}{p.birthPlace ? ` · ${p.birthPlace}` : ""}{p.ageLabel ? ` · ${p.ageLabel}` : ""}
              </p>
            </div>
            <button onClick={() => vote(p.slug)} aria-pressed={!!votes[p.slug]}
              className={`shrink-0 px-3 py-2 rounded-xl text-xs font-bold border ${votes[p.slug] ? "bg-indigo-600 text-white border-indigo-600" : "bg-white dark:bg-slate-900 text-indigo-600 border-indigo-300"}`}>
              ▲ Vote {votes[p.slug] ? 1 : 0}
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}
