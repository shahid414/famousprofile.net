"use client";

import { useEffect, useRef, useState } from "react";

export interface ProfileTabItem {
  label: string;
  href: string; // "#biography" etc.
}

/**
 * Sticky anchor tab bar for profile sections. All section content is
 * server-rendered in the page HTML (SEO); this client component only
 * tracks the active tab (click + scrollspy) and highlights it.
 * Tabs are real anchor links, so keyboard focus/Enter work natively
 * and the bar scrolls horizontally on narrow screens.
 */
export default function ProfileTabs({ items }: { items: ProfileTabItem[] }) {
  const [active, setActive] = useState<string>(items[0]?.href || "");
  const suppressSpyUntil = useRef(0);
  const navRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const ids = items.map((i) => i.href.replace(/^#/, ""));
    const sections = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (sections.length === 0) return;

    // Honour an incoming hash (e.g. shared link to #awards).
    if (window.location.hash && ids.includes(window.location.hash.slice(1))) {
      setActive(window.location.hash);
    }

    let ticking = false;
    const update = () => {
      ticking = false;
      if (Date.now() < suppressSpyUntil.current) return;
      const threshold = window.scrollY + 170;
      const sorted = [...sections].sort(
        (a, b) =>
          a.getBoundingClientRect().top + window.scrollY -
          (b.getBoundingClientRect().top + window.scrollY)
      );
      let current: HTMLElement | null = null;
      for (const section of sorted) {
        const top = section.getBoundingClientRect().top + window.scrollY;
        if (top <= threshold) current = section;
      }
      // Facts (left column) and Biography (centre column) start at
      // roughly the same height on desktop; while merely scrolling
      // past their shared top, Biography is the section being read.
      // Clicking the Facts tab still activates it (click override).
      if (current?.id === "facts") {
        const bio = document.getElementById("biography");
        if (bio) {
          const bioTop = bio.getBoundingClientRect().top + window.scrollY;
          const factsTop = current.getBoundingClientRect().top + window.scrollY;
          if (Math.abs(bioTop - factsTop) < 24) current = bio;
        }
      }
      // Near the page bottom the last section wins even if its top
      // never crosses the threshold (short final sections).
      const nearBottom =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 80;
      if (nearBottom) current = sorted[sorted.length - 1];

      // Above the first section, the first tab is active.
      if (!current) current = sorted[0];
      if (current) setActive(`#${current.id}`);
    };

    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [items]);

  // Keep the active tab visible inside the horizontally scrolling bar.
  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const link = nav.querySelector<HTMLElement>(`a[href="${active}"]`);
    link?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [active]);

  return (
    <nav className="pb-profile-tabs" aria-label="Profile sections" ref={navRef}>
      {items.map((item) => {
        const isActive = active === item.href;
        return (
          <a
            key={item.href}
            href={item.href}
            className={isActive ? "pb-profile-tab-active" : undefined}
            aria-current={isActive ? "true" : undefined}
            onClick={() => {
              setActive(item.href);
              // Let the anchor jump settle before scrollspy resumes,
              // so the clicked tab is not immediately overridden.
              suppressSpyUntil.current = Date.now() + 900;
            }}
          >
            {item.label}
          </a>
        );
      })}
    </nav>
  );
}
