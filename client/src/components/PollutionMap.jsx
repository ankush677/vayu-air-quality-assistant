import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { MapContainer, TileLayer, Marker, Circle, Tooltip, ZoomControl, useMap, useMapEvents } from 'react-leaflet';
import { Crosshair, LocateFixed } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { aqiBand } from '../utils/aqi';

/* Tile providers, tried in order. None needs an API key.
   If the current one keeps failing (blocked network, rate limit), the map moves to the next. */
const PROVIDERS = [
  {
    id: 'esri-dark',
    layers: [
      { url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', maxZoom: 16 },
      { url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}', maxZoom: 16 },
    ],
    attribution: 'Tiles &copy; Esri &mdash; Esri, HERE, Garmin, OpenStreetMap contributors',
    className: '',
  },
  {
    id: 'osm-dark',
    layers: [{ url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', maxZoom: 19 }],
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    className: 'vayu-tiles', // CSS filter in index.css darkens these tiles
  },
];

function Recenter({ lat, lon }) {
  const map = useMap();
  useEffect(() => { map.flyTo([lat, lon], map.getZoom(), { duration: 1.1 }); }, [lat, lon]); // eslint-disable-line
  return null;
}
function Picker({ onPick }) {
  useMapEvents({ click: (e) => onPick(e.latlng.lat, e.latlng.lng) });
  return null;
}
function Controls({ lat, lon, onLocate }) {
  const map = useMap();
  const B = ({ I, l, fn }) => (
    <button className="grid h-8 w-8 place-items-center rounded-lg border border-white/10 bg-ink-900/85 text-slate-300 backdrop-blur hover:text-sky-glow" title={l} aria-label={l} onClick={fn}><I size={14} /></button>
  );
  return (
    <div className="absolute left-3 top-3 z-[500] flex flex-col gap-1.5">
      <B I={Crosshair} l="Recenter" fn={() => map.flyTo([lat, lon], 10)} />
      <B I={LocateFixed} l="Use my location" fn={onLocate} />
    </div>
  );
}

export default function PollutionMap() {
  const { air, location, selectLocation, useMyLocation } = useApp();
  const aqi = air.data?.current.aqi ?? null;
  const band = aqiBand(aqi);

  // Fall back to the next tile provider after several failed tile requests
  const [provider, setProvider] = useState(0);
  const errors = useRef(0);
  const p = PROVIDERS[provider];
  const onTileError = () => {
    errors.current += 1;
    if (errors.current >= 4 && provider < PROVIDERS.length - 1) { errors.current = 0; setProvider(provider + 1); }
  };

  const icon = L.divIcon({
    className: 'vayu-marker', iconSize: [30, 30], iconAnchor: [15, 15],
    html: `<div style="position:relative;width:30px;height:30px"><span style="position:absolute;inset:0;border-radius:50%;background:${band.color};opacity:.35;animation:pulseRing 2.4s ease-out infinite"></span><span style="position:absolute;inset:8px;border-radius:50%;background:${band.color};border:2px solid #fff;box-shadow:0 0 16px ${band.color}"></span></div>`,
  });

  return (
    <section className="panel flex h-full min-h-[360px] flex-col overflow-hidden">
      <div className="flex items-center justify-between px-5 pt-4">
        <p className="eyebrow">Pollution map</p>
        <span className="rounded-full border border-white/10 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-slate-400">Rings illustrative</span>
      </div>
      <div className="relative mt-3 flex-1">
        <MapContainer center={[location.lat, location.lon]} zoom={10} scrollWheelZoom zoomControl={false} className="absolute inset-0 !h-full">
          <ZoomControl position="bottomright" />
          {p.layers.map((l) => (
            <TileLayer key={`${p.id}-${l.url}`} url={l.url} maxZoom={l.maxZoom} attribution={p.attribution} className={p.className} eventHandlers={{ tileerror: onTileError }} />
          ))}
          {[7000, 3800, 1600].map((r, i) => (
            <Circle key={r} center={[location.lat, location.lon]} radius={r} pathOptions={{ color: band.color, weight: i === 0 ? 1 : 0, fillColor: band.color, fillOpacity: 0.06 + i * 0.06, dashArray: i === 0 ? '3 6' : undefined }} />
          ))}
          <Marker position={[location.lat, location.lon]} icon={icon}>
            <Tooltip permanent direction="right" offset={[16, 0]} className="vayu-tip">
              <span style={{ color: band.color, fontWeight: 700 }}>AQI {aqi == null ? '--' : Math.round(aqi)}</span> · {location.name}
            </Tooltip>
          </Marker>
          <Recenter lat={location.lat} lon={location.lon} />
          <Picker onPick={(lat, lon) => selectLocation({ name: 'Pinned point', region: `${lat.toFixed(2)}, ${lon.toFixed(2)}`, lat, lon }, 'map')} />
          <Controls lat={location.lat} lon={location.lon} onLocate={useMyLocation} />
        </MapContainer>
        <style>{`.vayu-tip{background:rgba(6,11,22,.9);border:1px solid rgba(148,176,224,.28);color:#e8eefb;border-radius:8px;font-size:11px;box-shadow:none}.vayu-tip:before{display:none}`}</style>
      </div>
      <p className="px-5 py-3 text-[10px] leading-relaxed text-slate-500">Only the marker reading is real data. Rings are a visual cue, not measured dispersion. Click the map to check any point.</p>
    </section>
  );
}
