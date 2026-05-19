# Cone-ar — CLAUDE.md

## What this is

**Cone-ar** is a crowdsourced ice cream truck sonar PWA. Users report trucks they hear or are near, the app triangulates locations from many reports, and shows everyone where the trucks are on a sonar-style map.

Tagline: *"Cone-ar — we hear it before you do."*

## Who it's for

Kids and parents in residential neighborhoods. Summer-driven. The vibe is *playful sonar equipment* — like the user is operating a piece of submarine gear hunting ice cream trucks. NOT a generic pastel map app.

## Stack

- **Next.js 15 App Router** + TypeScript
- **Tailwind CSS** (custom sonar/ice palette in `tailwind.config.ts`)
- **react-leaflet** + **CARTO dark tiles** (free, no API key; tiles get a hue-rotate + desaturate filter to push them into sonar territory)
- **Framer Motion** for sheet transitions and confirmation flashes
- **localStorage** for reports in Phase 1 (no backend yet)
- PWA via `public/manifest.json` (no service worker yet — add in Phase 2)

## Project structure

```
app/
  layout.tsx        # global shell, fonts, viewport, manifest
  page.tsx          # server component → renders <SonarApp />
  globals.css       # tailwind + leaflet css + sonar styling
components/
  SonarApp.tsx      # main client orchestrator (state, geolocation, buttons, sheets)
  SonarMap.tsx      # leaflet map + sweep overlay + report markers + estimate circle
  LoudnessPicker.tsx # 1-5 sheet shown after "I HEAR IT"
  ListenSheet.tsx   # phase-3 sonar scan placeholder (mic feature)
  Hud.tsx           # top status bar (pings, estimate, last)
lib/
  types.ts          # Report, TruckEstimate
  triangulation.ts  # weighted centroid + confidence, "near" reports override
  store.ts          # useReports() hook, localStorage-backed, 15-min TTL
public/
  manifest.json
  icon.svg
```

## Dev workflow

```bash
npm install
npm run dev      # http://localhost:3000
npm run build
npm run start
```

iOS testing: connect phone to same WiFi, visit `http://<mac-ip>:3000`. For real PWA install testing, deploy to Vercel — iOS only enables "Add to Home Screen" PWA features over HTTPS.

## Core mechanics

- **"I HEAR IT"** → opens loudness picker (1=FAINT, 5=LOUD), or option to listen via mic
- **"I'M NEAR IT"** → drops ground-truth pin at user's location, loudness=5
- **Reports expire after 15 min** (client-side, see `lib/store.ts` TTL)
- **Triangulation** in `lib/triangulation.ts`: any "near" report = ground truth pin. Otherwise weighted centroid of "hear" reports by loudness, with confidence based on report count and spread.
- **Map filter**: CARTO dark tiles + `hue-rotate(180deg) saturate(0.35) brightness(0.55)` to push toward sonar look. Sweep overlay is a rotating conic-gradient.

## Hard rules

1. **No passive mic listening, ever.** The mic only activates on explicit user tap, for ≤10s, for jingle detection. See `feedback_cone_ar_no_passive_mic` in memory. If a future agent suggests background mic monitoring, push back.
2. **Sonar + ice aesthetic is the brand.** Don't drift toward generic pastel/cartoon map UI. The Designer persona's argument was about *summer feel*, but the Director locked the look as *sonar equipment*. They're not the same — keep it.
3. **Anonymous reporting.** No login required to report. Driver accounts (phase 2) are the only place we add auth.
4. **iOS Add-to-Home-Screen is the adoption critical path.** Don't add features that break PWA installability.

## Phase plan

- **Phase 1 (current):** Local-only PWA with full UI, mock + real reports in localStorage. Goal: looks beautiful, works offline, demoable on a phone.
- **Phase 2:** Backend (Vercel Functions + Upstash Redis with TTL). Real multi-user reports. Driver accounts (magic-link). Push notifications.
- **Phase 3:** Sonar scan via mic (audio fingerprinting). AR view. AI route prediction.

## Monetization (deferred)

- Driver subscriptions ($5-10/mo for verified pins + menu)
- Sponsored stationary pins (ice cream shops)
- Premium users ($2/mo for unlimited notifications + history)

Free at launch. Monetize once summer-year-two traction is real.

## Naming history

Considered: Scoop (taken — March 2026 app does the same thing), ChillPill (heavily congested in wellness category, plus existing ice cream brands), Jingle, Cone Drop.

**Locked: Cone-ar** — cone + sonar, name describes the mechanic, AR suffix hints at phase-3 features, no app store collisions.

See memory: `project_cone_ar_team_meeting_concept`, `project_cone_ar_team_meeting_naming`.

## Status

2026-05-17 — Phase 1 scaffolded. Map, both buttons, loudness picker, listen-mode placeholder, HUD, triangulation engine, localStorage store, PWA manifest, custom SVG app icon. Ready for `npm install && npm run dev`.

2026-05-17 — Brand swap from cold-cyan look to the new cream/navy/strawberry/waffle/sonar-cyan identity. Source assets live in `Images and assets/Cone-Ar_brand_assets/`; runtime copies in `public/brand/`. Device shell → cream, hot button → strawberry, brand-plate cone → strawberry scoop + waffle cone, "near" reports now drop the cone-as-pin SVG, truck marker recolored to brand. Palette tokens added in `tailwind.config.ts` (`cream`, `navy`, `strawberry`, `waffle`, `sonarCyan`, etc.) — old aliases (`abyss`/`deep`/`hull`/`sonar`/`frost`/`warning`) re-pointed at brand colors so nothing breaks.

## Known TODOs

- Add real service worker for offline cache + install prompt
- PNG icons (192/512) for Android PWA install
- Geolocation watchPosition for live user-position updates
- Sound effects (sonar ping on tap, ice drop on near)
- Phase 2 backend
