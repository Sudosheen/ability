import type { Metadata } from "next";
import { MapRedirect } from "@/components/search/map-redirect";

export const metadata: Metadata = {
  title: "Carte des lieux accessibles de l'Hérault",
  robots: { index: false },
};

export default function CartePage() {
  return (
    <main id="contenu">
      <MapRedirect />
    </main>
  );
}