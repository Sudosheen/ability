import Link from "next/link";
import { FlaskConical } from "lucide-react";
import { LogoFull, LogoLockup } from "@/components/ability/brand";
import { MainNav } from "@/components/ability/main-nav";
import { BASE_PATH } from "@/lib/data";
import { FEATURES } from "@/lib/features";
import type { Meta } from "@/lib/server-data";

/** Bandeau permanent : la maquette ne doit jamais passer pour un service en production. */
export function DemoBanner() {
  return (
    <p
      role="note"
      className="flex min-h-9 items-center justify-center gap-x-2 border-b border-ink-400 bg-butter-100 px-3 py-1 text-center text-sm leading-tight text-ink-900 print:hidden"
    >
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-sun-400 px-2 py-0.5 font-bold text-ink-900">
        <FlaskConical aria-hidden="true" className="size-4" />
        Maquette
      </span>
      <span>Non vérifié : ne pas réserver.</span>
    </p>
  );
}

export function SiteHeader() {
  return (
    <header className="border-b border-ink-200 bg-white print:hidden">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-2">
        <Link href="/" aria-label="Ability, accueil" className="rounded-lg">
          <LogoLockup />
        </Link>
        <MainNav />
      </div>
    </header>
  );
}

export function SiteFooter({ meta }: { meta: Meta }) {
  const date = new Date(meta.genereLe).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  return (
    <footer className="mt-auto border-t border-ink-200 bg-white print:hidden">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-8 text-sm text-ink-600">
        <LogoFull className="w-56" />
        <p>
          Maquette de démonstration (preuve de concept). Territoire : Hérault. Données générées le{" "}
          {date}.
        </p>
        <p>
          Sources : {meta.sources.map((s) => s.attribution).join(" · ")}. La base fusionnée contient
          des données © les contributeurs d&apos;OpenStreetMap : elle est mise à disposition sous{" "}
          {/* Fichiers statiques produits par l'ETL : lien simple, pas une route Next. */}
          <a href={`${BASE_PATH}/data/LICENCE.txt`} className="font-bold text-ink-900 underline underline-offset-4">
            licence ODbL 1.0
          </a>
          .
        </p>
        <p>
          <Link href="/#preuves" className="font-bold text-ink-900 underline underline-offset-4">
            Niveaux de preuve
          </Link>
          {" · "}
          <Link href="/#sources" className="font-bold text-ink-900 underline underline-offset-4">
            Sources et licences
          </Link>
          {FEATURES.offres && (
            <>
              {" · "}
              <Link href="/tarifs/" className="font-bold text-ink-900 underline underline-offset-4">
                Offres
              </Link>
            </>
          )}
          {" · "}
          <Link href="/demo/" className="font-bold text-ink-900 underline underline-offset-4">
            Démonstration
          </Link>
          {" · "}
          <Link href="/dev/design/" className="font-bold text-ink-900 underline underline-offset-4">
            Système de design
          </Link>
        </p>
      </div>
    </footer>
  );
}
