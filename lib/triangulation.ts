import type { Report, TruckEstimate } from "./types";

// Approximate hearing radius from a loudness rating, in meters.
// 5 = right here (across the street). 1 = faint, edge of hearing (~6-7 blocks).
const LOUDNESS_TO_RADIUS_M: Record<number, number> = {
  5: 40,
  4: 115,
  3: 225,
  2: 375,
  1: 565,
};

const LOUDNESS_COLOR: Record<number, string> = {
  1: "#7c3fc9", // FAINT, deep purple
  2: "#1f8aa0", // DISTANT, teal
  3: "#2e8a4c", // AUDIBLE, forest green
  4: "#c9871d", // CLEAR, amber
  5: "#c41e3a", // LOUD, deep red
};

export function radiusForLoudness(loudness: number): number {
  return LOUDNESS_TO_RADIUS_M[Math.max(1, Math.min(5, loudness))] ?? 300;
}

export function colorForLoudness(loudness: number): string {
  return LOUDNESS_COLOR[Math.max(1, Math.min(5, loudness))] ?? "#5ef0ff";
}

// Privacy: round reported coords to ~55m grid before they hit Firestore.
// Step of 0.0005 deg ≈ 55m at the equator. Plenty accurate to triangulate
// a truck on a city block, but no longer points at someone's actual driveway.
const COORD_GRID_STEP = 0.0005;

export function roundCoord(coord: number): number {
  return Math.round(coord / COORD_GRID_STEP) * COORD_GRID_STEP;
}

// Coarse geo-bucket grid for Firestore reads. 0.1 deg ≈ 11 km per cell.
// Each report stores its bucket, and clients subscribe only to the 9 buckets
// around themselves — keeps Spark-plan reads bounded by neighborhood activity
// instead of global activity.
const BUCKET_STEP = 0.1;

function bucketKey(lat: number, lng: number): string {
  const la = Math.round(lat / BUCKET_STEP) * BUCKET_STEP;
  const lo = Math.round(lng / BUCKET_STEP) * BUCKET_STEP;
  return `${la.toFixed(1)}_${lo.toFixed(1)}`;
}

export function bucketFor(lat: number, lng: number): string {
  return bucketKey(lat, lng);
}

export function bucketsAround(lat: number, lng: number): string[] {
  const buckets: string[] = [];
  for (let dLa = -1; dLa <= 1; dLa++) {
    for (let dLo = -1; dLo <= 1; dLo++) {
      buckets.push(bucketKey(lat + dLa * BUCKET_STEP, lng + dLo * BUCKET_STEP));
    }
  }
  return buckets;
}

// Cluster active reports into one best-guess truck location.
// Strategy: if any "near" report exists, use the most recent as the anchor.
// Otherwise compute a weighted centroid where each report's weight is its loudness,
// and confidence rises with report count + how tightly they agree.
export function triangulate(reports: Report[]): TruckEstimate | null {
  if (reports.length === 0) return null;
  const now = Date.now();
  const active = reports.filter((r) => r.expiresAt > now);
  if (active.length === 0) return null;

  const nearReports = active.filter((r) => r.type === "near");
  if (nearReports.length > 0) {
    const latest = nearReports.sort((a, b) => b.createdAt - a.createdAt)[0];
    return {
      lat: latest.lat,
      lng: latest.lng,
      confidence: 1,
      radiusMeters: 25,
      reportCount: active.length,
    };
  }

  // Need at least two "hear" reports to triangulate. One report is not enough info.
  const hearReports = active.filter((r) => r.type === "hear");
  if (hearReports.length < 2) return null;

  // Every pair of hearing circles must overlap. If two reports' circles don't
  // touch each other, there is no shared point that satisfies both, and we
  // shouldn't pretend we triangulated anything.
  for (let i = 0; i < hearReports.length; i++) {
    for (let j = i + 1; j < hearReports.length; j++) {
      const a = hearReports[i];
      const b = hearReports[j];
      const dist = haversineMeters(a.lat, a.lng, b.lat, b.lng);
      const sumR = radiusForLoudness(a.loudness) + radiusForLoudness(b.loudness);
      if (dist > sumR) return null;
    }
  }

  let totalWeight = 0;
  let sumLat = 0;
  let sumLng = 0;
  for (const r of hearReports) {
    const w = r.loudness;
    totalWeight += w;
    sumLat += r.lat * w;
    sumLng += r.lng * w;
  }
  const lat = sumLat / totalWeight;
  const lng = sumLng / totalWeight;

  const spread = avgDistanceMeters(hearReports, lat, lng);
  const avgRadius =
    hearReports.reduce((s, r) => s + radiusForLoudness(r.loudness), 0) / hearReports.length;
  const confidence = Math.min(1, hearReports.length / 5) * Math.max(0.25, 1 - spread / 800);

  return {
    lat,
    lng,
    confidence,
    radiusMeters: Math.max(60, Math.min(500, (spread + avgRadius) / 2)),
    reportCount: hearReports.length,
  };
}

function avgDistanceMeters(reports: Report[], lat: number, lng: number): number {
  if (reports.length === 0) return 0;
  let sum = 0;
  for (const r of reports) sum += haversineMeters(lat, lng, r.lat, r.lng);
  return sum / reports.length;
}

export function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

const toRad = (d: number) => (d * Math.PI) / 180;
const toDeg = (r: number) => (r * 180) / Math.PI;

export function bearingDeg(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const phi1 = toRad(lat1);
  const phi2 = toRad(lat2);
  const dLambda = toRad(lng2 - lng1);
  const y = Math.sin(dLambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

export function destination(
  lat: number,
  lng: number,
  bearing: number,
  distanceMeters: number,
): [number, number] {
  const R = 6371000;
  const phi1 = toRad(lat);
  const lambda1 = toRad(lng);
  const theta = toRad(bearing);
  const delta = distanceMeters / R;
  const phi2 = Math.asin(
    Math.sin(phi1) * Math.cos(delta) + Math.cos(phi1) * Math.sin(delta) * Math.cos(theta),
  );
  const lambda2 =
    lambda1 +
    Math.atan2(
      Math.sin(theta) * Math.sin(delta) * Math.cos(phi1),
      Math.cos(delta) - Math.sin(phi1) * Math.sin(phi2),
    );
  return [toDeg(phi2), ((toDeg(lambda2) + 540) % 360) - 180];
}

// Half-angle of the uncertainty cone in degrees.
// Low confidence → wide (60°). High confidence → narrow (8°).
export function coneHalfAngle(confidence: number): number {
  const c = Math.max(0, Math.min(1, confidence));
  return 60 - c * 52;
}
