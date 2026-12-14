/**
 * Envies de loisirs d'un séjour, déduites du type d'activité déclaré par les sources.
 * Un lieu sans type précis n'entre dans aucune envie : on ne devine pas.
 */
import type { Category } from "./types.ts";

export type Loisir = "culture" | "spectacle" | "sport" | "nature" | "terroir";

export const LOISIRS: Loisir[] = ["culture", "spectacle", "sport", "nature", "terroir"];

export const LOISIR_LABELS: Record<Loisir, string> = {
  culture: "Culture et patrimoine",
  spectacle: "Cinéma et spectacles",
  sport: "Sport et détente active",
  nature: "Plage et nature",
  terroir: "Vins et terroir",
};

/** Types d'activité des sources (Acceslibre, OpenStreetMap), rangés par envie. */
const TYPES: Record<Loisir, string[]> = {
  culture: [
    "Musée", "Site touristique", "Art, centre d'art", "Galerie d'art", "Centre culturel",
    "Monument historique", "Château", "Lieu de visite", "Visite guidée", "Evénement culturel",
  ],
  spectacle: ["Cinéma", "Théâtre", "Salle de spectacle", "Salle de concert", "Opéra"],
  // Les stades, gymnases et clubs n'y sont pas : on ne les visite pas pendant un séjour.
  sport: [
    "Activités nautiques", "Bowling", "Piscine, centre aquatique", "Sports et loisirs", "Complexe sportif",
    "Centre de loisirs", "Salle multisports", "Etablissement de loisir",
  ],
  nature: [
    "Point de vue", "Jardin botanique et/ou zoologique", "Espace vert et naturel", "Sortie nature",
    "Randonnées pédestres ou vélos", "Aquarium",
  ],
  terroir: ["Oenotourisme", "Viticulteur"],
};

/** Envie à laquelle répond un lieu, ou null. */
export function loisirOf(categorie: Category, activite: string | null): Loisir | null {
  if (categorie === "plage") return "nature";
  if (categorie !== "activite" && categorie !== "service") return null;
  return LOISIRS.find((l) => TYPES[l].includes(activite ?? "")) ?? null;
}

/** Envies lues depuis le navigateur : seules les valeurs connues sont gardées. */
export function sanitizeLoisirs(raw: unknown): Loisir[] {
  return Array.isArray(raw) ? LOISIRS.filter((l) => raw.includes(l)) : [];
}
