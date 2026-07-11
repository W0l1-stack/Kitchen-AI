import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

/*
  StoreMap — embeds an interactive OpenStreetMap on your own site.
  Free, no API key, no billing account:
    - tiles:     OpenStreetMap
    - geocoding: Nominatim   (https://nominatim.openstreetmap.org)
    - places:    Overpass    (https://overpass-api.de)

  Install once in your project:
    npm i leaflet react-leaflet

  Usage (e.g. inside the Shopping tab):
    <StoreMap area={userArea} height={360} />

  Fair-use notes (public endpoints — fine for low traffic):
    - Nominatim: max ~1 request/sec; add &email=you@site for heavier use, or self-host.
    - Overpass: shared community resource — debounce calls, keep radius modest.
    - OSM tiles: attribution is required (kept below) and the tile CDN is not meant
      for heavy production. At scale, switch to a free-tier tile host or self-host.
*/

// Marker images pulled from a CDN so you don't have to wire up bundler asset paths.
const ICON_BASE = 'https://unpkg.com/leaflet@1.9.4/dist/images/';
const storeIcon = new L.Icon({
  iconUrl: ICON_BASE + 'marker-icon.png',
  iconRetinaUrl: ICON_BASE + 'marker-icon-2x.png',
  shadowUrl: ICON_BASE + 'marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});
const youIcon = L.divIcon({
  className: '',
  html: '<div style="width:16px;height:16px;background:#0d9488;border:3px solid #fff;border-radius:9999px;box-shadow:0 0 0 2px #0d9488"></div>',
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});

function Recenter({ center }) {
  const map = useMap();
  useEffect(() => {
    if (center) map.setView(center, 14);
  }, [center, map]);
  return null;
}

async function geocode(area) {
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(area)}`;
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  const data = await res.json();
  if (!data.length) throw new Error('Area not found');
  return [parseFloat(data[0].lat), parseFloat(data[0].lon)];
}

async function findStores([lat, lon], radius = 2500) {
  const q = `[out:json][timeout:25];(node["shop"~"supermarket|convenience|greengrocer"](around:${radius},${lat},${lon});node["amenity"="marketplace"](around:${radius},${lat},${lon}););out body 40;`;
  const res = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    body: 'data=' + encodeURIComponent(q),
  });
  const data = await res.json();
  return (data.elements || [])
    .filter((e) => e.lat && e.lon)
    .map((e) => ({
      id: e.id,
      lat: e.lat,
      lon: e.lon,
      name: e.tags?.name || (e.tags?.shop ? e.tags.shop.replace(/_/g, ' ') : 'Market'),
      kind: e.tags?.shop || e.tags?.amenity || 'store',
    }));
}

export default function StoreMap({ area = '', height = 360 }) {
  const [center, setCenter] = useState(null);
  const [stores, setStores] = useState([]);
  const [status, setStatus] = useState('idle'); // idle | loading | error
  const [msg, setMsg] = useState('');

  const load = async (coords) => {
    setStatus('loading');
    setMsg('');
    try {
      const c = coords || (area.trim() ? await geocode(area.trim()) : null);
      if (!c) {
        setStatus('idle');
        setMsg('Enter an area or tap "Use my location".');
        return;
      }
      setCenter(c);
      const found = await findStores(c);
      setStores(found);
      setStatus('idle');
      if (!found.length) setMsg('No stores found nearby — try a wider area.');
    } catch (e) {
      console.error(e);
      setStatus('error');
      setMsg('Could not load the map. Try again in a moment.');
    }
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setMsg('Geolocation is not available on this device.');
      return;
    }
    setStatus('loading');
    navigator.geolocation.getCurrentPosition(
      (pos) => load([pos.coords.latitude, pos.coords.longitude]),
      () => {
        setStatus('error');
        setMsg('Location permission denied.');
      }
    );
  };

  // Auto-load whenever the area prop changes.
  useEffect(() => {
    if (area.trim()) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [area]);

  const fallbackCenter = center || [6.5244, 3.3792]; // neutral default until located

  return (
    <div className="rounded-2xl overflow-hidden border border-slate-200 bg-white">
      <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-100">
        <p className="text-sm font-semibold text-slate-700">Nearby stores</p>
        <div className="flex items-center gap-3">
          <button onClick={() => load()} className="text-xs font-semibold text-emerald-700 hover:text-emerald-800">
            Search area
          </button>
          <button onClick={useMyLocation} className="text-xs font-semibold text-emerald-700 hover:text-emerald-800">
            Use my location
          </button>
        </div>
      </div>

      <div style={{ height }}>
        <MapContainer center={fallbackCenter} zoom={13} style={{ height: '100%', width: '100%' }} scrollWheelZoom>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <Recenter center={center} />
          {center && (
            <Marker position={center} icon={youIcon}>
              <Popup>You are here</Popup>
            </Marker>
          )}
          {stores.map((s) => (
            <Marker key={s.id} position={[s.lat, s.lon]} icon={storeIcon}>
              <Popup>
                <div style={{ minWidth: 150 }}>
                  <strong>{s.name}</strong>
                  <div style={{ fontSize: 12, color: '#64748b', textTransform: 'capitalize' }}>{s.kind}</div>
                  <a
                    href={`https://www.openstreetmap.org/directions?to=${s.lat}%2C${s.lon}`}
                    target="_blank"
                    rel="noreferrer"
                    style={{ fontSize: 12, color: '#0d9488', fontWeight: 600 }}
                  >
                    Directions
                  </a>
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>

      {(status !== 'idle' || msg) && (
        <div className="px-4 py-2 text-xs text-slate-500 border-t border-slate-100">
          {status === 'loading' ? 'Loading…' : msg}
        </div>
      )}
    </div>
  );
}
