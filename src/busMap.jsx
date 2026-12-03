import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const busIcon = L.divIcon({
  className: "bus-marker",
  html: '<span class="bus-pulse"></span><span class="bus-emoji">🚌</span>',
  iconSize: [44, 44],
  iconAnchor: [22, 22],
});

function BusMap({ lat, lon }) {
  const wrapRef = useRef(null);
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const animRef = useRef(0);
  const lastUpdateRef = useRef(performance.now());
  const followRef = useRef(true);
  const [follow, setFollow] = useState(true);

  // Create the map once
  useEffect(() => {
    const map = L.map(containerRef.current, { zoomSnap: 0.5 }).setView(
      [lat, lon],
      15,
    );

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);

    markerRef.current = L.marker([lat, lon], {
      icon: busIcon,
      keyboard: false,
    }).addTo(map);
    mapRef.current = map;

    // User drags the map -> stop following
    map.on("dragstart", () => setFollow(false));

    // Card width animates, so keep the map size in sync
    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(wrapRef.current);

    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Toggle follow mode
  useEffect(() => {
    followRef.current = follow;
    const map = mapRef.current;
    const marker = markerRef.current;
    if (follow && map && marker) {
      map.panTo(marker.getLatLng(), { animate: true, duration: 0.8 });
    }
  }, [follow]);

  // Glide the marker to every new position (linear, so it looks like driving)
  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!map || !marker) return;

    const now = performance.now();
    // glide for as long as it took for this update to arrive
    const duration = Math.min(
      Math.max(now - lastUpdateRef.current, 1000),
      15000,
    );
    lastUpdateRef.current = now;

    const from = marker.getLatLng();
    const to = L.latLng(lat, lon);

    // big jump (e.g. after a long pause) -> teleport instead of gliding
    if (from.distanceTo(to) > 3000) {
      marker.setLatLng(to);
      if (followRef.current) map.panTo(to, { animate: false });
      return;
    }

    const start = performance.now();
    const step = (t) => {
      const k = Math.min((t - start) / duration, 1);
      const p = L.latLng(
        from.lat + (to.lat - from.lat) * k,
        from.lng + (to.lng - from.lng) * k,
      );
      marker.setLatLng(p);
      if (followRef.current) map.panTo(p, { animate: false });
      if (k < 1) animRef.current = requestAnimationFrame(step);
    };
    animRef.current = requestAnimationFrame(step);

    return () => cancelAnimationFrame(animRef.current);
  }, [lat, lon]);

  return (
    <div className="map-wrap" ref={wrapRef}>
      <div ref={containerRef} className="map" />
      <button
        type="button"
        className={`follow-btn ${follow ? "is-on" : ""}`}
        onClick={() => setFollow((f) => !f)}
      >
        {follow ? "📍 Sledujem autobus" : "📍 Sledovať autobus"}
      </button>
    </div>
  );
}

export default BusMap;
