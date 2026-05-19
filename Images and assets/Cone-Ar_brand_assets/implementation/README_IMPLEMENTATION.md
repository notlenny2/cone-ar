# Cone-Ar implementation notes

Use the truck SVG as the Leaflet estimate marker. To avoid zoom/pan drift, do not animate the Leaflet marker element itself. Animate an inner wrapper only.

For the estimate location, replace the old yellow circle with a red `CircleMarker` at `estimate.lat` / `estimate.lng`, then place `truck-marker.svg` above it.

Suggested copy:
- Brand: Cone-Ar
- Tagline: Find ice cream trucks near you
- Report button: I HEAR IT
- Ground truth button: I'M NEAR IT
