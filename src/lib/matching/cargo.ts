import { lookupPlace, distanceKm } from "../sa-places";
import type {
  CargoCapacityCandidate,
  CargoCapacityMatch,
  CargoMatchingRequest,
} from "./types";

const textMatch = (query: string, value: string): boolean => {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const place = lookupPlace(q);
  const target = lookupPlace(value);
  if (place && target) return distanceKm(place, target) <= 90;
  return value.toLowerCase().includes(q) || q.includes(value.toLowerCase());
};

export function matchCargoCapacity(
  candidates: CargoCapacityCandidate[],
  request: CargoMatchingRequest,
): CargoCapacityMatch[] {
  return candidates
    .filter((candidate) => request.modePreferences.includes(candidate.mode))
    .filter((candidate) => textMatch(request.collectionAddress, candidate.from))
    .filter((candidate) => textMatch(request.deliveryAddress, candidate.to))
    .filter((candidate) => candidate.capacityKg >= request.weightKg)
    .filter((candidate) => candidate.capacityM3 >= request.volumeM3)
    .filter(
      (candidate) =>
        candidate.acceptedCargoTypes.length === 0 ||
        candidate.acceptedCargoTypes.includes(request.cargoType),
    )
    .filter(
      (candidate) => request.handling === "none" || candidate.handling.includes(request.handling),
    )
    .filter((candidate) => !candidate.availableFrom || candidate.availableFrom <= request.loadDate)
    .map((candidate) => {
      const routeScore =
        (textMatch(request.collectionAddress, candidate.from) ? 0.25 : 0) +
        (textMatch(request.deliveryAddress, candidate.to) ? 0.25 : 0);
      const capacityScore = Math.min(
        0.25,
        candidate.capacityKg > 0 ? (candidate.capacityKg - request.weightKg) / candidate.capacityKg : 0,
      );
      const modeScore = request.modePreferences[0] === candidate.mode ? 0.15 : 0.1;
      const legScore = candidate.legKind === "empty_leg" || candidate.legKind === "back_load" ? 0.1 : 0.05;
      return {
        candidate,
        score: routeScore + capacityScore + modeScore + legScore,
        reasons: [
          `${candidate.legKind.replace("_", " ")} capacity`,
          `${candidate.capacityKg.toLocaleString()} kg available`,
          candidate.mode === "flight" ? "Air cargo / permitted seat option" : `${candidate.mode} capacity`,
        ],
      };
    })
    .sort((a, b) => b.score - a.score || a.candidate.basePrice - b.candidate.basePrice);
}
