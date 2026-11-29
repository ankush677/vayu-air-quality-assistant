import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import Globe from 'react-globe.gl';
import { aqiBand } from '../utils/aqi';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const wrapLng = (d) => ((((d + 180) % 360) + 360) % 360) - 180;

/**
 * Interactive Earth. Markers are real readings: the selected location uses the loaded reading and the
 * city bubbles use Open-Meteo AQI. Rings and glow are presentation only.
 */
const GlobeScene = forwardRef(function GlobeScene({ width, height, altitude = 1.55, selected, data, cities, citiesStale, onSelect }, ref) {
  const globe = useRef(null);
  const resume = useRef(null);
  const [popup, setPopup] = useState(null); // name of the city whose popup is open
  const popupRef = useRef(null);
  popupRef.current = popup;
  const band = aqiBand(data?.current.aqi ?? null);
  const material = useMemo(() => new THREE.MeshPhongMaterial({ emissive: new THREE.Color('#0b2f73'), emissiveIntensity: 0.16, shininess: 12, specular: new THREE.Color('#2a5cb8'), bumpScale: 6 }), []);

  const flyTo = (lat, lng, alt = altitude, ms = 1400) => globe.current?.pointOfView({ lat, lng, altitude: alt }, ms);

  useImperativeHandle(ref, () => ({
    zoom: (f) => { const p = globe.current?.pointOfView(); if (p) globe.current.pointOfView({ ...p, altitude: Math.min(4, Math.max(1.1, p.altitude * f)) }, 500); },
    recenter: () => { setPopup(null); flyTo(selected.lat, selected.lon); },
  }));

  // Controls: very slow idle rotation, damped drag/zoom; rotation pauses while interacting or a popup is open
  useEffect(() => {
    const g = globe.current; if (!g) return;
    const c = g.controls();
    c.autoRotate = true; c.autoRotateSpeed = 0.12; c.enableDamping = true; c.dampingFactor = 0.07;
    c.rotateSpeed = 0.55; c.zoomSpeed = 0.6; c.minDistance = 160; c.maxDistance = 520; c.enablePan = false;
    const pause = () => { c.autoRotate = false; clearTimeout(resume.current); };
    const later = () => { clearTimeout(resume.current); resume.current = setTimeout(() => { if (!popupRef.current) c.autoRotate = true; }, 8000); };
    c.addEventListener('start', pause); c.addEventListener('end', later);
    try {
      g.lights().forEach((l) => { if (l.isAmbientLight) l.intensity = 1.1; });
      const rim = new THREE.DirectionalLight('#6aa8ff', 1.6); rim.position.set(-1, 0.6, 1); g.scene().add(rim);
    } catch { /* lighting is cosmetic */ }
    g.renderer().setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    return () => { c.removeEventListener('start', pause); c.removeEventListener('end', later); clearTimeout(resume.current); };
  }, []);

  useEffect(() => {
    const c = globe.current?.controls(); if (!c) return;
    if (popup) { c.autoRotate = false; clearTimeout(resume.current); }
    else { clearTimeout(resume.current); resume.current = setTimeout(() => { c.autoRotate = true; }, 5000); }
  }, [popup]);

  useEffect(() => { setPopup(null); flyTo(selected.lat, selected.lon); }, [selected.lat, selected.lon, altitude]); // eslint-disable-line

  const markers = useMemo(() => {
    const near = (a, b) => Math.abs(a.lat - b.lat) < 1.2 && Math.abs(a.lon - b.lon) < 1.2;
    const others = cities.filter((c) => !near(c, selected)).map((c) => ({ ...c, type: 'city' }));
    return [...others, { lat: selected.lat, lon: selected.lon, type: 'selected', name: selected.name }];
  }, [cities, selected]);

  const el = useCallback((d) => {
    const node = document.createElement('div');
    const pov = globe.current?.pointOfView?.();
    // open popups toward the centre of the globe so they never clip at the edge
    const side = pov && wrapLng(d.lon - pov.lng) > 0 ? 'left' : '';
    if (d.type === 'city') {
      const b = aqiBand(d.aqi);
      const open = popup === d.name;
      node.innerHTML = `<div class="gm-wrap"><div class="gm-city${open ? ' on' : ''}" role="button" aria-label="${esc(d.name)}: AQI ${Math.round(d.aqi)}" style="border-color:${b.color}88">${Math.round(d.aqi)}</div>
        ${open ? `<div class="gm-pop ${side}"><button class="gm-x" aria-label="Close">×</button>
          <p class="gm-eyebrow">${citiesStale ? 'Cached reading' : 'Live reading'} · Open-Meteo</p><b>${esc(d.name)}</b>
          <div class="gm-row"><span class="gm-big" style="color:${b.color}">${Math.round(d.aqi)}</span><span><i style="color:${b.color}">${esc(b.label)}</i><small>US AQI</small></span></div>
          <p class="gm-meta">PM2.5 ${d.pm25 == null ? '--' : Math.round(d.pm25)} µg/m³ · ${d.lat.toFixed(2)}, ${d.lon.toFixed(2)}</p>
          <button class="gm-go">View this location</button></div>` : ''}</div>`;
      node.style.pointerEvents = 'auto';
      node.querySelector('.gm-city').onclick = (e) => { e.stopPropagation(); setPopup(open ? null : d.name); };
      if (open) {
        node.querySelector('.gm-x').onclick = (e) => { e.stopPropagation(); setPopup(null); };
        node.querySelector('.gm-go').onclick = (e) => { e.stopPropagation(); setPopup(null); onSelect({ name: d.name, region: '', lat: d.lat, lon: d.lon }, 'search'); };
        node.style.zIndex = 20;
      }
    } else {
      const a = data?.current.aqi;
      node.innerHTML = `<div class="gm-sel"><div class="dot" style="background:${band.color};--pulse:${band.color};box-shadow:0 0 28px ${band.color}aa">${a == null ? '--' : Math.round(a)}</div>
        <div class="tip ${side}"><b style="color:${band.color}">${esc(band.label)}</b>${esc(selected.name)} · PM2.5 ${data?.current.pm25 == null ? '--' : Math.round(data.current.pm25)} µg/m³<br/><span>${esc(band.short)}</span></div></div>`;
    }
    return node;
  }, [data, band, selected.name, onSelect, popup, citiesStale]); // eslint-disable-line

  const ringColor = useCallback(() => (t) => `${band.color}${Math.round((1 - t) * 200).toString(16).padStart(2, '0')}`, [band.color]);
  const rings = useMemo(() => [{ lat: selected.lat, lng: selected.lon }], [selected.lat, selected.lon]);

  return (
    <Globe
      ref={globe} width={width} height={height}
      backgroundColor="rgba(0,0,0,0)"
      globeImageUrl="/textures/earth-night.jpg" bumpImageUrl="/textures/earth-topology.png"
      globeMaterial={material} showAtmosphere atmosphereColor="#3f8cff" atmosphereAltitude={0.2}
      htmlElementsData={markers} htmlLat="lat" htmlLng="lon" htmlAltitude={0.01} htmlElement={el}
      ringsData={rings} ringColor={ringColor} ringMaxRadius={5} ringPropagationSpeed={1.6} ringRepeatPeriod={2200}
      onGlobeClick={({ lat, lng }) => {
        if (popupRef.current) { setPopup(null); return; } // first click only closes an open popup
        onSelect({ name: 'Pinned point', region: `${lat.toFixed(2)}, ${lng.toFixed(2)}`, lat, lon: lng }, 'map');
      }}
    />
  );
});

export default GlobeScene;
