import { describe, expect, it } from "vitest";
import { generateItinerary, type Candidate } from "../lib/itinerary";
import { loisirOf, sanitizeLoisirs } from "../lib/loisirs";
import { emptyTrip, sanitizeTrip } from "../lib/trip";

const BASE = { lat: 43.4, lng: 3.69 };

function candidate(id: string, props: Partial<Candidate>): Candidate {
  return { id, nom: id, c: "activite", co: null, lat: BASE.lat, lng: BASE.lng, statut: "compatible", aConfirmer: 0, ...props };
}

describe("loisirOf", () => {
  it("range les activités, les plages et les lieux de sport des services", () => {
    expect(loisirOf("activite", "Cinéma")).toBe("spectacle");
    expect(loisirOf("plage", "Plage")).toBe("nature");
    expect(loisirOf("service", "Piscine, centre aquatique")).toBe("sport");
  });

  it("ne devine pas quand le type manque ou ne correspond à rien", () => {
    expect(loisirOf("activite", null)).toBeNull();
    expect(loisirOf("service", "Stade")).toBeNull();
    expect(loisirOf("restauration", "Musée")).toBeNull();
  });
});

describe("envies dans le séjour", () => {
  const list = [
    candidate("musee", { loisir: "culture" }),
    candidate("piscine", { c: "service", loisir: "sport" }),
    candidate("sans-type", {}),
  ];
  const chosen = (loisirs: Parameters<typeof generateItinerary>[2]["loisirs"]) =>
    generateItinerary(BASE, list, { jours: 1, activitesParJour: 2, rayonActiviteKm: 25, rayonDejeunerKm: 3, loisirs })[0]
      .map((s) => s.lieu?.id)
      .filter(Boolean);

  it("ne propose que les lieux des envies cochées", () => {
    expect(chosen(["sport"])).toEqual(["piscine"]);
  });

  it("sans envie cochée, propose les activités et pas les services", () => {
    expect(chosen([]).sort()).toEqual(["musee", "sans-type"]);
  });

  it("garde les envies connues d'un séjour enregistré", () => {
    expect(sanitizeLoisirs(["sport", "inconnu"])).toEqual(["sport"]);
    expect(sanitizeTrip({ ...emptyTrip(), loisirs: ["culture"] })?.loisirs).toEqual(["culture"]);
  });
});
