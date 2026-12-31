import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Crosshair,
  Layers,
  LocateFixed,
  Map as MapIcon,
  Mountain,
  X,
} from 'lucide-react';
import type {
  ExternalLink,
  GeoPoint,
  HoverMapPoint,
  MapLayerType,
  PlannedRoute,
  PoiCategory,
} from '../types/route';
import { ALL_POI_CATEGORIES, POI_CATEGORIES } from '../utils/poiMeta';
import { buildAccommodationUrl, formatDuration } from '../utils/geo';
import { buildGoogleMapsLink, buildOsmLink } from '../utils/links';

interface RouteMapProps {
  route: PlannedRoute | null;
  selectedStageIndex: number | null;
  onSelectStage: (index: number | null) => void;
  visiblePoiCategories: Record<PoiCategory, boolean>;
  onTogglePoiCategory: (cat: PoiCategory) => void;
  showOffRoute5km: boolean;
  onToggleOffRoute5km: () => void;
  hoverPoint: HoverMapPoint | null;
  pickMode: 'start' | 'end' | null;
  onCancelPickMode: () => void;
  onMapClickPick: (lat: number, lon: number) => void;
  draftStart: GeoPoint | null;
  draftEnd: GeoPoint | null;
}

const TILE_LAYERS: Record<
  MapLayerType,
  { url: string; attribution: string; maxZoom: number; label: string }
> = {
  opentopo: {
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    attribution:
      'Map data: &copy; <a href="https://openstreetmap.org/copyright">OpenStreetMap</a>, SRTM | Style: &copy; <a href="https://opentopomap.org">OpenTopoMap</a>',
    maxZoom: 17,
    label: 'OpenTopoMap',
  },
  osm: {
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    maxZoom: 19,
    label: 'OpenStreetMap',
  },
};

function renderPopupLinksHtml(links?: ExternalLink[]): string {
  if (!links || links.length === 0) return '';
  const buttons = links
    .map(
      (lnk) =>
        `<a href="${lnk.url}" target="_blank" rel="noopener noreferrer" style="
          display:inline-flex;align-items:center;gap:3px;padding:4px 8px;background:#f1f5f9;color:#0f172a;
          border:1px solid #cbd5e1;border-radius:7px;font-size:10px;font-weight:700;text-decoration:none;
        ">${lnk.label} ↗</a>`
    )
    .join('');
  return `<div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:8px;">${buttons}</div>`;
}

function makePoiIcon(emoji: string, color: string, isSquare = false, isOffRoute = false): L.DivIcon {
  return L.divIcon({
    className: 'custom-poi-marker',
    html: `<div style="
      width: ${isOffRoute ? 25 : isSquare ? 30 : 28}px;
      height: ${isOffRoute ? 25 : isSquare ? 30 : 28}px;
      border-radius: ${isSquare ? '8px' : '9999px'};
      background: ${isOffRoute ? '#f8fafc' : 'white'};
      border: 2px ${isOffRoute ? 'dashed' : 'solid'} ${color};
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: ${isOffRoute ? 11 : 13}px;
      opacity: ${isOffRoute ? 0.9 : 1};
      box-shadow: 0 3px 8px rgba(15,23,42,0.22);
      transform: translate(-50%, -50%);
    ">${emoji}</div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

function makeStagePinIcon(label: string, bgColor: string, ringColor = 'white'): L.DivIcon {
  return L.divIcon({
    className: 'custom-stage-pin',
    html: `<div style="
      position: relative;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      width: max-content;
      background: ${bgColor};
      color: white;
      font-weight: 700;
      font-size: 11px;
      line-height: 1.2;
      padding: 4px 10px;
      border-radius: 9999px;
      border: 2px solid ${ringColor};
      box-shadow: 0 4px 12px rgba(15,23,42,0.32);
      white-space: nowrap;
      transform: translate(-50%, -115%);
    ">${label}</div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

export const RouteMap: React.FC<RouteMapProps> = ({
  route,
  selectedStageIndex,
  onSelectStage,
  visiblePoiCategories,
  onTogglePoiCategory,
  showOffRoute5km,
  onToggleOffRoute5km,
  hoverPoint,
  pickMode,
  onCancelPickMode,
  onMapClickPick,
  draftStart,
  draftEnd,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const routeLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const poiLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const draftLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const hoverMarkerRef = useRef<L.CircleMarker | null>(null);

  const [activeTile, setActiveTile] = useState<MapLayerType>('opentopo');
  const lastFittedRouteIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [40.82, -3.93],
      zoom: 11,
      zoomControl: false,
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);
    L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(map);

    const cfg = TILE_LAYERS.opentopo;
    tileLayerRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: cfg.maxZoom,
    }).addTo(map);

    routeLayerGroupRef.current = L.layerGroup().addTo(map);
    poiLayerGroupRef.current = L.layerGroup().addTo(map);
    draftLayerGroupRef.current = L.layerGroup().addTo(map);

    mapRef.current = map;

    let wasHidden = containerRef.current.clientWidth === 0;
    const resizeObserver = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect?.width ?? 0;
      if (width > 0) {
        map.invalidateSize({ animate: false });
        if (wasHidden) {
          wasHidden = false;
          setTimeout(() => map.invalidateSize({ animate: false }), 120);
        }
      } else {
        wasHidden = true;
      }
    });
    resizeObserver.observe(containerRef.current);

    const onWindowResize = () => {
      map.invalidateSize({ animate: false });
    };
    window.addEventListener('resize', onWindowResize);

    return () => {
      window.removeEventListener('resize', onWindowResize);
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    const cfg = TILE_LAYERS[activeTile];
    tileLayerRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: cfg.maxZoom,
    }).addTo(map);
    tileLayerRef.current.bringToBack();
  }, [activeTile]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const handler = (e: L.LeafletMouseEvent) => {
      if (pickMode) onMapClickPick(e.latlng.lat, e.latlng.lng);
    };
    map.on('click', handler);
    return () => {
      map.off('click', handler);
    };
  }, [pickMode, onMapClickPick]);

  useEffect(() => {
    const group = draftLayerGroupRef.current;
    if (!group) return;
    group.clearLayers();
    if (!route) {
      if (draftStart) {
        L.marker([draftStart.lat, draftStart.lon], {
          icon: makeStagePinIcon(`Inicio: ${draftStart.name}`, '#059669'),
        }).addTo(group);
      }
      if (draftEnd && (!draftStart || draftEnd.lat !== draftStart.lat || draftEnd.lon !== draftStart.lon)) {
        L.marker([draftEnd.lat, draftEnd.lon], {
          icon: makeStagePinIcon(`Fin: ${draftEnd.name}`, '#d97706'),
        }).addTo(group);
      }
    }
  }, [route, draftStart, draftEnd]);

  useEffect(() => {
    const map = mapRef.current;
    const group = routeLayerGroupRef.current;
    if (!map || !group) return;
    group.clearLayers();
    if (!route || route.stages.length === 0) return;

    const allBoundsCoords: L.LatLngExpression[] = [];

    route.stages.forEach((stage, idx) => {
      const isFocused = selectedStageIndex === null || selectedStageIndex === idx;
      const activeVariant = stage.activeMode === 'trail' ? stage.trailVariant : stage.roadVariant;
      const altVariant = stage.activeMode === 'trail' ? stage.roadVariant : stage.trailVariant;

      if (altVariant.points.length >= 2 && isFocused) {
        const altLatLngs = altVariant.points.map((p) => [p.lat, p.lon] as [number, number]);
        L.polyline(altLatLngs, {
          color: '#475569',
          weight: 2.5,
          opacity: selectedStageIndex === idx ? 0.55 : 0.25,
          dashArray: '6, 8',
        })
          .bindTooltip(
            `Alternativa ${altVariant.mode === 'trail' ? 'Sendero' : 'Pista/Carretera'} · ${altVariant.distanceKm} km · +${altVariant.elevationGainM} m`,
            { sticky: true }
          )
          .addTo(group);
      }

      const latLngs = activeVariant.points.map((p) => [p.lat, p.lon] as [number, number]);
      latLngs.forEach((ll) => allBoundsCoords.push(ll));

      L.polyline(latLngs, {
        color: '#ffffff',
        weight: isFocused ? 8 : 5,
        opacity: isFocused ? 0.85 : 0.35,
        lineJoin: 'round',
      }).addTo(group);

      const mainLine = L.polyline(latLngs, {
        color: stage.color,
        weight: isFocused ? 5 : 3,
        opacity: isFocused ? 0.96 : 0.4,
        dashArray: stage.activeMode === 'road' ? '10, 6' : undefined,
        lineJoin: 'round',
      }).addTo(group);

      mainLine.on('click', () => {
        onSelectStage(selectedStageIndex === idx ? null : idx);
      });

      mainLine.bindTooltip(
        `<div style="font-size:12px;font-weight:600;">Día ${stage.dayNumber}: ${stage.title}</div>
         <div style="font-size:11px;color:#475569;">${activeVariant.distanceKm} km · +${activeVariant.elevationGainM} m · ${formatDuration(activeVariant.estimatedMinutes)} (${stage.activeMode === 'trail' ? 'Sendero' : 'Pista/Carretera'})</div>`,
        { sticky: true }
      );

      if (idx === 0) {
        const startLinks = renderPopupLinksHtml([
          { label: 'Google Maps', url: buildGoogleMapsLink(stage.startPoint.name, stage.startPoint.lat, stage.startPoint.lon) },
          { label: 'OpenStreetMap', url: buildOsmLink(stage.startPoint.lat, stage.startPoint.lon) },
        ]);
        L.marker([stage.startPoint.lat, stage.startPoint.lon], {
          icon: makeStagePinIcon(`🚩 Inicio · ${stage.startPoint.name}`, '#065f46'),
          zIndexOffset: 500,
        })
          .bindPopup(
            `<div style="padding:12px 14px;">
              <div style="font-size:11px;font-weight:700;color:#059669;text-transform:uppercase;">Salida Día 1</div>
              <div style="font-size:14px;font-weight:700;color:#0f172a;margin-top:2px;">${stage.startPoint.name}</div>
              ${stage.startPoint.subtitle ? `<div style="font-size:12px;color:#64748b;margin-top:2px;">${stage.startPoint.subtitle}</div>` : ''}
              ${startLinks}
            </div>`
          )
          .addTo(group);
      }

      const isFinish = stage.overnightType === 'finish';
      const isRefuge = stage.overnightType === 'refuge';
      const pinLabel = isFinish
        ? `🏁 Meta · ${stage.endPoint.name}`
        : isRefuge
        ? `⛺ Noche ${stage.dayNumber} · ${stage.endPoint.name}`
        : `🏡 Noche ${stage.dayNumber} · ${stage.endPoint.name}`;

      const offsetLat =
        isFinish &&
        Math.abs(stage.endPoint.lat - route.stages[0].startPoint.lat) < 0.001
          ? stage.endPoint.lat - 0.0014
          : stage.endPoint.lat;

      const accomUrl = buildAccommodationUrl(stage.endPoint.name, stage.endPoint.lat, stage.endPoint.lon);
      const endLinks = renderPopupLinksHtml([
        { label: 'Google Maps', url: buildGoogleMapsLink(stage.endPoint.name, stage.endPoint.lat, stage.endPoint.lon) },
        { label: 'OpenStreetMap', url: buildOsmLink(stage.endPoint.lat, stage.endPoint.lon) },
      ]);

      L.marker([offsetLat, stage.endPoint.lon], {
        icon: makeStagePinIcon(pinLabel, isFinish ? '#0f172a' : stage.color),
        zIndexOffset: 450,
      })
        .bindPopup(
          `<div style="padding:12px 14px;">
            <div style="font-size:11px;font-weight:700;color:${stage.color};text-transform:uppercase;">
              ${isFinish ? `Fin de travesía (Día ${stage.dayNumber})` : `Pernocta Noche ${stage.dayNumber}`}
            </div>
            <div style="font-size:14px;font-weight:700;color:#0f172a;margin-top:2px;">${stage.endPoint.name}</div>
            <div style="font-size:12px;color:#475569;margin-top:4px;">
              ${activeVariant.distanceKm} km · +${activeVariant.elevationGainM} m · ${formatDuration(activeVariant.estimatedMinutes)}
            </div>
            ${
              !isFinish
                ? `<a href="${accomUrl}" target="_blank" rel="noopener noreferrer" style="
                    display:inline-block;margin-top:8px;padding:6px 10px;background:#059669;color:white;
                    border-radius:8px;font-size:11px;font-weight:600;text-decoration:none;
                  ">Buscar albergues / casas rurales ↗</a>`
                : ''
            }
            ${endLinks}
          </div>`
        )
        .addTo(group);
    });

    if (allBoundsCoords.length > 0 && lastFittedRouteIdRef.current !== route.id) {
      map.fitBounds(L.latLngBounds(allBoundsCoords), { padding: [46, 46] });
      lastFittedRouteIdRef.current = route.id;
    }
  }, [route, selectedStageIndex, onSelectStage]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !route || selectedStageIndex === null) return;
    const stage = route.stages[selectedStageIndex];
    if (!stage) return;
    const activeVariant = stage.activeMode === 'trail' ? stage.trailVariant : stage.roadVariant;
    if (activeVariant.points.length < 2) return;
    const latLngs = activeVariant.points.map((p) => [p.lat, p.lon] as [number, number]);
    map.fitBounds(L.latLngBounds(latLngs), { padding: [52, 52], maxZoom: 14 });
  }, [selectedStageIndex, route]);

  useEffect(() => {
    const group = poiLayerGroupRef.current;
    if (!group) return;
    group.clearLayers();
    if (!route) return;

    route.pois.forEach((poi) => {
      if (!visiblePoiCategories[poi.category]) return;
      if (
        selectedStageIndex !== null &&
        poi.stageIndex !== undefined &&
        poi.stageIndex !== selectedStageIndex
      ) {
        return;
      }

      const meta = POI_CATEGORIES[poi.category];
      const badgeHtml =
        poi.category === 'water_potable'
          ? `<span style="display:inline-block;margin-top:4px;padding:2px 6px;border-radius:6px;background:#e0f2fe;color:#0369a1;font-size:10px;font-weight:700;">✔ Agua potable</span>`
          : poi.category === 'water_non_potable'
          ? `<span style="display:inline-block;margin-top:4px;padding:2px 6px;border-radius:6px;background:#fef3c7;color:#92400e;font-size:10px;font-weight:700;">⚠ NO potable (filtrar/potabilizar)</span>`
          : poi.category === 'paid_attraction'
          ? `<span style="display:inline-block;margin-top:4px;padding:2px 6px;border-radius:6px;background:#f3e8ff;color:#6b21a8;font-size:10px;font-weight:700;">🎟️ Sitio de pago${poi.estimatedPrice ? `: ${poi.estimatedPrice}` : ''}</span>`
          : '';

      const linksHtml = renderPopupLinksHtml(
        poi.links || [
          { label: 'Google Maps', url: buildGoogleMapsLink(poi.name, poi.lat, poi.lon) },
          { label: 'OpenStreetMap', url: buildOsmLink(poi.lat, poi.lon) },
        ]
      );

      L.marker([poi.lat, poi.lon], {
        icon: makePoiIcon(
          meta.emoji,
          meta.color,
          poi.category === 'paid_attraction' || poi.category === 'highlight'
        ),
        zIndexOffset: poi.category === 'highlight' || poi.category === 'paid_attraction' ? 320 : 200,
      })
        .bindPopup(
          `<div style="padding:11px 13px;">
            <div style="font-size:11px;font-weight:700;color:${meta.color};text-transform:uppercase;">${meta.emoji} ${meta.label}</div>
            <div style="font-size:13px;font-weight:700;color:#0f172a;margin-top:2px;">${poi.name}</div>
            ${badgeHtml}
            ${poi.description ? `<div style="font-size:12px;color:#475569;margin-top:5px;line-height:1.35;">${poi.description}</div>` : ''}
            ${poi.distanceFromRouteM !== undefined ? `<div style="font-size:11px;color:#64748b;margin-top:4px;">A aprox. ${poi.distanceFromRouteM} m del track</div>` : ''}
            ${linksHtml}
          </div>`
        )
        .addTo(group);
    });

    // Off-route 5 km POIs (discovered when exporting GPX or toggled)
    if (showOffRoute5km && route.offRoutePois5km && route.offRoutePois5km.length > 0) {
      route.offRoutePois5km.forEach((poi) => {
        if (!visiblePoiCategories[poi.category]) return;
        const meta = POI_CATEGORIES[poi.category];
        const distLabel =
          poi.distanceFromRouteM !== undefined
            ? `${(poi.distanceFromRouteM / 1000).toFixed(1)} km fuera del track`
            : 'Radio 5 km';
        const linksHtml = renderPopupLinksHtml(
          poi.links || [
            { label: 'Google Maps', url: buildGoogleMapsLink(poi.name, poi.lat, poi.lon) },
            { label: 'OpenStreetMap', url: buildOsmLink(poi.lat, poi.lon) },
          ]
        );
        L.marker([poi.lat, poi.lon], {
          icon: makePoiIcon(meta.emoji, meta.color, false, true),
          zIndexOffset: 150,
        })
          .bindPopup(
            `<div style="padding:11px 13px;">
              <div style="font-size:10px;font-weight:700;color:#475569;text-transform:uppercase;">📡 Fuera de ruta (${distLabel})</div>
              <div style="font-size:11px;font-weight:700;color:${meta.color};margin-top:2px;">${meta.emoji} ${meta.label}</div>
              <div style="font-size:13px;font-weight:700;color:#0f172a;margin-top:2px;">${poi.name}</div>
              ${poi.description ? `<div style="font-size:12px;color:#475569;margin-top:4px;line-height:1.35;">${poi.description}</div>` : ''}
              ${linksHtml}
            </div>`
          )
          .addTo(group);
      });
    }

    if (visiblePoiCategories.escape) {
      route.stages.forEach((stage, sIdx) => {
        if (selectedStageIndex !== null && selectedStageIndex !== sIdx) return;
        stage.escapePoints.forEach((esc) => {
          const meta = POI_CATEGORIES.escape;
          const linksHtml = renderPopupLinksHtml(
            esc.links || [
              { label: 'Google Maps', url: buildGoogleMapsLink(esc.name, esc.lat, esc.lon) },
              { label: 'OpenStreetMap', url: buildOsmLink(esc.lat, esc.lon) },
            ]
          );
          L.marker([esc.lat, esc.lon], {
            icon: makePoiIcon(meta.emoji, meta.color, true),
            zIndexOffset: 300,
          })
            .bindPopup(
              `<div style="padding:11px 13px;">
                <div style="font-size:11px;font-weight:700;color:#ea580c;text-transform:uppercase;">🚨 Plan B · Escape (Día ${stage.dayNumber})</div>
                <div style="font-size:13px;font-weight:700;color:#0f172a;margin-top:2px;">${esc.name}</div>
                <div style="font-size:12px;color:#334155;margin-top:4px;line-height:1.35;">${esc.accessNote}</div>
                <div style="font-size:11px;font-weight:600;color:#0f172a;margin-top:6px;background:#fff7ed;padding:4px 7px;border-radius:6px;border:1px solid #fed7aa;">
                  Acceso: ${esc.nearestVillageOrRoad}
                </div>
                ${linksHtml}
              </div>`
            )
            .addTo(group);
        });
      });
    }
  }, [route, visiblePoiCategories, selectedStageIndex, showOffRoute5km]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!hoverPoint) {
      if (hoverMarkerRef.current) {
        map.removeLayer(hoverMarkerRef.current);
        hoverMarkerRef.current = null;
      }
      return;
    }

    if (!hoverMarkerRef.current) {
      hoverMarkerRef.current = L.circleMarker([hoverPoint.lat, hoverPoint.lon], {
        radius: 8,
        color: '#ffffff',
        weight: 3,
        fillColor: '#f59e0b',
        fillOpacity: 1,
      }).addTo(map);
    } else {
      hoverMarkerRef.current.setLatLng([hoverPoint.lat, hoverPoint.lon]);
    }
    hoverMarkerRef.current.bringToFront();
    hoverMarkerRef.current
      .bindTooltip(`${hoverPoint.ele} m · km ${hoverPoint.distKm.toFixed(1)}`, {
        direction: 'top',
        offset: [0, -10],
        permanent: true,
      })
      .openTooltip();
  }, [hoverPoint]);

  const handleFitBounds = () => {
    const map = mapRef.current;
    if (!map || !route || route.stages.length === 0) return;
    const coords = route.stages.flatMap((s) =>
      (s.activeMode === 'trail' ? s.trailVariant.points : s.roadVariant.points).map(
        (p) => [p.lat, p.lon] as [number, number]
      )
    );
    if (coords.length > 0) {
      map.fitBounds(L.latLngBounds(coords), { padding: [46, 46] });
    }
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-slate-200">
      <div
        ref={containerRef}
        className={`h-full w-full ${pickMode ? 'cursor-crosshair' : ''}`}
      />

      {pickMode && (
        <div className="absolute top-3 left-1/2 z-[500] flex -translate-x-1/2 items-center gap-3 rounded-full border border-amber-300 bg-amber-50/95 px-4 py-2 text-xs font-semibold text-amber-950 shadow-lg backdrop-blur">
          <Crosshair className="h-4 w-4 animate-pulse text-amber-600" />
          <span>
            Haz clic en el mapa para fijar el punto de{' '}
            <strong>{pickMode === 'start' ? 'INICIO' : 'FIN'}</strong>
          </span>
          <button
            type="button"
            onClick={onCancelPickMode}
            className="rounded-full p-0.5 text-amber-700 hover:bg-amber-200/70"
            title="Cancelar"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Top-left: Filterable POI Waypoints pills (potable, non-potable, highlights, paid, etc.) */}
      {route && (
        <div className="pointer-events-none absolute top-3 left-3 right-44 z-[450] flex flex-wrap gap-1.5">
          {ALL_POI_CATEGORIES.map((cat) => {
            const meta = POI_CATEGORIES[cat];
            const active = visiblePoiCategories[cat];
            const count =
              cat === 'escape'
                ? route.stages.reduce((acc, s) => acc + s.escapePoints.length, 0)
                : route.pois.filter((p) => p.category === cat).length;

            if (count === 0 && (cat === 'paid_attraction' || cat === 'highlight')) {
              return null;
            }

            return (
              <button
                key={cat}
                type="button"
                onClick={() => onTogglePoiCategory(cat)}
                className={`pointer-events-auto inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] font-medium shadow-sm backdrop-blur transition-all ${
                  active
                    ? 'border-slate-300 bg-white/95 text-slate-800 hover:bg-white'
                    : 'border-slate-200/80 bg-slate-100/75 text-slate-400 line-through hover:bg-white/80'
                }`}
                title={`Mostrar u ocultar ${meta.label.toLowerCase()}`}
              >
                <span className="text-[12px] leading-none">{meta.emoji}</span>
                <span className="hidden sm:inline">{meta.shortLabel}</span>
                <span
                  className={`rounded-full px-1.5 text-[10px] font-bold ${
                    active ? 'bg-slate-100 text-slate-700' : 'bg-slate-200/70 text-slate-400'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
          {route.offRoutePois5km && route.offRoutePois5km.length > 0 && (
            <button
              type="button"
              onClick={onToggleOffRoute5km}
              className={`pointer-events-auto inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] font-bold shadow-sm backdrop-blur transition-all ${
                showOffRoute5km
                  ? 'border-indigo-300 bg-indigo-50/95 text-indigo-800 hover:bg-indigo-100'
                  : 'border-slate-200/80 bg-slate-100/75 text-slate-400 line-through hover:bg-white/80'
              }`}
              title="Mostrar u ocultar waypoints fuera de ruta en un radio de 5 km"
            >
              <span>📡</span>
              <span className="hidden sm:inline">Radio 5 km</span>
              <span className="rounded-full bg-white px-1.5 text-[10px] font-bold text-indigo-800">
                {route.offRoutePois5km.length}
              </span>
            </button>
          )}
        </div>
      )}

      {/* Top-right: Basemap Switcher + Fit Bounds */}
      <div className="absolute top-3 right-3 z-[450] flex items-center gap-1.5">
        <div className="flex items-center rounded-xl border border-slate-200 bg-white/95 p-1 shadow-md backdrop-blur">
          <button
            type="button"
            onClick={() => setActiveTile('opentopo')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
              activeTile === 'opentopo'
                ? 'bg-emerald-700 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
            title="Mapa topográfico con curvas de nivel y senderos"
          >
            <Mountain className="h-3.5 w-3.5" />
            <span>Topo</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTile('osm')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
              activeTile === 'osm'
                ? 'bg-emerald-700 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
            title="Mapa estándar OpenStreetMap"
          >
            <MapIcon className="h-3.5 w-3.5" />
            <span>OSM</span>
          </button>
        </div>

        {route && (
          <button
            type="button"
            onClick={handleFitBounds}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white/95 text-slate-700 shadow-md backdrop-blur transition hover:bg-emerald-50 hover:text-emerald-700"
            title="Centrar toda la ruta"
          >
            <LocateFixed className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Bottom-left legend */}
      {route && route.stages.length > 0 && (
        <div className="pointer-events-auto absolute bottom-8 left-3 z-[440] hidden max-w-xs rounded-xl border border-slate-200/90 bg-white/92 px-3 py-2 text-[11px] shadow-md backdrop-blur md:block">
          <div className="mb-1 flex items-center gap-1.5 font-semibold text-slate-700">
            <Layers className="h-3.5 w-3.5 text-emerald-700" />
            <span>Etapas en el mapa</span>
            {selectedStageIndex !== null && (
              <button
                type="button"
                onClick={() => onSelectStage(null)}
                className="ml-auto text-[10px] font-semibold text-emerald-700 underline hover:text-emerald-900"
              >
                Ver todas
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-1">
            {route.stages.map((st, idx) => (
              <button
                key={st.id}
                type="button"
                onClick={() => onSelectStage(selectedStageIndex === idx ? null : idx)}
                className={`inline-flex items-center gap-1.5 rounded px-1 py-0.5 transition ${
                  selectedStageIndex === idx
                    ? 'bg-slate-100 font-bold text-slate-900'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span
                  className="inline-block h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: st.color }}
                />
                <span>Día {st.dayNumber}</span>
              </button>
            ))}
            <span className="inline-flex items-center gap-1 text-slate-400">
              <span className="inline-block w-3 border-t-2 border-dashed border-slate-500" />
              Alternativa
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
