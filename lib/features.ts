/**
 * Fonctions de la maquette que l'on peut masquer sans supprimer leur code.
 *
 * - `budget` : budget de l'itinéraire entier (lib/budget.ts, components/trip/budget-panel.tsx).
 *   Masqué : ce n'est pas la proposition de valeur principale, et c'est trop complexe
 *   pour la maquette. Le filtre Chèques-Vacances ANCV reste affiché.
 *   Remettre à `true` pour le réafficher.
 * - `offres` : page des offres (app/tarifs) et son lien en pied de page. Masquée : à revoir.
 */
export const FEATURES = {
  budget: false,
  offres: false,
} as const;
