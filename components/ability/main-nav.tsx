"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "cn";

const LINKS = [
  { href: "/recherche/", label: "Rechercher" },
  { href: "/carte/", label: "Carte" },
  { href: "/sejour/", label: "Mon séjour" },
  { href: "/communaute/", label: "Communauté" },
  { href: "/pro/", label: "Structures" },
  { href: "/profil/", label: "Mon profil" },
];

/** Menu principal : l'entrée de la page en cours est soulignée d'un trait et annoncée par aria-current. */
export function MainNav() {
  const pathname = usePathname();
  // Une fiche de lieu fait partie de la recherche.
  const current = pathname.startsWith("/lieu") ? "/recherche/" : pathname;

  return (
    <nav aria-label="Navigation principale" className="w-full sm:w-auto">
      <ul className="grid grid-cols-3 gap-1 sm:flex sm:flex-wrap sm:items-center">
        {LINKS.map(({ href, label }) => {
          const active = current.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex min-h-11 items-center justify-center rounded-md px-1 text-sm font-bold whitespace-nowrap hover:bg-butter-100 sm:px-4 sm:text-base",
                  active
                    ? "text-ink-900 after:absolute after:inset-x-3 after:bottom-0 after:h-1 after:rounded-full after:bg-lagoon-800"
                    : "text-ink-600 hover:text-ink-900",
                )}
              >
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
