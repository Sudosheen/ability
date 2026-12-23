"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, List, Map as MapIcon, MapPin, Search, SlidersHorizontal } from "lucide-react";
import { cn } from "cn";
import { EvaluationSummary } from "@/components/ability/evaluation";
import { PlaceCard } from "@/components/ability/place-card";
import { PlaceDetail } from "@/components/ability/place-detail";
import { FilterChip } from "@/components/ability/filter-chip";
import { PlaceCommunity } from "@/components/community/place-community";
import { CategoryFilter, COMPAT_ORDER, StatusFilter } from "@/components/map/filters";
import { MapCanvas, type MapPoint, type MapTarget } from "@/components/map/map-canvas";
import { COMPAT_LOOK } from "@/components/map/marker-sprites";
import { usePlaces, useUrlPreset } from "@/components/map/use-places";
import { ProfileSwitch } from "@/components/search/profile-switch";
import { AddToTrip } from "@/components/trip/add-to-trip";
import { Button } from "@/components/ui/button";
import { findCommune, getPlace, type Commune } from "@/lib/data";
import { factsFromPlace } from "@/lib/facts";
import { ACCESS_ORDER, CATEGORY_LABELS, CATEGORY_ORDER, formatNumber } from "@/lib/labels";
import { evaluate, type Compatibility } from "@/lib/matching";
import {
  SORT_LABELS,
  boundsCenter,
  boundsRadiusKm,
  countAccess,
  countCompat,
  formatDistance,
  matchesFilters,
  sortResults,
  visibleResults,
  type Bounds,
  type Result,
  type SortKey,
} from "@/lib/search";
import { mapShownStore, useMapShown, useProfile } from "@/lib/storage";
import type { AccessStatus, Category, Place } from "@/lib/types";

/** Types proposés directement ; les autres calques sont dans « Filtres ». */
const TYPES: Category[] = ["hebergement", "restauration", "activite", "plage"];
const LAYERS: Category[] = CATEGORY_ORDER.filter((c) => !TYPES.includes(c));
const RAYONS = [5, 10, 20, 30];
const PAGE = 20;
const HERAULT: MapTarget = { lng: 3.5, lat: 43.6, zoom: 8.5 };
const WIDE = "(min-width: 768px)";

type Zone = { lat: number; lng: number; km: number; nom: string };
const DRAWN_ZONE = "la zone affichée";

/** Vrai quand la liste et la carte tiennent côte à côte. */
function useWideScreen(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(WIDE);
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => window.matchMedia(WIDE).matches,
    () => true,
  );
}

function title(categories: Set<Category>, zone: Zone | null, onMapOnly: boolean): string {
  const what = categories.size === 1 ? CATEGORY_LABELS[[...categories][0]] : "Lieux";
  if (!zone) return onMapOnly ? `${what} visibles sur la carte` : `${what} dans l'Hérault`;
  return zone.nom === DRAWN_ZONE ? `${what} dans la zone affichée` : `${what} autour de ${zone.nom}`;
}

/** Un résultat : le bouton ouvre la fiche à côté de la carte, le lien ouvre sa page. */
function ResultItem({
  result,
  from,
  selected,
  byProfile,
  onSelect,
  onHover,
}: {
  result: Result;
  from: string | null;
  selected: boolean;
  byProfile: boolean;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
}) {
  const p = result.feature.properties;
  return (
    <div data-result={p.id} className={cn("flex h-full flex-col rounded-2xl border bg-white", selected ? "border-lagoon-800 ring-2 ring-lagoon-800" : "border-ink-200")}>
      <PlaceCard
        place={p}
        evaluation={byProfile ? (result.evaluation ?? undefined) : undefined}
        onSelect={onSelect}
        onHover={onHover}
        className="flex-1 border-0 bg-transparent"
      />
      <span className="flex flex-wrap items-center justify-between gap-x-2 border-t border-ink-200 px-3 text-sm">
        <span className="flex items-center gap-1 text-ink-700">
          {from && (
            <>
              <MapPin aria-hidden="true" className="size-4" />
              à {formatDistance(result.km)} de {from}
            </>
          )}
        </span>
        <Link href={`/lieu/?id=${p.id}`} className="inline-flex min-h-11 items-center font-bold underline underline-offset-4">
          Voir la fiche<span className="sr-only"> : {p.n}</span>
        </Link>
      </span>
    </div>
  );
}

/**
 * Recherche et carte réunies : la liste à gauche, les mêmes lieux sur la carte à droite.
 * La carte se masque ; la liste ne dépend jamais d'elle et marche aussi quand elle
 * ne peut pas s'afficher. Sur petit écran, on voit l'une ou l'autre.
 */
export function ResultsPage({ communes, categoryCounts }: { communes: Commune[]; categoryCounts: Record<Category, number> }) {
  const params = useSearchParams();
  const profile = useProfile();
  const presetApplied = useUrlPreset(profile);
  const initial = findCommune(communes, params.get("ou") ?? "");

  const [where, setWhere] = useState(initial?.nom ?? params.get("ou") ?? "");
  const [whereMessage, setWhereMessage] = useState(params.get("ou") && !initial ? `« ${params.get("ou")} » : commune introuvable dans l'Hérault.` : "");
  const [zone, setZone] = useState<Zone | null>(initial ? { lat: initial.lat, lng: initial.lng, km: 10, nom: initial.nom } : null);
  const [categories, setCategories] = useState<Set<Category>>(() => new Set<Category>(["hebergement"]));
  const [compat, setCompat] = useState<Set<Compatibility>>(() => new Set(COMPAT_ORDER));
  const [access, setAccess] = useState<Set<AccessStatus>>(() => new Set(ACCESS_ORDER));
  const [profileOn, setProfileOn] = useState(true);
  const [sortChoice, setSortChoice] = useState<SortKey | null>(null);
  const [view, setView] = useState<"liste" | "carte">(params.get("vue") === "carte" ? "carte" : "liste");
  // Sur petit écran, la carte n'est chargée qu'à la première demande, puis gardée.
  const [mapAsked, setMapAsked] = useState(params.get("vue") === "carte");
  const [limit, setLimit] = useState(PAGE);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [mapBounds, setMapBounds] = useState<Bounds | null>(null);
  // Vrai dès que l'utilisateur déplace la carte lui-même, remis à faux à chaque nouvelle recherche.
  const [userMoved, setUserMoved] = useState(false);
  const [mapUnavailable, setMapUnavailable] = useState(false);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [place, setPlace] = useState<Place | null>(null);
  const [target, setTarget] = useState<MapTarget | null>(initial ? { lng: initial.lng, lat: initial.lat, zoom: 12 } : null);
  const panelRef = useRef<HTMLDivElement>(null);
  const closedId = useRef<string | null>(null);

  const wide = useWideScreen();
  const mapShown = useMapShown();
  const mapMounted = !mapUnavailable && (wide ? mapShown : mapAsked);

  const { features, evaluations, loading, error } = usePlaces(categories, profile);
  const byProfile = profileOn && evaluations !== null;
  const sortKey: SortKey = sortChoice && (sortChoice !== "compatible" || byProfile) ? sortChoice : byProfile ? "compatible" : "verifie";

  // Sans carte à l'écran, la liste ne se limite pas à une zone que personne ne voit.
  const bounds = mapMounted && (wide || userMoved) ? mapBounds : null;
  const around = useMemo(() => visibleResults(features, zone, bounds, evaluations), [features, zone, bounds, evaluations]);
  const passes = useMemo(() => ({ compat: byProfile ? compat : null, access }), [byProfile, compat, access]);
  const results = useMemo(() => sortResults(around.filter((r) => matchesFilters(r, passes)), sortKey), [around, passes, sortKey]);
  const shown = results.slice(0, limit);

  // Avec une destination, la carte montre les mêmes résultats que la liste. Sans destination,
  // elle montre tous les lieux filtrés, regroupés, pour explorer librement.
  const onMap = useMemo(
    () => (zone ? results.slice(0, limit) : visibleResults(features, null, null, evaluations).filter((r) => matchesFilters(r, passes))),
    [zone, results, limit, features, evaluations, passes],
  );
  const points: MapPoint[] = useMemo(
    () =>
      onMap.map((r, rank) => ({
        id: r.feature.properties.id,
        c: r.feature.properties.c,
        look: byProfile && r.evaluation ? COMPAT_LOOK[r.evaluation.statut] : r.feature.properties.a,
        coordinates: r.feature.geometry.coordinates,
        rank,
      })),
    [onMap, byProfile],
  );

  // Fiche du lieu choisi, chargée à la demande ; le focus va sur le panneau.
  useEffect(() => {
    if (!selectedId) return;
    let cancelled = false;
    getPlace(selectedId).then((p) => {
      if (cancelled) return;
      setPlace(p);
      panelRef.current?.focus();
    });
    return () => {
      cancelled = true;
    };
  }, [selectedId]);
  const shownPlace = place && place.id === selectedId ? place : null;

  // À la fermeture de la fiche, le focus revient sur le résultat d'où l'on venait.
  useEffect(() => {
    if (selectedId || !closedId.current) return;
    document.querySelector<HTMLButtonElement>(`[data-result="${closedId.current}"] button`)?.focus();
    closedId.current = null;
  }, [selectedId]);

  const select = (id: string) => {
    setSelectedId(id);
    setView("liste");
  };
  const close = () => {
    closedId.current = selectedId;
    setSelectedId(null);
  };
  const reset = () => {
    setLimit(PAGE);
    setSelectedId(null);
    setUserMoved(false);
  };

  const search = (query: string) => {
    if (!query.trim()) {
      setWhereMessage("");
      setZone(null);
      setTarget({ ...HERAULT });
      setSearchOpen(false);
      reset();
      return;
    }
    const c = findCommune(communes, query);
    if (!c) {
      setWhereMessage(`« ${query} » : commune introuvable dans l'Hérault.`);
      return;
    }
    setWhere(c.nom);
    setWhereMessage("");
    setZone({ lat: c.lat, lng: c.lng, km: zone?.km ?? 10, nom: c.nom });
    setTarget({ lng: c.lng, lat: c.lat, zoom: 12 });
    setSearchOpen(false);
    reset();
  };

  const searchHere = () => {
    if (!mapBounds) return;
    setZone({ ...boundsCenter(mapBounds), km: Math.max(1, Math.round(boundsRadiusKm(mapBounds))), nom: DRAWN_ZONE });
    reset();
  };

  // « Rechercher dans cette zone » n'apparaît qu'après un déplacement fait par l'utilisateur.
  const moved =
    userMoved &&
    mapBounds &&
    zone &&
    (Math.abs(boundsCenter(mapBounds).lat - zone.lat) > 0.01 || Math.abs(boundsCenter(mapBounds).lng - zone.lng) > 0.01);
  const sortKeys: SortKey[] = byProfile ? ["compatible", "verifie", "proche"] : ["verifie", "proche"];
  const from = zone ? (zone.nom === DRAWN_ZONE ? "son centre" : zone.nom) : bounds ? "son centre" : null;
  const sideBySide = wide && mapMounted;

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-4">
      <div className="flex flex-col gap-3">
        <Button
          variant="outline"
          className="w-full justify-between md:hidden"
          aria-expanded={searchOpen}
          aria-controls="destination"
          onClick={() => setSearchOpen((o) => !o)}
        >
          <span>{zone ? `${zone.nom === DRAWN_ZONE ? "Zone affichée" : zone.nom} · ${zone.km} km` : "Tout l'Hérault"}</span>
          <span className="underline underline-offset-4">Modifier</span>
        </Button>
        <div className="flex flex-wrap items-end gap-3">
          <form
            id="destination"
            role="search"
            aria-label="Changer de destination"
            className={cn("flex-1 flex-wrap items-end gap-3 md:flex md:min-w-[26rem]", searchOpen ? "flex" : "hidden")}
            onSubmit={(e) => {
              e.preventDefault();
              search(where);
            }}
          >
            <label className="flex min-w-40 flex-1 flex-col gap-1">
              <span className="flex items-center gap-1.5 text-sm font-bold text-ink-600">
                <MapPin aria-hidden="true" className="size-4" />
                Où ?
              </span>
              <input
                value={where}
                onChange={(e) => setWhere(e.target.value)}
                list="communes-recherche"
                placeholder="Tout l'Hérault"
                autoComplete="off"
                className="min-h-11 w-full rounded-md border border-input bg-white px-4 font-bold placeholder:font-normal placeholder:text-ink-600"
              />
              <datalist id="communes-recherche">
                {communes.map((c) => (
                  <option key={c.nom} value={c.nom} />
                ))}
              </datalist>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-sm font-bold text-ink-600">Rayon</span>
              <select
                value={zone?.km ?? 10}
                disabled={!zone}
                onChange={(e) => {
                  if (zone) setZone({ ...zone, km: Number(e.target.value) });
                  setLimit(PAGE);
                }}
                className="min-h-11 cursor-pointer rounded-md border border-input bg-white px-4 font-bold disabled:cursor-default disabled:text-ink-600"
              >
                {[...new Set([...RAYONS, zone?.km ?? 10])].sort((a, b) => a - b).map((km) => (
                  <option key={km} value={km}>
                    {km} km
                  </option>
                ))}
              </select>
            </label>
            <Button type="submit">
              <Search aria-hidden="true" />
              Rechercher
            </Button>
          </form>
          <div className="flex w-full flex-wrap items-center justify-between gap-2 md:w-auto">
            <ProfileSwitch profile={profile} checked={profileOn} onChange={setProfileOn} />
            <Button
              variant={filtersOpen ? "selected" : "outline"}
              size="sm"
              className="md:hidden"
              aria-expanded={filtersOpen}
              aria-controls="filtres-recherche"
              onClick={() => setFiltersOpen((o) => !o)}
            >
              <SlidersHorizontal aria-hidden="true" />
              Filtres
            </Button>
          </div>
        </div>
        <p role="status" className="text-sm font-bold text-ko-700 empty:hidden">
          {whereMessage}
        </p>
        {presetApplied && (
          <p role="status" className="text-sm text-ink-700">
            Profil d&apos;exemple appliqué d&apos;après votre recherche : ajustez-le à vos besoins.
          </p>
        )}

        <div className="hidden flex-wrap items-center gap-2 md:flex">
          <div role="group" aria-label="Types de lieux" className="hidden flex-wrap gap-2 md:flex">
            {TYPES.map((c) => (
              <FilterChip
                key={c}
                pressed={categories.has(c)}
                onPressedChange={(on) => {
                  const next = new Set(categories);
                  if (on) next.add(c);
                  else next.delete(c);
                  setCategories(next);
                  setLimit(PAGE);
                }}
              >
                {CATEGORY_LABELS[c]}
              </FilterChip>
            ))}
          </div>
          <Button
            variant={filtersOpen ? "selected" : "outline"}
            size="sm"
            aria-expanded={filtersOpen}
            aria-controls="filtres-recherche"
            onClick={() => setFiltersOpen((o) => !o)}
          >
            <SlidersHorizontal aria-hidden="true" />
            Filtres
          </Button>
          {!mapUnavailable && (
            <Button variant="outline" size="sm" className="ml-auto" onClick={() => mapShownStore.save(!mapShown)}>
              <MapIcon aria-hidden="true" />
              {mapShown ? "Masquer la carte" : "Afficher la carte"}
            </Button>
          )}
        </div>

        {filtersOpen && (
          <div id="filtres-recherche" className="flex flex-col gap-4 rounded-2xl border border-ink-200 bg-white p-4">
            <div className="md:hidden">
              <CategoryFilter
                options={TYPES}
                value={categories}
                onChange={(c) => {
                  setCategories(c);
                  setLimit(PAGE);
                }}
              />
            </div>
            <StatusFilter
              byProfile={byProfile}
              compat={compat}
              onCompat={setCompat}
              compatCounts={countCompat(around)}
              access={access}
              onAccess={setAccess}
              accessCounts={countAccess(around)}
            />
            <CategoryFilter title="Autres calques" options={LAYERS} value={categories} onChange={setCategories} counts={categoryCounts} />
          </div>
        )}
      </div>

      <div className={cn("relative", sideBySide && "md:grid md:grid-cols-[minmax(18rem,28rem)_minmax(0,1fr)] md:items-start md:gap-4")}>
        <section aria-labelledby="titre-resultats" className={cn("min-w-0 flex-col gap-3", view === "carte" && !mapUnavailable ? "hidden md:flex" : "flex")}>
          <h1 id="titre-resultats" className={cn(selectedId ? "sr-only" : "text-xl sm:text-3xl")}>
            {title(categories, zone, bounds !== null)}
          </h1>

          {mapUnavailable && (
            <p role="alert" className="rounded-2xl border-2 border-ink-900 bg-white p-3">
              La carte ne peut pas s&apos;afficher sur cet appareil. Tout reste disponible dans la liste.
            </p>
          )}
          {error && (
            <p role="alert" className="rounded-2xl bg-ko-100 p-3 font-bold text-ko-700">
              Les données n&apos;ont pas pu être chargées. Rechargez la page.
            </p>
          )}

          {selectedId ? (
            <div
              ref={panelRef}
              tabIndex={-1}
              role="region"
              aria-label={shownPlace ? `Fiche : ${shownPlace.nom}` : "Fiche du lieu"}
              className={cn("flex flex-col gap-4", !sideBySide && "mx-auto w-full max-w-3xl")}
            >
              <Button variant="outline" size="sm" className="self-start" onClick={close}>
                <ArrowLeft aria-hidden="true" />
                Retour aux résultats
              </Button>
              {shownPlace ? (
                <>
                  <PlaceDetail
                    place={shownPlace}
                    hideUnknown={byProfile}
                    verdict={
                      profile && byProfile ? (
                        <EvaluationSummary
                          evaluation={evaluate(factsFromPlace(shownPlace), profile)}
                          profile={profile}
                          placeName={shownPlace.nom}
                          headingId={`profil-${shownPlace.id}`}
                        />
                      ) : undefined
                    }
                  />
                  <PlaceCommunity place={shownPlace} />
                  <AddToTrip place={shownPlace} />
                  <Button asChild variant="dark" className="self-start">
                    <Link href={`/lieu/?id=${shownPlace.id}`}>
                      Ouvrir la fiche complète
                      <ArrowRight aria-hidden="true" />
                    </Link>
                  </Button>
                </>
              ) : (
                <p role="status" className="text-ink-600">
                  Chargement de la fiche…
                </p>
              )}
            </div>
          ) : (
            <>
              <p role="status" className="font-bold">
                {loading ? "Chargement des lieux…" : `${formatNumber(results.length)} résultat${results.length > 1 ? "s" : ""}`}
              </p>
              <label className="flex items-center gap-2 text-sm font-bold md:hidden">
                Trier
                <select
                  value={sortKey}
                  onChange={(e) => setSortChoice(e.target.value as SortKey)}
                  className="min-h-11 flex-1 cursor-pointer rounded-md border border-input bg-white px-3 font-bold"
                >
                  {sortKeys.map((k) => (
                    <option key={k} value={k}>
                      {SORT_LABELS[k]}
                    </option>
                  ))}
                </select>
              </label>
              <div role="group" aria-label="Trier les résultats" className="hidden flex-wrap gap-2 md:flex">
                {sortKeys.map((k) => (
                  <FilterChip key={k} pressed={sortKey === k} onPressedChange={() => setSortChoice(k)}>
                    {SORT_LABELS[k]}
                  </FilterChip>
                ))}
              </div>
              {!loading && results.length === 0 && (
                <p className="rounded-2xl border border-dashed border-ink-400 p-4 text-ink-700">
                  Aucun résultat avec ces filtres. Élargissez le rayon ou cochez d&apos;autres types de lieux.
                </p>
              )}
              <ol className={cn("grid grid-cols-1 gap-3", !sideBySide && "sm:grid-cols-2 xl:grid-cols-3")}>
                {shown.map((r) => (
                  <li key={r.feature.properties.id}>
                    <ResultItem
                      result={r}
                      from={from}
                      byProfile={byProfile}
                      selected={hoveredId === r.feature.properties.id}
                      onSelect={select}
                      onHover={setHoveredId}
                    />
                  </li>
                ))}
              </ol>
              {results.length > shown.length && (
                <Button variant="outline" className="flex-wrap self-center" onClick={() => setLimit((l) => l + PAGE)}>
                  Afficher {Math.min(PAGE, results.length - shown.length)} résultats de plus
                  <span className="font-normal text-ink-600">
                    ({shown.length} sur {formatNumber(results.length)})
                  </span>
                </Button>
              )}
            </>
          )}
        </section>

        {mapMounted && (
          <div
            className={cn(
              "h-[70dvh] min-h-96 overflow-hidden rounded-2xl border border-ink-200 md:sticky md:top-4 md:h-[calc(100dvh-2rem)]",
              // Masquée sur petit écran sans perdre sa taille : MapLibre se trompe dans une boîte vide.
              view === "liste" ? "max-md:invisible max-md:absolute max-md:inset-x-0 max-md:top-0" : "relative",
            )}
          >
            <MapCanvas
              key={zone ? "zone" : "exploration"}
              points={points}
              focusIds={[selectedId, hoveredId].filter((x): x is string => Boolean(x))}
              target={target}
              onSelect={select}
              onMove={(next, byUser) => {
                setMapBounds(next);
                if (byUser) setUserMoved(true);
              }}
              onUnavailable={() => setMapUnavailable(true)}
              label="Carte des lieux. Les mêmes lieux sont dans la liste."
              cluster={!zone}
            />
            {moved && (
              <Button variant="dark" className="absolute top-3 left-1/2 -translate-x-1/2 whitespace-nowrap shadow-lg" onClick={searchHere}>
                <Search aria-hidden="true" />
                Rechercher dans cette zone
              </Button>
            )}
          </div>
        )}
      </div>

      {!mapUnavailable && (
        <div className="pointer-events-none sticky bottom-3 z-10 flex justify-center md:hidden">
          <Button
            variant="dark"
            className="pointer-events-auto shadow-lg"
            onClick={() => {
              setMapAsked(true);
              setView(view === "carte" ? "liste" : "carte");
            }}
          >
            {view === "carte" ? <List aria-hidden="true" /> : <MapIcon aria-hidden="true" />}
            {view === "carte" ? "Voir la liste" : "Voir la carte"}
          </Button>
        </div>
      )}
    </div>
  );
}
