import type { Metadata } from "next";
import { Suspense } from "react";
import { ResultsPage } from "@/components/search/results-page";
import { SiteFooter } from "@/components/ability/site-chrome";
import { getCommuneList, getMeta } from "@/lib/server-data";

export const metadata: Metadata = {
  title: "Rechercher un lieu accessible, en liste et sur la carte",
  description:
    "Hébergements, restaurants et activités autour d'une destination de l'Hérault, classés selon votre profil de besoins, avec le niveau de preuve de chaque information.",
};

export default function RecherchePage() {
  const meta = getMeta();
  return (
    <>
      <main id="contenu">
        {/* useSearchParams (paramètres « ou », « profil » et « vue ») impose une frontière Suspense en export statique. */}
        <Suspense
          fallback={
            <p role="status" className="p-8 text-ink-600">
              Chargement de la recherche…
            </p>
          }
        >
          <ResultsPage communes={getCommuneList()} categoryCounts={meta.parCategorie} />
        </Suspense>
      </main>
      <SiteFooter meta={meta} />
    </>
  );
}
