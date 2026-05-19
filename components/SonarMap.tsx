"use client";

import { useEffect, useMemo } from "react";
import L from "leaflet";
import {
  Circle,
  CircleMarker,
  MapContainer,
  Marker,
  Polygon,
  Popup,
  TileLayer,
  useMap,
} from "react-leaflet";
import type { Report, Store, TruckEstimate } from "@/lib/types";
import {
  bearingDeg,
  colorForLoudness,
  coneHalfAngle,
  destination,
  haversineMeters,
  radiusForLoudness,
} from "@/lib/triangulation";

interface Props {
  center: [number, number];
  userPos: [number, number] | null;
  reports: Report[];
  estimate: TruckEstimate | null;
  stores: Store[];
}

export default function SonarMap({ center, userPos, reports, estimate, stores }: Props) {
  const truckIcon = useMemo(() => makeTruckIcon(), []);
  const conePinIcon = useMemo(() => makeConePinIcon(), []);
  const storeIcon = useMemo(() => makeStoreIcon(), []);

  return (
    <MapContainer
      center={center}
      zoom={16}
      zoomControl={false}
      attributionControl
      className="absolute inset-0 z-0 h-full w-full"
      scrollWheelZoom
      dragging
      touchZoom
      doubleClickZoom
      keyboard={false}
    >
      <TileLayer
        attribution='&copy; CARTO &copy; OSM'
        url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager_nolabels/{z}/{x}/{y}{r}.png"
      />
      <Recenter center={center} />

      {/* Cone of uncertainty (kept subtle so the hearing-range circles read first) */}
      {estimate && userPos && (() => {
        const userToEst = haversineMeters(userPos[0], userPos[1], estimate.lat, estimate.lng);
        if (userToEst < 5) return null;
        const bearing = bearingDeg(userPos[0], userPos[1], estimate.lat, estimate.lng);
        const half = coneHalfAngle(estimate.confidence);
        const length = userToEst + Math.max(estimate.radiusMeters, 80);
        const left = destination(userPos[0], userPos[1], bearing - half, length);
        const right = destination(userPos[0], userPos[1], bearing + half, length);
        const tipPoints = arcPoints(userPos, bearing, length, half, 14);
        return (
          <Polygon
            positions={[userPos, left, ...tipPoints, right]}
            pathOptions={{
              color: "#ff6b6b",
              weight: 0.8,
              opacity: 0.35,
              fillColor: "#ff6b6b",
              fillOpacity: 0.04,
              dashArray: "4 6",
            }}
          />
        );
      })()}

      {/* User marker + map-anchored sonar pulse rings (emanating from the dropped dot) */}
      {userPos && (
        <>
          <CircleMarker
            center={userPos}
            radius={4}
            pathOptions={{
              color: "#F75B8A",
              weight: 2,
              fillOpacity: 0,
              className: "map-pulse map-pulse-1",
            }}
          />
          <CircleMarker
            center={userPos}
            radius={4}
            pathOptions={{
              color: "#F75B8A",
              weight: 2,
              fillOpacity: 0,
              className: "map-pulse map-pulse-2",
            }}
          />
          <CircleMarker
            center={userPos}
            radius={4}
            pathOptions={{
              color: "#F75B8A",
              weight: 2,
              fillOpacity: 0,
              className: "map-pulse map-pulse-3",
            }}
          />
          <CircleMarker
            center={userPos}
            radius={6}
            pathOptions={{
              color: "#08233F",
              weight: 2,
              fillColor: "#F75B8A",
              fillOpacity: 0.95,
            }}
          />
          <CircleMarker
            center={userPos}
            radius={6}
            pathOptions={{
              color: "#F75B8A",
              weight: 2,
              fillOpacity: 0,
              className: "you-pulse",
            }}
          />
        </>
      )}

      {/* Fixed ice cream stores — cyan footing dot + icon on top so they pop on a pastel map */}
      {stores.flatMap((s) => [
        <CircleMarker
          key={`${s.id}-base`}
          center={[s.lat, s.lng]}
          radius={9}
          pathOptions={{
            color: "#08233F",
            weight: 1.5,
            fillColor: "#49E7F2",
            fillOpacity: 0.95,
          }}
        />,
        <Marker
          key={s.id}
          position={[s.lat, s.lng]}
          icon={storeIcon}
          keyboard={false}
        >
          <Popup className="store-popup" closeButton autoClose maxWidth={260}>
            <StoreCard store={s} />
          </Popup>
        </Marker>,
      ])}

      {/* Hear/near reports */}
      {reports.map((r) => (
        <ReportMarker key={r.id} report={r} conePinIcon={conePinIcon} />
      ))}

      {/* Truck location: red dot + little ice cream truck above it */}
      {estimate && (
        <>
          <CircleMarker
            center={[estimate.lat, estimate.lng]}
            radius={18}
            pathOptions={{ color: "#ff6b6b", weight: 1, fillOpacity: 0, opacity: 0.45 }}
          />
          <CircleMarker
            center={[estimate.lat, estimate.lng]}
            radius={9}
            pathOptions={{ color: "#ff8a8a", weight: 2, fillColor: "#ff3b3b", fillOpacity: 0.95 }}
          />
          <Marker
            position={[estimate.lat, estimate.lng]}
            icon={truckIcon}
            interactive={false}
            keyboard={false}
          />
        </>
      )}
    </MapContainer>
  );
}

function StoreCard({ store }: { store: Store }) {
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${store.lat},${store.lng}`;
  const cuisineLabel = store.cuisine
    ? store.cuisine.replace(/_/g, " ").replace(/;/g, " · ")
    : null;

  return (
    <div className="store-card">
      <div className="store-card-name">{store.name}</div>
      {cuisineLabel && <div className="store-card-cuisine">{cuisineLabel}</div>}
      {store.address && <div className="store-card-row">📍 {store.address}</div>}
      {store.hours && <div className="store-card-row">🕒 {store.hours}</div>}
      {store.phone && (
        <div className="store-card-row">
          📞{" "}
          <a href={`tel:${store.phone}`} className="store-card-inline">
            {store.phone}
          </a>
        </div>
      )}
      <div className="store-card-actions">
        <a
          href={directionsUrl}
          target="_blank"
          rel="noreferrer"
          className="store-card-btn store-card-btn-primary"
        >
          ↗ Directions
        </a>
        {store.website && (
          <a
            href={store.website}
            target="_blank"
            rel="noreferrer"
            className="store-card-btn"
          >
            Website
          </a>
        )}
      </div>
    </div>
  );
}

function arcPoints(
  apex: [number, number],
  bearing: number,
  length: number,
  halfAngle: number,
  steps: number,
): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 1; i < steps; i++) {
    const t = (i / steps) * 2 - 1; // -1..1
    const b = bearing + halfAngle * t;
    pts.push(destination(apex[0], apex[1], b, length));
  }
  return pts;
}

function Recenter({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, map.getZoom(), { animate: true });
  }, [center, map]);
  return null;
}

function ReportMarker({ report, conePinIcon }: { report: Report; conePinIcon: L.DivIcon }) {
  if (report.type === "near") {
    return (
      <>
        <CircleMarker
          center={[report.lat, report.lng]}
          radius={20}
          pathOptions={{ color: "#FFD36B", weight: 1, fillOpacity: 0, opacity: 0.4 }}
        />
        <Marker
          position={[report.lat, report.lng]}
          icon={conePinIcon}
          interactive={false}
          keyboard={false}
        />
      </>
    );
  }
  const color = colorForLoudness(report.loudness);
  const radiusM = radiusForLoudness(report.loudness);
  return (
    <>
      <Circle
        center={[report.lat, report.lng]}
        radius={radiusM}
        pathOptions={{
          color,
          weight: 3,
          opacity: 1,
          fillColor: color,
          fillOpacity: 0.22,
          dashArray: "6 4",
        }}
      />
      <CircleMarker
        center={[report.lat, report.lng]}
        radius={7}
        pathOptions={{
          color: "#08233F",
          weight: 2.2,
          fillColor: color,
          fillOpacity: 1,
        }}
      />
      <CircleMarker
        center={[report.lat, report.lng]}
        radius={7}
        pathOptions={{
          color,
          weight: 2.4,
          fillOpacity: 0,
          className: `report-pulse report-pulse-${report.loudness}`,
        }}
      />
    </>
  );
}

function makeTruckIcon() {
  return L.icon({
    iconUrl: "/marker-truck.png",
    iconSize: [56, 84],
    iconAnchor: [28, 84],
    className: "cone-ar-truck-marker truck-img",
  });
}

function makeStoreIcon() {
  return L.icon({
    iconUrl: "/marker-store.svg",
    iconSize: [60, 64],
    iconAnchor: [30, 56],
    className: "cone-ar-truck-marker store-img",
  });
}

function makeConePinIcon() {
  return L.icon({
    iconUrl: "/marker-cone-pin.svg",
    iconSize: [44, 44],
    iconAnchor: [22, 44],
    className: "cone-ar-truck-marker conepin-img",
  });
}
