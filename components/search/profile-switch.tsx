"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import type { NeedsProfile } from "@/lib/profile";

/**
 * Interrupteur « Selon mon profil » : activé, les lieux sont jugés d'après les besoins ;
 * désactivé, d'après les sources. Sans profil, il invite à en créer un.
 */
export function ProfileSwitch({
  profile,
  checked,
  onChange,
}: {
  profile: NeedsProfile | null;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  if (!profile) {
    return (
      <Button asChild variant="outline">
        <Link href="/profil/">
          Décrire mes besoins
          <ArrowRight aria-hidden="true" />
        </Link>
      </Button>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-x-3">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-describedby="profil-resume"
        onClick={() => onChange(!checked)}
        className="inline-flex min-h-11 cursor-pointer items-center gap-3 font-extrabold"
      >
        <span
          aria-hidden="true"
          className={cn(
            "relative h-7 w-12 shrink-0 rounded-full border-2 transition-colors",
            checked ? "border-lagoon-800 bg-lagoon-800" : "border-ink-400 bg-white",
          )}
        >
          <span
            className={cn("absolute top-0.5 size-5 rounded-full transition-all", checked ? "left-[1.35rem] bg-white" : "left-0.5 bg-ink-400")}
          />
        </span>
        Selon mon profil
      </button>
      <p id="profil-resume" className="text-sm text-ink-600 max-md:sr-only">
        {checked ? `${profile.nom}, ${profile.largeurFauteuil} cm` : "Selon les sources"}.{" "}
        <Link href="/profil/" className="inline-flex min-h-11 items-center font-bold text-ink-900 underline underline-offset-4">
          Modifier<span className="sr-only"> mon profil</span>
        </Link>
      </p>
    </div>
  );
}
