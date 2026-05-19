import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

interface Store {
  id: string;
  name: string;
  lat: number;
  lng: number;
  address?: string;
  website?: string;
  phone?: string;
  hours?: string;
  cuisine?: string;
}

// ===== Photon (Komoot's hosted OSM geocoder) =====
// Free, fast, CORS-friendly. Supports keyword search with location bias.
interface PhotonFeature {
  geometry: { coordinates: [number, number] };
  properties: {
    osm_id?: number;
    osm_type?: string;
    name?: string;
    street?: string;
    housenumber?: string;
    city?: string;
    state?: string;
    postcode?: string;
    country?: string;
    type?: string;
    osm_key?: string;
    osm_value?: string;
    cuisine?: string;
  };
}

const ICE_CREAM_KEYWORDS = [
  "ice cream",
  "creamery",
  "gelato",
  "frozen yogurt",
  "dairy queen",
  "baskin robbins",
  "carvel",
  "cold stone",
  "culver",
  "kilwins",
  "rita's",
  "oberweis",
  "ben & jerry",
  "scoop",
];

async function fetchPhoton(
  lat: number,
  lng: number,
  keyword: string,
  signal: AbortSignal,
): Promise<Store[]> {
  const url =
    `https://photon.komoot.io/api?` +
    `q=${encodeURIComponent(keyword)}` +
    `&lat=${lat}&lon=${lng}` +
    `&limit=40`;
  const res = await fetch(url, {
    headers: {
      "User-Agent": "cone-ar/1.0 (https://cone-ar-beta.vercel.app)",
      Accept: "application/json",
    },
    signal,
  });
  if (!res.ok) throw new Error(`photon ${res.status}`);
  const data = (await res.json()) as { features?: PhotonFeature[] };
  const stores: Store[] = [];
  for (const f of data.features ?? []) {
    const [lon, latitude] = f.geometry.coordinates;
    const p = f.properties;
    if (typeof latitude !== "number" || typeof lon !== "number") continue;
    if (!p.name) continue;
    // Only keep ice-cream-relevant POIs
    const haystack = [p.name, p.cuisine, p.osm_value, p.type]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    if (
      !ICE_CREAM_KEYWORDS.some((k) => haystack.includes(k.toLowerCase())) &&
      p.osm_value !== "ice_cream" &&
      p.cuisine !== "ice_cream"
    ) {
      continue;
    }
    const street = [p.housenumber, p.street].filter(Boolean).join(" ");
    const cityState = [p.city, p.state].filter(Boolean).join(", ");
    const address = [street, cityState].filter(Boolean).join(", ");
    stores.push({
      id: `photon-${p.osm_type}-${p.osm_id ?? `${latitude},${lon}`}`,
      name: p.name,
      lat: latitude,
      lng: lon,
      address: address || undefined,
      cuisine: p.cuisine,
    });
  }
  return stores;
}

function dedupe(stores: Store[]): Store[] {
  const byKey = new Map<string, Store>();
  for (const s of stores) {
    // Dedupe by name + rounded location (10m precision)
    const key = `${s.name.toLowerCase()}@${s.lat.toFixed(4)},${s.lng.toFixed(4)}`;
    if (!byKey.has(key)) byKey.set(key, s);
  }
  return Array.from(byKey.values());
}

function metersBetween(a: [number, number], b: [number, number]): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

// ===== Overpass (fallback) =====
const OVERPASS_MIRRORS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];

async function fetchOverpass(
  lat: number,
  lng: number,
  radiusM: number,
  signal: AbortSignal,
): Promise<Store[]> {
  // Simpler query — just the unambiguous tags. Name searches go through Photon.
  const query = `
[out:json][timeout:20];
(
  node["shop"="ice_cream"](around:${radiusM},${lat},${lng});
  way["shop"="ice_cream"](around:${radiusM},${lat},${lng});
  node["amenity"="ice_cream"](around:${radiusM},${lat},${lng});
  way["amenity"="ice_cream"](around:${radiusM},${lat},${lng});
  node["cuisine"~"ice_cream|gelato|frozen_yogurt",i](around:${radiusM},${lat},${lng});
);
out center;
`.trim();

  for (const mirror of OVERPASS_MIRRORS) {
    try {
      const res = await fetch(mirror, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "User-Agent": "cone-ar/1.0 (https://cone-ar-beta.vercel.app)",
          Accept: "application/json",
        },
        body: `data=${encodeURIComponent(query)}`,
        signal,
      });
      if (!res.ok) continue;
      const data = (await res.json()) as {
        elements?: Array<{
          id: number;
          type: string;
          lat?: number;
          lon?: number;
          center?: { lat: number; lon: number };
          tags?: Record<string, string>;
        }>;
      };
      const stores: Store[] = [];
      for (const el of data.elements ?? []) {
        const elat = el.lat ?? el.center?.lat;
        const elon = el.lon ?? el.center?.lon;
        if (typeof elat !== "number" || typeof elon !== "number") continue;
        const tags = el.tags ?? {};
        const street = [tags["addr:housenumber"], tags["addr:street"]]
          .filter(Boolean)
          .join(" ");
        const cityState = [tags["addr:city"], tags["addr:state"]]
          .filter(Boolean)
          .join(", ");
        const address = [street, cityState].filter(Boolean).join(", ");
        stores.push({
          id: `osm-${el.type}-${el.id}`,
          name: tags.name ?? "Ice Cream Shop",
          lat: elat,
          lng: elon,
          address: address || undefined,
          website: tags.website || tags["contact:website"],
          phone: tags.phone || tags["contact:phone"],
          hours: tags.opening_hours,
          cuisine: tags.cuisine,
        });
      }
      return stores;
    } catch {
      // try next mirror
    }
  }
  return [];
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const lat = Number(searchParams.get("lat"));
  const lng = Number(searchParams.get("lng"));
  const radius = Number(searchParams.get("radius") ?? "8000");

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return NextResponse.json({ error: "lat & lng required" }, { status: 400 });
  }

  const sources: string[] = [];

  // Run Photon queries (one per keyword) in parallel + Overpass in parallel,
  // each with its own 12s timeout. Merge all results and dedupe.
  const photonController = new AbortController();
  const photonTimer = setTimeout(() => photonController.abort(), 12_000);
  const overpassController = new AbortController();
  const overpassTimer = setTimeout(() => overpassController.abort(), 18_000);

  const photonPromises = ICE_CREAM_KEYWORDS.map((kw) =>
    fetchPhoton(lat, lng, kw, photonController.signal)
      .then((s) => {
        sources.push(`photon:${kw}=${s.length}`);
        return s;
      })
      .catch(() => [] as Store[]),
  );
  const overpassPromise = fetchOverpass(lat, lng, radius, overpassController.signal)
    .then((s) => {
      sources.push(`overpass=${s.length}`);
      return s;
    })
    .catch(() => [] as Store[]);

  try {
    const all = await Promise.all([...photonPromises, overpassPromise]);
    const merged = all.flat();
    // Filter to results within the requested radius
    const filtered = merged.filter(
      (s) => metersBetween([lat, lng], [s.lat, s.lng]) <= radius,
    );
    const stores = dedupe(filtered);
    return NextResponse.json(
      { stores, count: stores.length, sources },
      {
        headers: {
          "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
        },
      },
    );
  } finally {
    clearTimeout(photonTimer);
    clearTimeout(overpassTimer);
  }
}
