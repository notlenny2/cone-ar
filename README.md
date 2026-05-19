# Cone-ar

Crowdsourced ice cream truck sonar PWA. Tap a button when you hear or see an ice cream truck, the app triangulates the truck's location from everyone's reports and shows it on a sonar-style map.

**Live:** https://conear.app

![Cone-ar](public/logo.png)

## What it does

- "I HEAR IT" with a 1-5 loudness rating, or an on-demand microphone scan that maps real audio volume to that scale
- "I'M NEAR IT" for ground-truth pins when you're at the truck
- Reports expire after 15 minutes (trucks move)
- The app shows a truck icon at the weighted center of overlapping hearing circles, only when the geometry actually makes sense
- Real ice cream shops within a few miles pulled live from OpenStreetMap, tappable for hours and directions
- First-visit splash for choosing a location (GPS or address geocoded via Nominatim)
- Pastel handheld-game device aesthetic, cream/strawberry/waffle/sonar-cyan palette

## Stack

- Next.js 15 (App Router) + TypeScript + Tailwind
- react-leaflet 5 with CARTO voyager tiles
- Firebase v12 (Anonymous Auth + Firestore real-time listeners)
- Photon (Komoot) + Overpass API proxied through `/api/stores`
- Nominatim for address geocoding
- Upstash Redis for server-side rate limiting via `/api/throttle`
- Framer Motion for sheet transitions
- Pacifico + Fredoka fonts

## Setup

Clone, install, copy the env example:

```bash
git clone https://github.com/notlenny2/cone-ar.git
cd cone-ar
npm install
cp .env.local.example .env.local
```

Fill in `.env.local` with your own Firebase web config. The one-time Firebase console setup (Anonymous Auth, Firestore + rules) is documented in `FIREBASE_SETUP.md`.

Then:

```bash
npm run dev
```

Hits `http://localhost:3000`.

## Security baseline

- Coordinates are rounded to a ~55-meter grid before they ever hit Firestore, so the database does not store anyone's actual address
- All writes are rate-limited via the server-side `/api/throttle` endpoint backed by Upstash Redis (3 writes per UID per minute, 6 per IP per minute)
- Firestore rules validate every report's shape and lock writes to the owning user
- Triangulation refuses to place a truck unless every pair of reporting hearing circles geometrically overlaps

## Status

Phase 1 (local PWA) and Phase 2 (Firebase + Vercel deploy) are done. Phase 3 (real audio fingerprinting, push notifications, driver accounts) is on the roadmap.

## License

MIT
