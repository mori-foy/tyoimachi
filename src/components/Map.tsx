"use client";

import { useEffect, useRef } from "react";
import { Participant } from "@/types";

interface MapProps {
  participants: Participant[];
  selfId?: string;
  hostId?: string;
}

export default function Map({ participants, selfId, hostId }: MapProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mapInstanceRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const markersRef = useRef<Record<string, any>>({});

  useEffect(() => {
    if (typeof window === "undefined" || !mapRef.current) return;
    if (mapInstanceRef.current) return;

    import("leaflet").then((L) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      delete (L.Icon.Default.prototype as any)._getIconUrl;
      L.Icon.Default.mergeOptions({
        iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
        iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
        shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
      });

      const map = L.map(mapRef.current!).setView([35.6812, 139.7671], 13);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map);

      mapInstanceRef.current = map;
    });

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        markersRef.current = {};
      }
    };
  }, []);

  useEffect(() => {
    if (!mapInstanceRef.current) return;

    import("leaflet").then((L) => {
      const map = mapInstanceRef.current;
      const activeIds = new Set(
        participants
          .filter((p) => p.active && p.lat !== null && p.lng !== null)
          .map((p) => p.id)
      );

      // Remove stale markers
      Object.entries(markersRef.current).forEach(([id, marker]) => {
        if (!activeIds.has(id)) {
          marker.remove();
          delete markersRef.current[id];
        }
      });

      const bounds: [number, number][] = [];

      participants.forEach((p) => {
        if (!p.active || p.lat === null || p.lng === null) return;

        bounds.push([p.lat, p.lng]);

        const isHost = p.id === hostId;
        const isSelf = p.id === selfId;

        const color = isHost ? "#f97316" : isSelf ? "#3b82f6" : "#10b981";
        const label = isHost ? "H" : isSelf ? "あなた" : "G";

        const icon = L.divIcon({
          html: `<div style="
            background:${color};
            color:white;
            border-radius:50%;
            width:36px;
            height:36px;
            display:flex;
            align-items:center;
            justify-content:center;
            font-weight:bold;
            font-size:12px;
            border:2px solid white;
            box-shadow:0 2px 6px rgba(0,0,0,0.3);
          ">${label}</div>`,
          className: "",
          iconSize: [36, 36],
          iconAnchor: [18, 18],
        });

        if (markersRef.current[p.id]) {
          markersRef.current[p.id].setLatLng([p.lat, p.lng]);
          markersRef.current[p.id].setIcon(icon);
        } else {
          const marker = L.marker([p.lat, p.lng], { icon }).addTo(map);
          marker.bindPopup(isHost ? "ホスト" : isSelf ? "あなた" : "ゲスト");
          markersRef.current[p.id] = marker;
        }
      });

      if (bounds.length > 0) {
        if (bounds.length === 1) {
          map.setView(bounds[0], map.getZoom() < 13 ? 15 : map.getZoom());
        } else {
          map.fitBounds(bounds, { padding: [40, 40] });
        }
      }
    });
  }, [participants, selfId, hostId]);

  return (
    <>
      {/* eslint-disable-next-line @next/next/no-css-tags */}
      <link
        rel="stylesheet"
        href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
      />
      <div ref={mapRef} className="w-full h-full rounded-xl" />
    </>
  );
}
