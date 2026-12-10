"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import type { LatLngTuple, Map as LMap, Marker } from "leaflet";
import { SITE } from "@/config/site";
import { useI18n } from "@/lib/i18n";

import { directionsUrl, type LatLng } from "@/lib/maps";
export { directionsUrl, type LatLng };

const TILE = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
const HOME: LatLngTuple = [SITE.home.lat, SITE.home.lng];

async function loadLeaflet() {
  return (await import("leaflet")).default;
}

function pinHtml(color: string, label = "") {
  return `<div style="position:relative;width:34px;height:44px;transform:translate(-17px,-42px)">
    <svg width="34" height="44" viewBox="0 0 34 44"><path d="M17 1C8.2 1 1 8 1 16.7 1 28.5 17 43 17 43s16-14.5 16-26.3C33 8 25.8 1 17 1z" fill="${color}" stroke="white" stroke-width="2"/></svg>
    <span style="position:absolute;top:8px;left:0;width:34px;text-align:center;color:white;font:700 11px system-ui">${label}</span></div>`;
}

/** Tap the map (or use GPS) to choose a place */
export function MapPicker({ value, onChange }: { value: LatLng | null; onChange: (p: LatLng) => void }) {
  const { lang } = useI18n();
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<LMap | null>(null);
  const marker = useRef<Marker | null>(null);
  const onChangeRef = useRef(onChange);
  const [gpsState, setGpsState] = useState<"idle" | "busy" | "error">("idle");

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  // Create the map once
  useEffect(() => {
    let alive = true;
    loadLeaflet().then((L) => {
      if (!alive || !box.current || map.current) return;
      const m = L.map(box.current, { zoomControl: true, attributionControl: true }).setView(
        value ? [value.lat, value.lng] : HOME,
        value ? 17 : 15,
      );
      L.tileLayer(TILE, { maxZoom: 19, attribution: ATTR }).addTo(m);
      m.on("click", (e) => onChangeRef.current({ lat: e.latlng.lat, lng: e.latlng.lng }));
      map.current = m;
      setTimeout(() => m.invalidateSize(), 200);
    });
    return () => {
      alive = false;
      map.current?.remove();
      map.current = null;
      marker.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- create once
  }, []);

  // Keep the pin in sync
  useEffect(() => {
    if (!value) return;
    loadLeaflet().then((L) => {
      const m = map.current;
      if (!m) return;
      if (!marker.current) {
        marker.current = L.marker([value.lat, value.lng], {
          draggable: true,
          icon: L.divIcon({ className: "", html: pinHtml("#c1121f"), iconSize: [0, 0] }),
        }).addTo(m);
        marker.current.on("dragend", () => {
          const p = marker.current!.getLatLng();
          onChangeRef.current({ lat: p.lat, lng: p.lng });
        });
      } else {
        marker.current.setLatLng([value.lat, value.lng]);
      }
    });
  }, [value]);

  function useGps() {
    if (!navigator.geolocation) return setGpsState("error");
    setGpsState("busy");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        onChange(p);
        map.current?.setView([p.lat, p.lng], 17);
        setGpsState("idle");
      },
      () => setGpsState("error"),
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }

  const bn = lang === "bn";
  return (
    <div className="grid grid-cols-1 gap-2">
      <button type="button" onClick={useGps} className="btn btn-soft py-2.5" disabled={gpsState === "busy"}>
        📍 {gpsState === "busy" ? (bn ? "লোকেশন খোঁজা হচ্ছে…" : "Finding location…") : bn ? "আমার বর্তমান লোকেশন দিন" : "Use my current location"}
      </button>
      {gpsState === "error" && (
        <p className="text-xs text-wait">
          {bn ? "লোকেশন পাওয়া যায়নি। ফোনের লোকেশন (GPS) চালু করুন, অথবা ম্যাপে চাপ দিয়ে জায়গা দেখান।" : "Could not get location. Turn on GPS, or tap the map to mark the place."}
        </p>
      )}
      <div ref={box} className="relative z-0 h-64 overflow-hidden rounded-xl border border-line md:h-80" />
      <p className="text-xs text-muted">
        {value
          ? bn
            ? "✓ জায়গা দেওয়া হয়েছে। ভুল হলে ম্যাপে আবার চাপ দিন বা লাল চিহ্ন টেনে সরান।"
            : "✓ Place marked. Tap again or drag the red pin to fix it."
          : bn
            ? "ম্যাপে বাড়ির জায়গায় চাপ দিন।"
            : "Tap the house's place on the map."}
      </p>
    </div>
  );
}

export type MapPoint = LatLng & { id: string; label: string; title: string; color?: string; href?: string };

/** Shows several points; tapping a pin scrolls to / opens its item */
export function MapView({ points, className = "h-72 md:h-96" }: { points: MapPoint[]; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<LMap | null>(null);

  useEffect(() => {
    let alive = true;
    loadLeaflet().then((L) => {
      if (!alive || !box.current) return;
      if (!map.current) {
        map.current = L.map(box.current).setView(HOME, 12);
        L.tileLayer(TILE, { maxZoom: 19, attribution: ATTR }).addTo(map.current);
      }
      const m = map.current;
      m.eachLayer((l) => {
        if ((l as Marker).getLatLng && !(l as unknown as { _url?: string })._url) m.removeLayer(l);
      });
      points.forEach((p) => {
        const mk = L.marker([p.lat, p.lng], {
          icon: L.divIcon({ className: "", html: pinHtml(p.color || "#c1121f", p.label), iconSize: [0, 0] }),
          title: p.title,
        }).addTo(m);
        mk.bindPopup(
          `<b>${escapeHtml(p.title)}</b><br/><a href="${directionsUrl(p)}" target="_blank" rel="noreferrer">Google Maps →</a>` +
            (p.href ? ` · <a href="${p.href}">▼</a>` : ""),
        );
      });
      if (points.length > 0) {
        m.fitBounds(L.latLngBounds(points.map((p) => [p.lat, p.lng] as LatLngTuple)).pad(0.3), { maxZoom: 15 });
      }
      setTimeout(() => m.invalidateSize(), 200);
    });
    return () => {
      alive = false;
    };
  }, [points]);

  useEffect(
    () => () => {
      map.current?.remove();
      map.current = null;
    },
    [],
  );

  return <div ref={box} className={`relative z-0 overflow-hidden rounded-2xl border border-line ${className}`} />;
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
