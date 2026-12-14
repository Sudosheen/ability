"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

/** L'ancienne adresse de la carte renvoie vers la recherche, en gardant ses paramètres. */
export function MapRedirect() {
  const router = useRouter();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    params.set("vue", "carte");
    router.replace(`/recherche/?${params}`);
  }, [router]);

  return (
    <p className="p-8 text-ink-700">
      La carte est maintenant dans la recherche.{" "}
      <Link href="/recherche/?vue=carte" className="font-bold underline underline-offset-4">
        Ouvrir la recherche
      </Link>
    </p>
  );
}
